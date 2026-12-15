import { prisma } from "@/lib/prisma";
import { rateByReach } from "@/lib/meta/engagement-rate";
import { canAccessClient, getCurrentUser } from "@/lib/auth/permissions";


const BASE_URL = "https://graph.facebook.com/v25.0";
const DASHBOARD_TIME_ZONE = process.env.DASHBOARD_TIME_ZONE || "Asia/Manila";

type MetaInsight = {
  name?: string;
  total_value?: unknown;
  values?: Array<{ value?: unknown; end_time?: string }>;
};

type MetaInsightsResponse = {
  data?: MetaInsight[];
  error?: { message?: string; error_user_msg?: string };
};

type DailyInstagramMetric = {
  total_interactions?: number | null;
  date: string;
  accounts_engaged: number | null;
  reach: number | null;
  follower_count: number | null;
};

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
  if (rawValue == null || rawValue === "") return null;
  const numberValue = Number(rawValue);
  return Number.isFinite(numberValue) ? numberValue : null;
}

async function fetchMetric(
  assetId: string,
  accessToken: string,
  metricName: "accounts_engaged" | "reach" | "follower_count",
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
  if (metricName !== "follower_count") {
    params.set("metric_type", "total_value");
  }

  const response = await fetch(
    `${BASE_URL}/${assetId}/insights?${params.toString()}`,
    { cache: "no-store" },
  );
  const data = (await response.json()) as MetaInsightsResponse;

  if (!response.ok || data.error) {
    return {
      value: null,
      error:
        data.error?.error_user_msg ||
        data.error?.message ||
        `${metricName} could not be loaded.`,
    };
  }

  const insight = (data.data || []).find((item) => item.name === metricName);
  if (!insight) return { value: null, error: null };

  if (metricName !== "follower_count") {
    return { value: readNumericValue(insight.total_value), error: null };
  }

  return {
    value: (insight.values || []).reduce(
      (sum, item) => sum + (readNumericValue(item.value) || 0),
      0,
    ),
    error: null,
  };
}

