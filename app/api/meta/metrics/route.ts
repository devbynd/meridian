import { Prisma } from "@prisma/client";
import { dailyFacebookRate, rateByReach } from "@/lib/meta/engagement-rate";
import { prisma } from "@/lib/prisma";
import { canAccessClient, getCurrentUser } from "@/lib/auth/permissions";



const SUPPORTED_PLATFORMS = new Set(["facebook", "instagram"]);

async function facebookPeriodRate(assetId: string, rows: Record<string, string | number>[]) {
  if (rows.length === 1) return dailyFacebookRate(rows[0]);
  // Meta supplies rolling unique viewer counts. Summing days would double-count viewers.
  const period = rows.length === 7 ? "week" : rows.length === 28 ? "days_28" : null;
  if (!period) return null;
  let engagements = 0;
  for (const row of rows) {
    const count = row.page_post_engagements;
    if (typeof count !== "number" || count < 0) return null;
    engagements += count;
  }

  const token = await prisma.metaToken.findUnique({ where: { assetId }, select: { pageToken: true } });
  if (!token?.pageToken) return null;
  const lastDay = String(rows[rows.length - 1].date);
  const end = new Date(lastDay);
  end.setUTCDate(end.getUTCDate() + 1);
  const endExclusive = end.toISOString().slice(0, 10);
  end.setUTCDate(end.getUTCDate() + 1);
  const metric = "page_total_media_view_unique";
  const params = new URLSearchParams({ metric, period, since: lastDay, until: end.toISOString().slice(0, 10) });
  try {
    const response = await fetch(`https://graph.facebook.com/v25.0/${assetId}/insights?${params}`, {
      headers: { Authorization: `Bearer ${token.pageToken}` },
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
    });
    if (!response.ok) return null;
    const insight = (await response.json()).data?.[0];
    if (insight?.name !== metric || insight.period !== period) return null;
    const point = insight.values?.find((item: { end_time?: string }) =>
      item.end_time?.slice(0, 10) === endExclusive);
    return rateByReach(engagements, point?.value);
  } catch {
    return null;
  }
}

