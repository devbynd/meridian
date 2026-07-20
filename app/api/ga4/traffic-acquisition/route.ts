import { PrismaClient } from "@prisma/client";
import { BetaAnalyticsDataClient } from "@google-analytics/data";
import { canAccessClient, getCurrentUser } from "@/lib/auth/permissions";

const prisma = new PrismaClient();
const analyticsDataClient = new BetaAnalyticsDataClient();

const TRAFFIC_TYPES = new Set([
  "all",
  "ai",
  "organic",
  "social",
  "direct",
  "referral",
  "paid",
]);

const PAID_CHANNELS = [
  "Paid Search",
  "Paid Social",
  "Paid Shopping",
  "Paid Video",
  "Display",
  "Cross-network",
  "Audio",
];

const AI_SOURCE_PATTERN =
  "chatgpt|openai|perplexity|gemini|bard|claude|copilot|you\\.com|poe";

function isDate(value: string | null): value is string {
  return Boolean(value && /^\d{4}-\d{2}-\d{2}$/.test(value));
}

function stringFilter(fieldName: string, value: string) {
  return {
    filter: {
      fieldName,
      stringFilter: {
        matchType: "EXACT",
        value,
        caseSensitive: false,
      },
    },
  };
}

function channelFilter(values: string[]) {
  if (values.length === 1) {
    return stringFilter("sessionDefaultChannelGroup", values[0]);
  }
  return {
    orGroup: {
      expressions: values.map((value) =>
        stringFilter("sessionDefaultChannelGroup", value),
      ),
    },
  };
}

function buildDimensionFilter(
  trafficType: string,
  source: string,
  medium: string,
) {
  const expressions: any[] = [];

  if (trafficType === "ai") {
    expressions.push({
      filter: {
        fieldName: "sessionSource",
        stringFilter: {
          matchType: "PARTIAL_REGEXP",
          value: AI_SOURCE_PATTERN,
          caseSensitive: false,
        },
      },
    });
  } else if (trafficType === "organic") {
    expressions.push(channelFilter(["Organic Search"]));
  } else if (trafficType === "social") {
    expressions.push(channelFilter(["Organic Social", "Paid Social"]));
  } else if (trafficType === "direct") {
    expressions.push(channelFilter(["Direct"]));
  } else if (trafficType === "referral") {
    expressions.push(channelFilter(["Referral"]));
  } else if (trafficType === "paid") {
    expressions.push(channelFilter(PAID_CHANNELS));
  }

  if (source !== "all") expressions.push(stringFilter("sessionSource", source));
  if (medium !== "all") expressions.push(stringFilter("sessionMedium", medium));

  if (!expressions.length) return undefined;
  return expressions.length === 1
    ? expressions[0]
    : { andGroup: { expressions } };
}

const METRICS = [
  { name: "sessions" },
  { name: "totalUsers" },
  { name: "keyEvents" },
  { name: "engagedSessions" },
  { name: "userEngagementDuration" },
];

function metricValues(row: any) {
  return {
    sessions: Number(row?.metricValues?.[0]?.value || 0),
    users: Number(row?.metricValues?.[1]?.value || 0),
    keyEvents: Number(row?.metricValues?.[2]?.value || 0),
    engagedSessions: Number(row?.metricValues?.[3]?.value || 0),
    userEngagementDuration: Number(row?.metricValues?.[4]?.value || 0),
  };
}

