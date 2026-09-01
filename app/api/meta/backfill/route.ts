import { PrismaClient } from "@prisma/client";
import { canAccessClient, getCurrentUser } from "@/lib/auth/permissions";

const prisma = new PrismaClient();
const BASE_URL = "https://graph.facebook.com/v25.0";
const DASHBOARD_TIME_ZONE = process.env.DASHBOARD_TIME_ZONE || "Asia/Manila";
const META_RECONNECT_REQUIRED = "META_RECONNECT_REQUIRED";

export const maxDuration = 300;

function metaPlatformLabel(platform: string) {
  return platform === "instagram" ? "Instagram" : "Facebook";
}

function metaReconnectPayload(platform: string) {
  const label = metaPlatformLabel(platform);

  return {
    error: `${label} is connected, but its Meta authorization is missing or expired. Reconnect ${label} from Connections before backfilling history.`,
    code: META_RECONNECT_REQUIRED,
    action: "reconnect_meta",
  };
}

type MetricRecord = {
  assetId: string;
  date: Date;
  metricName: string;
  value: number;
};

type MetaInsight = {
  name?: string;
  total_value?: unknown;
  values?: Array<{ end_time?: string; value?: unknown }>;
};

type MetaInsightsResponse = {
  data?: MetaInsight[];
  paging?: { next?: string };
  error?: { code?: number; message?: string; error_user_msg?: string };
};

const FACEBOOK_BACKFILL_METRICS = [
  "page_post_engagements",
  "page_daily_follows",
  "page_views_total",
] as const;

function parseDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

function addUtcDays(date: Date, days: number) {
  const copy = new Date(date);
  copy.setUTCDate(copy.getUTCDate() + days);
  return copy;
}

function currentDashboardDate() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: DASHBOARD_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const part = (type: string) =>
    parts.find((item) => item.type === type)?.value || "";
  return parseDate(`${part("year")}-${part("month")}-${part("day")}`)!;
}

function readNumericValue(value: unknown) {
  const rawValue =
    typeof value === "object" && value !== null && "value" in value
      ? (value as { value?: unknown }).value
      : value;
  const numberValue = Number(rawValue);
  return Number.isFinite(numberValue) ? Math.max(0, numberValue) : null;
}

function metaErrorMessage(data: MetaInsightsResponse, fallback: string) {
  return data.error?.error_user_msg || data.error?.message || fallback;
}

async function fetchFacebookMetric(
  assetId: string,
  accessToken: string,
  metricName: (typeof FACEBOOK_BACKFILL_METRICS)[number],
  since: string,
  until: string,
) {
  const params = new URLSearchParams({
    metric: metricName,
    period: "day",
    since,
    until,
    access_token: accessToken,
  });
  let nextUrl: string | null =
    `${BASE_URL}/${assetId}/insights?${params.toString()}`;
  const insights: MetaInsight[] = [];
  let pageCount = 0;

  while (nextUrl && pageCount < 20) {
    const response = await fetch(nextUrl, { cache: "no-store" });
    const data = (await response.json()) as MetaInsightsResponse;

    if (!response.ok || data.error) {
      return {
        insights: [],
        error: metaErrorMessage(data, `${metricName} could not be loaded.`),
      };
    }

    insights.push(...(data.data || []));
    nextUrl = data.paging?.next || null;
    pageCount += 1;
  }

  if (nextUrl) {
    return {
      insights: [],
      error: `${metricName} pagination exceeded the safety limit.`,
    };
  }

  return { insights, error: null };
}

async function fetchInstagramEngagementReach(
  assetId: string,
  accessToken: string,
  since: string,
  until: string,
) {
  const params = new URLSearchParams({
    metric: "accounts_engaged,reach",
    period: "day",
    metric_type: "total_value",
    since,
    until,
    access_token: accessToken,
  });

  const response = await fetch(
    `${BASE_URL}/${assetId}/insights?${params.toString()}`,
    { cache: "no-store" },
  );
  const data = (await response.json()) as MetaInsightsResponse;

  if (!response.ok || data.error) {
    return {
      accountsEngaged: null,
      reach: null,
      error: metaErrorMessage(
        data,
        "Instagram engagement and reach could not be loaded.",
      ),
    };
  }

  const metricValue = (metricName: "accounts_engaged" | "reach") => {
    const insight = (data.data || []).find(
      (item) => item.name === metricName,
    );
    return insight ? readNumericValue(insight.total_value) : null;
  };

  return {
    accountsEngaged: metricValue("accounts_engaged"),
    reach: metricValue("reach"),
    error: null,
  };
}