function parseDate(value: string, endOfDay = false) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;

  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(
    Date.UTC(
      year,
      month - 1,
      day,
      endOfDay ? 23 : 0,
      endOfDay ? 59 : 0,
      endOfDay ? 59 : 0,
      endOfDay ? 999 : 0,
    ),
  );

  return Number.isNaN(date.getTime()) ? null : date;
}

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return Response.json(
        { metrics: [], error: "Unauthorized" },
        { status: 401 },
      );
    }

    const { searchParams } = new URL(request.url);
    const start = searchParams.get("start");
    const end = searchParams.get("end");
    const platform = (searchParams.get("platform") || "facebook").toLowerCase();
    const clientId = searchParams.get("clientId");

    if (!clientId) {
      return Response.json(
        { metrics: [], error: "clientId is required" },
        { status: 400 },
      );
    }

    if (!SUPPORTED_PLATFORMS.has(platform)) {
      return Response.json(
        { metrics: [], error: "Invalid platform" },
        { status: 400 },
      );
    }

    if ((start && !end) || (!start && end)) {
      return Response.json(
        { metrics: [], error: "Both start and end dates are required" },
        { status: 400 },
      );
    }

    const startDate = start ? parseDate(start) : null;
    const endDate = end ? parseDate(end, true) : null;

    if ((start && !startDate) || (end && !endDate)) {
      return Response.json(
        { metrics: [], error: "Invalid start or end date" },
        { status: 400 },
      );
    }

    if (startDate && endDate && startDate > endDate) {
      return Response.json(
        { metrics: [], error: "Start date cannot be later than end date" },
        { status: 400 },
      );
    }

    const allowed = await canAccessClient(clientId);
    if (!allowed) {
      return Response.json(
        { metrics: [], error: "Forbidden" },
        { status: 403 },
      );
    }

    const asset = await prisma.clientAsset.findFirst({
      where: { clientId, platform, status: "active" },
      orderBy: { createdAt: "desc" },
    });

    if (!asset) {
      return Response.json(
        {
          metrics: [],
          error: `No ${platform} asset connected for this client`,
        },
        { status: 404 },
      );
    }

    const where: Prisma.DailyMetricWhereInput = { assetId: asset.assetId };
    if (startDate && endDate) {
      where.date = { gte: startDate, lte: endDate };
    }

    const [metrics, firstMetric, lastMetric, availabilityRows] =
      await Promise.all([
        prisma.dailyMetric.findMany({ where, orderBy: { date: "asc" } }),
        prisma.dailyMetric.findFirst({
          where: { assetId: asset.assetId },
          orderBy: { date: "asc" },
          select: { date: true },
        }),
        prisma.dailyMetric.findFirst({
          where: { assetId: asset.assetId },
          orderBy: { date: "desc" },
          select: { date: true },
        }),
        prisma.dailyMetric.groupBy({
          by: ["metricName"],
          where: { assetId: asset.assetId },
          _min: { date: true },
          _max: { date: true },
          _count: { _all: true },
        }),
      ]);

    const grouped: Record<string, Record<string, string | number>> = {};
    const coverageDatesByMetric: Record<string, Set<string>> = {};

    for (const metric of metrics) {
      const date = metric.date.toISOString().slice(0, 10);
      const metricName = metric.metricName;
      if (!grouped[date]) grouped[date] = { date };
      grouped[date][metricName] = metric.value;

      if (!coverageDatesByMetric[metricName]) {
        coverageDatesByMetric[metricName] = new Set<string>();
      }
      coverageDatesByMetric[metricName].add(date);
    }

    const coverageByMetric = Object.fromEntries(
      Object.entries(coverageDatesByMetric).map(([metricName, dateSet]) => {
        const dates = Array.from(dateSet).sort();
        return [
          metricName,
          {
            availableFrom: dates[0],
            availableTo: dates.at(-1)!,
            points: dates.length,
          },
        ];
      }),
    );

    // Keep the selected date range visible even when some days were never
    // synced. Missing days remain null in Recharts instead of being mistaken
    // for zero or making the chart appear artificially truncated.
    if (startDate && endDate) {
      const cursor = new Date(startDate);
      while (cursor <= endDate) {
        const date = cursor.toISOString().slice(0, 10);
        if (!grouped[date]) grouped[date] = { date };
        cursor.setUTCDate(cursor.getUTCDate() + 1);
      }
    }

    const dailyMetrics = Object.values(grouped).sort((a, b) =>
      String(a.date).localeCompare(String(b.date)),
    );

    const availabilityByMetric = availabilityRows.reduce<
      Record<
        string,
        { availableFrom: string; availableTo: string; points: number }
      >
    >((result, row) => {
      const metricName = row.metricName;
      const availableFrom = row._min.date?.toISOString().slice(0, 10);
      const availableTo = row._max.date?.toISOString().slice(0, 10);
      if (!availableFrom || !availableTo) return result;

      const existing = result[metricName];
      if (!existing) {
        result[metricName] = {
          availableFrom,
          availableTo,
          points: row._count._all,
        };
      } else {
        if (availableFrom < existing.availableFrom) {
          existing.availableFrom = availableFrom;
        }
        if (availableTo > existing.availableTo) {
          existing.availableTo = availableTo;
        }
        existing.points += row._count._all;
      }

      return result;
    }, {});

    return Response.json({
      metrics: dailyMetrics,
      engagementRate: platform === "facebook" && start && end && searchParams.has("includeRate")
        ? await facebookPeriodRate(asset.assetId, dailyMetrics)
        : null,
      availableFrom: firstMetric?.date.toISOString().slice(0, 10) || null,
      availableTo: lastMetric?.date.toISOString().slice(0, 10) || null,
      availableMetrics: Object.keys(coverageByMetric).sort(),
      coverageByMetric,
      availabilityByMetric,
      requestedRange:
        start && end
          ? {
              start,
              end,
              days: dailyMetrics.length,
            }
          : null,
      error: null,
    });
  } catch (error) {
    console.error("METRICS API ERROR:", error);
    return Response.json(
      {
        metrics: [],
        error:
          error instanceof Error ? error.message : "Failed to load metrics",
      },
      { status: 500 },
    );
  }
}