function parseGaDate(value: string) {
  return `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}`;
}

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const clientId = searchParams.get("clientId");
    const start = searchParams.get("start");
    const end = searchParams.get("end");
    const trafficType = (
      searchParams.get("trafficType") || "all"
    ).toLowerCase();
    const source = searchParams.get("source") || "all";
    const medium = searchParams.get("medium") || "all";

    if (!clientId) {
      return Response.json({ error: "clientId is required" }, { status: 400 });
    }
    if (!isDate(start) || !isDate(end) || start > end) {
      return Response.json({ error: "Invalid date range" }, { status: 400 });
    }
    if (!TRAFFIC_TYPES.has(trafficType)) {
      return Response.json({ error: "Invalid traffic type" }, { status: 400 });
    }

    const allowed = await canAccessClient(clientId);
    if (!allowed) {
      return Response.json({ error: "Forbidden" }, { status: 403 });
    }

    const gaProperty = await prisma.gaProperty.findFirst({
      where: { clientId, status: "active" },
      orderBy: { updatedAt: "desc" },
    });
    if (!gaProperty) {
      return Response.json(
        { error: "GA4 property not found" },
        { status: 404 },
      );
    }

    const dimensionFilter = buildDimensionFilter(trafficType, source, medium);
    const reportBase = {
      dateRanges: [{ startDate: start, endDate: end }],
      metrics: METRICS,
      ...(dimensionFilter ? { dimensionFilter } : {}),
    };

    const [batchResponse, sourceRows, mediumRows] = await Promise.all([
      analyticsDataClient.batchRunReports({
        property: `properties/${gaProperty.propertyId}`,
        requests: [
          reportBase,
          { ...reportBase, dimensions: [{ name: "date" }] },
          { ...reportBase, dimensions: [{ name: "sessionSource" }] },
          {
            ...reportBase,
            dimensions: [{ name: "landingPagePlusQueryString" }],
          },
        ],
      }),
      prisma.gaDailyMetric.findMany({
        where: {
          gaPropertyId: gaProperty.id,
          date: {
            gte: new Date(`${start}T00:00:00.000Z`),
            lte: new Date(`${end}T23:59:59.999Z`),
          },
        },
        select: { source: true },
        distinct: ["source"],
        orderBy: { source: "asc" },
      }),
      prisma.gaDailyMetric.findMany({
        where: {
          gaPropertyId: gaProperty.id,
          date: {
            gte: new Date(`${start}T00:00:00.000Z`),
            lte: new Date(`${end}T23:59:59.999Z`),
          },
          ...(source !== "all"
            ? { source: { equals: source, mode: "insensitive" } }
            : {}),
        },
        select: { medium: true },
        distinct: ["medium"],
        orderBy: { medium: "asc" },
      }),
    ]);

    const reports = batchResponse[0].reports || [];
    const summary = metricValues(reports[0]?.rows?.[0]);
    const reportedDailyTrend = (reports[1]?.rows || [])
      .map((row) => ({
        date: parseGaDate(row.dimensionValues?.[0]?.value || ""),
        ...metricValues(row),
      }))
      .sort((a, b) => a.date.localeCompare(b.date));
    const dailyByDate = new Map(
      reportedDailyTrend.map((row) => [row.date, row]),
    );
    const dailyTrend = [];
    for (
      let cursor = new Date(`${start}T00:00:00.000Z`);
      cursor <= new Date(`${end}T00:00:00.000Z`);
      cursor.setUTCDate(cursor.getUTCDate() + 1)
    ) {
      const date = cursor.toISOString().slice(0, 10);
      dailyTrend.push(
        dailyByDate.get(date) || {
          date,
          ...metricValues(null),
        },
      );
    }
    const topSources = (reports[2]?.rows || [])
      .map((row) => ({
        source: row.dimensionValues?.[0]?.value || "(not set)",
        ...metricValues(row),
      }))
      .sort((a, b) => b.sessions - a.sessions);
    const topLandingPages = (reports[3]?.rows || [])
      .map((row) => ({
        landingPage: row.dimensionValues?.[0]?.value || "Unknown Page",
        ...metricValues(row),
      }))
      .sort((a, b) => b.sessions - a.sessions);

    return Response.json({
      success: true,
      summary,
      dailyTrend,
      topSources,
      topLandingPages,
      availableSources: sourceRows
        .map((item) => item.source)
        .filter((value): value is string => Boolean(value)),
      availableMediums: mediumRows
        .map((item) => item.medium)
        .filter((value): value is string => Boolean(value)),
      lastSyncedAt: gaProperty.lastSyncedAt,
      error: null,
    });
  } catch (error) {
    console.error("TRAFFIC ACQUISITION API ERROR:", error);
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to load traffic acquisition data",
      },
      { status: 500 },
    );
  }
}