async function fetchInstagramFollowerSeries(
  assetId: string,
  accessToken: string,
  since: string,
  until: string,
) {
  const params = new URLSearchParams({
    metric: "follower_count",
    period: "day",
    since,
    until,
    access_token: accessToken,
  });

  const response = await fetch(
    `${BASE_URL}/${assetId}/insights?${params.toString()}`,
    { cache: "no-store" },
  );
  const data = (await response.json()) as MetaInsightsResponse;

  if (!response.ok || data.error) {
    return {
      values: [],
      error: metaErrorMessage(data, "Instagram followers could not be loaded."),
    };
  }

  const insight = (data.data || []).find(
    (item) => item.name === "follower_count",
  );

  return {
    values: insight?.values || [],
    error: null,
  };
}

async function saveRecords(records: MetricRecord[]) {
  let saved = 0;
  for (let index = 0; index < records.length; index += 100) {
    const batch = records.slice(index, index + 100);
    await prisma.$transaction(
      batch.map((record) =>
        prisma.dailyMetric.upsert({
          where: {
            assetId_metricName_date: {
              assetId: record.assetId,
              metricName: record.metricName,
              date: record.date,
            },
          },
          update: { value: record.value },
          create: record,
        }),
      ),
    );
    saved += batch.length;
  }
  return saved;
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const clientId = String(body.clientId || "");
    const platform = String(body.platform || "facebook").toLowerCase();
    const startStr = String(body.start || "");
    const endStr = String(body.end || "");

    if (!clientId || !startStr || !endStr) {
      return Response.json(
        { error: "clientId, start, and end are required" },
        { status: 400 },
      );
    }

    if (platform !== "facebook" && platform !== "instagram") {
      return Response.json({ error: "Invalid platform" }, { status: 400 });
    }

    const startDate = parseDate(startStr);
    const requestedEndDate = parseDate(endStr);
    if (!startDate || !requestedEndDate || startDate > requestedEndDate) {
      return Response.json({ error: "Invalid date range" }, { status: 400 });
    }

    const yesterday = addUtcDays(currentDashboardDate(), -1);
    const endDate =
      requestedEndDate > yesterday
        ? new Date(yesterday)
        : new Date(requestedEndDate);

    if (startDate > endDate) {
      return Response.json(
        { error: "No completed reporting days exist in this date range." },
        { status: 400 },
      );
    }

    const allowed = await canAccessClient(clientId);
    if (!allowed) {
      return Response.json({ error: "Forbidden" }, { status: 403 });
    }

    const asset = await prisma.clientAsset.findFirst({
      where: { clientId, platform, status: "active" },
      orderBy: { createdAt: "desc" },
    });
    if (!asset) {
      return Response.json(
        { error: `No ${platform} asset connected for this client` },
        { status: 404 },
      );
    }

    let tokenRecord = await prisma.metaToken.findUnique({
      where: { assetId: asset.assetId },
    });
    if (!tokenRecord && platform === "instagram") {
      const facebookAsset = await prisma.clientAsset.findFirst({
        where: { clientId, platform: "facebook", status: "active" },
        orderBy: { createdAt: "desc" },
      });
      if (facebookAsset) {
        tokenRecord = await prisma.metaToken.findUnique({
          where: { assetId: facebookAsset.assetId },
        });
      }
    }

    const accessToken = tokenRecord?.pageToken;
    if (!accessToken) {
      return Response.json(
        metaReconnectPayload(platform),
        { status: 400 },
      );
    }

    if (platform === "instagram") {
      const earliest = addUtcDays(yesterday, -89);
      if (startDate < earliest || endDate > yesterday) {
        return Response.json(
          {
            error: "Instagram backfill supports the latest 90 completed days.",
          },
          { status: 400 },
        );
      }

      const records: MetricRecord[] = [];
      const savedMetrics = new Set<string>();
      const unavailableMetrics = new Set<string>();
      const metricErrors: Record<string, string> = {};

      // Engagement and reach return total_value, so request them one completed
      // day at a time. Limited concurrency keeps the 90-day backfill fast
      // without issuing an unsafe burst of Meta API calls.
      const dates: Date[] = [];
      for (let date = new Date(startDate); date <= endDate; date = addUtcDays(date, 1)) {
        dates.push(new Date(date));
      }

      const concurrency = 10;
      for (let index = 0; index < dates.length; index += concurrency) {
        const dateChunk = dates.slice(index, index + concurrency);
        const dayResults = await Promise.all(
          dateChunk.map(async (date) => ({
            date,
            result: await fetchInstagramEngagementReach(
              asset.assetId,
              accessToken,
              formatDate(date),
              formatDate(addUtcDays(date, 1)),
            ),
          })),
        );

        for (const { date, result } of dayResults) {
          if (result.error) {
            unavailableMetrics.add("accounts_engaged");
            unavailableMetrics.add("reach");
            metricErrors.accounts_engaged = result.error;
            metricErrors.reach = result.error;
            continue;
          }

          if (result.accountsEngaged !== null) {
            records.push({
              assetId: asset.assetId,
              date: new Date(date),
              metricName: "accounts_engaged",
              value: result.accountsEngaged,
            });
            savedMetrics.add("accounts_engaged");
          }

          if (result.reach !== null) {
            records.push({
              assetId: asset.assetId,
              date: new Date(date),
              metricName: "reach",
              value: result.reach,
            });
            savedMetrics.add("reach");
          }
        }
      }

      // Follower history can be returned as a daily series. Split the maximum
      // 90-day history into requests of no more than 30 days.
      for (
        let chunkStart = new Date(startDate);
        chunkStart <= endDate;
        chunkStart = addUtcDays(chunkStart, 30)
      ) {
        const inclusiveChunkEnd = new Date(
          Math.min(addUtcDays(chunkStart, 29).getTime(), endDate.getTime()),
        );
        const followerResult = await fetchInstagramFollowerSeries(
          asset.assetId,
          accessToken,
          formatDate(chunkStart),
          formatDate(addUtcDays(inclusiveChunkEnd, 1)),
        );

        if (followerResult.error) {
          unavailableMetrics.add("follower_count");
          metricErrors.follower_count = followerResult.error;
          continue;
        }

        for (const item of followerResult.values) {
          const endBoundary = parseDate(
            String(item.end_time || "").slice(0, 10),
          );
          const metricDate = endBoundary
            ? addUtcDays(endBoundary, -1)
            : null;
          const metricValue = readNumericValue(item.value);

          if (
            !metricDate ||
            metricDate < startDate ||
            metricDate > endDate ||
            metricValue === null
          ) {
            continue;
          }

          records.push({
            assetId: asset.assetId,
            date: metricDate,
            metricName: "follower_count",
            value: metricValue,
          });
          savedMetrics.add("follower_count");
        }
      }

      if (savedMetrics.size === 0) {
        return Response.json(
          {
            error: "Meta returned no usable Instagram Insights data.",
            unavailableMetrics: Array.from(unavailableMetrics),
            metricErrors,
          },
          { status: 502 },
        );
      }

      const saved = await saveRecords(records);
      const warnings = unavailableMetrics.size
        ? [
            `Some Instagram metrics were unavailable and skipped: ${Array.from(unavailableMetrics).join(", ")}.`,
          ]
        : [];

      return Response.json({
        success: true,
        message: `Instagram backfill completed. Saved ${saved} daily metric records.`,
        saved,
        savedMetrics: Array.from(savedMetrics),
        unavailableMetrics: Array.from(unavailableMetrics),
        warnings,
        dataRange: { start: startStr, end: formatDate(endDate) },
      });
    }

    const records: MetricRecord[] = [];
    const savedMetrics = new Set<string>();
    const unavailableMetrics = new Set<string>();
    const metricErrors: Record<string, string> = {};

    // Page Insights permits bounded historical requests. Each metric is called
    // separately so one unavailable metric can never discard valid results.
    for (
      let chunkStart = new Date(startDate);
      chunkStart <= endDate;
      chunkStart = addUtcDays(chunkStart, 90)
    ) {
      const inclusiveChunkEnd = new Date(
        Math.min(addUtcDays(chunkStart, 89).getTime(), endDate.getTime()),
      );
      const untilExclusive = addUtcDays(inclusiveChunkEnd, 1);

      for (const metricName of FACEBOOK_BACKFILL_METRICS) {
        const result = await fetchFacebookMetric(
          asset.assetId,
          accessToken,
          metricName,
          formatDate(chunkStart),
          formatDate(untilExclusive),
        );

        if (result.error) {
          unavailableMetrics.add(metricName);
          metricErrors[metricName] = result.error;
          continue;
        }

        for (const insight of result.insights) {
          for (const item of insight.values || []) {
            const endBoundary = parseDate(
              String(item.end_time || "").slice(0, 10),
            );
            const metricDate = endBoundary
              ? addUtcDays(endBoundary, -1)
              : null;
            if (
              !metricDate ||
              metricDate < startDate ||
              metricDate > endDate
            ) {
              continue;
            }

            const metricValue = readNumericValue(item.value);
            if (metricValue === null) continue;

            records.push({
              assetId: asset.assetId,
              date: metricDate,
              metricName: insight.name || metricName,
              value: metricValue,
            });
            savedMetrics.add(metricName);
          }
        }
      }
    }

    if (savedMetrics.size === 0) {
      return Response.json(
        {
          error: "Meta returned no usable Facebook Page Insights data.",
          unavailableMetrics: Array.from(unavailableMetrics),
          metricErrors,
        },
        { status: 502 },
      );
    }

    const saved = await saveRecords(records);
    const warnings = unavailableMetrics.size
      ? [
          `Some Facebook metrics were unavailable and skipped: ${Array.from(unavailableMetrics).join(", ")}.`,
        ]
      : [];

    return Response.json({
      success: true,
      message: `Facebook backfill completed. Saved ${saved} daily metric records.`,
      saved,
      savedMetrics: Array.from(savedMetrics),
      unavailableMetrics: Array.from(unavailableMetrics),
      warnings,
      dataRange: { start: startStr, end: formatDate(endDate) },
    });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Backfill failed" },
      { status: 500 },
    );
  }
}