async function fetchEngagementReach(
  assetId: string,
  accessToken: string,
  since: string,
  until: string,
  includeInteractions = true,
): Promise<{ accountsEngaged: number | null; reach: number | null; interactions: number | null; error: string | null }> {
  const params = new URLSearchParams({
    metric: includeInteractions ? "accounts_engaged,reach,total_interactions" : "accounts_engaged,reach",
    metric_type: "total_value",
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
    if (includeInteractions && response.status === 400) {
      return fetchEngagementReach(assetId, accessToken, since, until, false);
    }
    return {
      interactions: null,
      accountsEngaged: null,
      reach: null,
      error:
        data.error?.error_user_msg ||
        data.error?.message ||
        "Instagram engagement and reach could not be loaded.",
    };
  }

  const findValue = (metricName: "accounts_engaged" | "reach" | "total_interactions") => {
    const insight = (data.data || []).find(
      (item) => item.name === metricName,
    );
    return insight ? readNumericValue(insight.total_value) : null;
  };

  return {
    accountsEngaged: findValue("accounts_engaged"),
    interactions: findValue("total_interactions"),
    reach: findValue("reach"),
    error: null,
  };
}

async function loadDailyMetrics(
  assetId: string,
  accessToken: string,
  startDate: Date,
  endDate: Date,
) {
  const dates: Date[] = [];
  for (let cursor = new Date(startDate); cursor <= endDate; cursor = addUtcDays(cursor, 1)) {
    dates.push(cursor);
  }

  const rows: DailyInstagramMetric[] = [];
  const warningSet = new Set<string>();
  const concurrency = 5;

  for (let index = 0; index < dates.length; index += concurrency) {
    const chunk = dates.slice(index, index + concurrency);
    const chunkRows = await Promise.all(
      chunk.map(async (date) => {
        const day = formatDate(date);
        const nextDay = formatDate(addUtcDays(date, 1));
        const [engagementReach, followers] = await Promise.all([
          fetchEngagementReach(assetId, accessToken, day, nextDay),
          fetchMetric(
            assetId,
            accessToken,
            "follower_count",
            day,
            nextDay,
          ),
        ]);

        if (engagementReach.error) warningSet.add(engagementReach.error);
        if (followers.error) warningSet.add(followers.error);

        return {
          date: day,
          total_interactions: engagementReach.interactions,
          accounts_engaged:
            engagementReach.accountsEngaged === null
              ? null
              : Math.max(0, engagementReach.accountsEngaged),
          reach:
            engagementReach.reach === null
              ? null
              : Math.max(0, engagementReach.reach),
          follower_count:
            followers.value === null
              ? null
              : Math.max(0, followers.value),
        };
      }),
    );
    rows.push(...chunkRows);
  }

  return { rows, warnings: Array.from(warningSet) };
}

async function loadStoredDailyMetrics(
  assetId: string,
  startDate: Date,
  endDate: Date,
) {
  const storedMetrics = await prisma.dailyMetric.findMany({
    where: {
      assetId,
      date: {
        gte: startDate,
        lt: addUtcDays(endDate, 1),
      },
      metricName: {
        in: ["accounts_engaged", "reach", "follower_count"],
      },
    },
    orderBy: { date: "asc" },
  });

  const rowsByDate = new Map<string, DailyInstagramMetric>();
  for (
    let cursor = new Date(startDate);
    cursor <= endDate;
    cursor = addUtcDays(cursor, 1)
  ) {
    const date = formatDate(cursor);
    rowsByDate.set(date, {
      date,
      accounts_engaged: null,
      reach: null,
      follower_count: null,
    });
  }

  for (const metric of storedMetrics) {
    const date = formatDate(metric.date);
    const row = rowsByDate.get(date);
    if (!row) continue;

    const value = Math.max(0, Number(metric.value || 0));
    if (metric.metricName === "accounts_engaged") {
      row.accounts_engaged = value;
    } else if (metric.metricName === "reach") {
      row.reach = value;
    } else if (metric.metricName === "follower_count") {
      row.follower_count = value;
    }
  }

  return Array.from(rowsByDate.values());
}

function summarizeDailyMetrics(rows: DailyInstagramMetric[]) {
  return {
    accountsEngaged: rows.reduce(
      (sum, row) => sum + Math.max(0, Number(row.accounts_engaged || 0)),
      0,
    ),
    reach: rows.reduce(
      (sum, row) => sum + Math.max(0, Number(row.reach || 0)),
      0,
    ),
    followerCount: rows.reduce(
      (sum, row) => sum + Math.max(0, Number(row.follower_count || 0)),
      0,
    ),
    followerAvailable: rows.some((row) => row.follower_count !== null),
    hasStoredData: rows.some(
      (row) =>
        row.accounts_engaged !== null ||
        row.reach !== null ||
        row.follower_count !== null,
    ),
  };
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

    if (!clientId) {
      return Response.json({ error: "clientId is required" }, { status: 400 });
    }

    if (!start || !end) {
      return Response.json(
        { error: "Missing start or end date" },
        { status: 400 },
      );
    }

    const startDate = parseDate(start);
    const endDate = parseDate(end);
    if (!startDate || !endDate || startDate > endDate) {
      return Response.json({ error: "Invalid date range" }, { status: 400 });
    }

    const allowed = await canAccessClient(clientId);
    if (!allowed) {
      return Response.json({ error: "Forbidden" }, { status: 403 });
    }

    const asset = await prisma.clientAsset.findFirst({
      where: { clientId, platform: "instagram", status: "active" },
      orderBy: { createdAt: "desc" },
    });

    if (!asset) {
      return Response.json(
        { error: "No instagram asset connected for this client" },
        { status: 404 },
      );
    }

    const yesterday = currentDashboardDate();
    yesterday.setUTCDate(yesterday.getUTCDate() - 1);
    const effectiveEnd = endDate < yesterday ? endDate : yesterday;

    if (startDate > effectiveEnd) {
      return Response.json(
        { error: "No completed reporting days exist in this date range." },
        { status: 400 },
      );
    }

    const inclusiveDays =
      Math.floor((effectiveEnd.getTime() - startDate.getTime()) / 86_400_000) +
      1;

    // Instagram Insights rejects live requests whose since/until span is more
    // than 30 days. Longer dashboard ranges must therefore be served from the
    // daily values already synced into our database.
    if (inclusiveDays > 30) {
      const dailyMetrics = await loadStoredDailyMetrics(
        asset.assetId,
        startDate,
        effectiveEnd,
      );
      const storedTotals = summarizeDailyMetrics(dailyMetrics);

      return Response.json({
        reach: storedTotals.reach,
        accountsEngaged: storedTotals.accountsEngaged,
        followerCount: storedTotals.followerAvailable
          ? storedTotals.followerCount
          : null,
        followerAvailable: storedTotals.followerAvailable,
        dailyMetrics,
        source: "stored",
        dataRange: { start, end: formatDate(effectiveEnd) },
        dataThrough: formatDate(effectiveEnd),
        warnings: storedTotals.hasStoredData
          ? [
              "Instagram live insights are limited to 30 completed days. This longer range uses stored daily data.",
            ]
          : [
              "Instagram live insights are limited to 30 completed days, and no stored daily data is available for this range yet.",
            ],
        error: null,
      });
    }

    let tokenRecord = await prisma.metaToken.findUnique({
      where: { assetId: asset.assetId },
    });

    if (!tokenRecord) {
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
      const dailyMetrics = await loadStoredDailyMetrics(
        asset.assetId,
        startDate,
        effectiveEnd,
      );
      const storedTotals = summarizeDailyMetrics(dailyMetrics);

      return Response.json({
        reach: storedTotals.reach,
        accountsEngaged: storedTotals.accountsEngaged,
        followerCount: storedTotals.followerAvailable
          ? storedTotals.followerCount
          : null,
        followerAvailable: storedTotals.followerAvailable,
        dailyMetrics,
        source: "stored",
        dataRange: { start, end: formatDate(effectiveEnd) },
        dataThrough: formatDate(effectiveEnd),
        warnings: [],
        error: null,
      });
    }

    const untilExclusive = formatDate(addUtcDays(effectiveEnd, 1));
    const warningSet = new Set<string>();
    const totals: Record<string, number | null> = {
      reach: null,
      accounts_engaged: null,
    };

    const periodTotals = await fetchEngagementReach(
      asset.assetId,
      accessToken,
      start,
      untilExclusive,
    );
    if (periodTotals.error) warningSet.add(periodTotals.error);
    totals.reach = periodTotals.reach;
    totals.accounts_engaged = periodTotals.accountsEngaged;

    if (totals.reach === null && totals.accounts_engaged === null) {
      const dailyMetrics = await loadStoredDailyMetrics(
        asset.assetId,
        startDate,
        effectiveEnd,
      );
      const storedTotals = summarizeDailyMetrics(dailyMetrics);

      return Response.json({
        reach: storedTotals.reach,
        accountsEngaged: storedTotals.accountsEngaged,
        followerCount: storedTotals.followerAvailable
          ? storedTotals.followerCount
          : null,
        followerAvailable: storedTotals.followerAvailable,
        dailyMetrics,
        source: "stored_fallback",
        dataRange: { start, end: formatDate(effectiveEnd) },
        dataThrough: formatDate(effectiveEnd),
        warnings: [],
        error: null,
      });
    }

    const followerEnd = effectiveEnd;
    const followerAvailable = startDate <= followerEnd && inclusiveDays > 0;

    let followerCount: number | null = null;
    let dailyMetrics: DailyInstagramMetric[] = [];

    if (followerAvailable) {
      const dailyResult = await loadDailyMetrics(
        asset.assetId,
        accessToken,
        startDate,
        followerEnd,
      );
      dailyMetrics = dailyResult.rows;
      dailyResult.warnings.forEach((warning) => warningSet.add(warning));
      followerCount = dailyMetrics.reduce(
        (sum, row) => sum + Math.max(0, Number(row.follower_count || 0)),
        0,
      );
    }

    return Response.json({
      reach: totals.reach ?? 0,
      accountsEngaged: totals.accounts_engaged ?? 0,
      followerCount,
      followerAvailable: followerCount !== null,
      dailyMetrics,
      source: "live",
      engagementRate: rateByReach(periodTotals.interactions, periodTotals.reach),
      dataRange: { start, end: formatDate(effectiveEnd) },
      dataThrough: formatDate(effectiveEnd),
      warnings: Array.from(warningSet),
      error: null,
    });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to load Instagram period totals",
      },
      { status: 500 },
    );
  }
}
