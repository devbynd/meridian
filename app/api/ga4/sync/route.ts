import { PrismaClient } from "@prisma/client";
import { BetaAnalyticsDataClient } from "@google-analytics/data";
import { canAccessClient, getCurrentUser } from "@/lib/auth/permissions";

const prisma = new PrismaClient();
const analyticsDataClient = new BetaAnalyticsDataClient();

const AI_SOURCES = [
  "chatgpt",
  "openai",
  "perplexity",
  "gemini",
  "bard",
  "claude",
  "copilot",
  "bing",
  "you.com",
  "poe",
];

function isAiSource(source: string) {
  const normalized = source.toLowerCase();
  return AI_SOURCES.some((aiSource) => normalized.includes(aiSource));
}

function parseGaDate(dateString: string) {
  const year = dateString.slice(0, 4);
  const month = dateString.slice(4, 6);
  const day = dateString.slice(6, 8);

  const date = new Date(`${year}-${month}-${day}`);
  date.setHours(0, 0, 0, 0);

  return date;
}

export async function POST(request: Request) {
  let syncLogId: string | null = null;
  try {
    const user = await getCurrentUser();

    if (!user) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

   const body = await request.json();



const { clientId, start = "30daysAgo", end = "today" } = body;

    if (!clientId) {
      return Response.json({ error: "clientId is required" }, { status: 400 });
    }

    const allowed = await canAccessClient(clientId);

    if (!allowed) {
      return Response.json({ error: "Forbidden" }, { status: 403 });
    }

    

    const gaProperty = await prisma.gaProperty.findFirst({
      where: {
        clientId,
        status: "active",
      },
    });

    if (!gaProperty) {
      return Response.json(
        { error: "No GA4 property connected for this client" },
        { status: 404 }
      );
    }

    const syncLog = await prisma.gaSyncLog.create({
  data: {
    gaPropertyId: gaProperty.id,
    status: "running",
    message: "GA4 sync started",
    startedAt: new Date(),
  },
});

syncLogId = syncLog.id;

   const allRows = [];
let offset = 0;
const limit = 10000;

while (true) {
  const [report] = await analyticsDataClient.runReport({
    property: `properties/${gaProperty.propertyId}`,
    dateRanges: [
      {
        startDate: start,
        endDate: end,
      },
    ],
    dimensions: [
      { name: "date" },
      { name: "sessionSource" },
      { name: "sessionMedium" },
      { name: "pagePathPlusQueryString" },
    ],
    metrics: [
      { name: "sessions" },
      { name: "totalUsers" },
      { name: "conversions" },
      { name: "engagedSessions" },
      { name: "engagementRate" },
      { name: "userEngagementDuration" },
    ],
    limit,
    offset,
  });

  const rows = report.rows || [];

  allRows.push(...rows);

  if (rows.length < limit) {
    break;
  }

  offset += limit;
}
  

    let saved = 0;
    let aiRows = 0;

    for (const row of allRows) {
      const dateValue = row.dimensionValues?.[0]?.value || "";
      const source = row.dimensionValues?.[1]?.value || "(not set)";
      const medium = row.dimensionValues?.[2]?.value || "(not set)";
      const landingPage =
  row.dimensionValues?.[3]?.value &&
  row.dimensionValues?.[3]?.value !== "(not set)"
    ? row.dimensionValues?.[3]?.value
    : "Unknown Page";

      const sessions = Number(row.metricValues?.[0]?.value || 0);
      const users = Number(row.metricValues?.[1]?.value || 0);
      const conversions = Number(row.metricValues?.[2]?.value || 0);
      const engagedSessions = Number(row.metricValues?.[3]?.value || 0);
      const engagementRate = Number(row.metricValues?.[4]?.value || 0);
      const userEngagementDuration = Number(
  row.metricValues?.[5]?.value || 0
);

      if (!dateValue) continue;

      const date = parseGaDate(dateValue);

      await prisma.gaDailyMetric.upsert({
        where: {
          gaPropertyId_date_source_medium_landingPage: {
            gaPropertyId: gaProperty.id,
            date,
            source,
            medium,
            landingPage,
          },
        },
        update: {
          sessions,
          users,
          conversions,
          engagedSessions,
          engagementRate,
          userEngagementDuration,
        },
        create: {
          gaPropertyId: gaProperty.id,
          date,
          source,
          medium,
          landingPage,
          sessions,
          users,
          conversions,
          engagedSessions,
          engagementRate,
          userEngagementDuration,
        },
      });

      saved++;

      if (isAiSource(source)) {
        aiRows++;
      }
    }

    const lastSyncedAt = new Date();

await prisma.gaProperty.update({
  where: {
    id: gaProperty.id,
  },
  data: {
    lastSyncedAt,
  },
});

await prisma.gaSyncLog.update({
  where: {
    id: syncLog.id,
  },
  data: {
    status: "success",
    message: `GA4 sync completed. Saved ${saved} rows.`,
    finishedAt: new Date(),
  },
});

    return Response.json({
      success: true,
      message: `GA4 sync completed. Saved ${saved} rows.`,
      saved,
      aiRows,
      propertyId: gaProperty.propertyId,
      lastSyncedAt,
    });

    
  
} catch (error) {
  if (syncLogId) {
    await prisma.gaSyncLog.update({
      where: {
        id: syncLogId,
      },
      data: {
        status: "failed",
        message:
          error instanceof Error ? error.message : "GA4 sync failed",
        finishedAt: new Date(),
      },
    });
  }

  return Response.json(
    {
      error: error instanceof Error ? error.message : "GA4 sync failed",
    },
    { status: 500 }
  );
}
}