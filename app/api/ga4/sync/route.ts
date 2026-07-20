import { BetaAnalyticsDataClient } from "@google-analytics/data";
import { PrismaClient } from "@prisma/client";
import { canAccessClient, getCurrentUser } from "@/lib/auth/permissions";

const prisma = new PrismaClient();
const analyticsDataClient = new BetaAnalyticsDataClient();

function isDate(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function parseGaDate(value: string) {
  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(4, 6));
  const day = Number(value.slice(6, 8));
  return new Date(Date.UTC(year, month - 1, day));
}

function chunks<T>(items: T[], size: number) {
  const result: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    result.push(items.slice(index, index + size));
  }
  return result;
}

export async function POST(request: Request) {
  let syncLogId: string | null = null;

  try {
    const user = await getCurrentUser();
    if (!user) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const clientId = body.clientId;
    const start = body.start;
    const end = body.end;

    if (!clientId) {
      return Response.json({ error: "clientId is required" }, { status: 400 });
    }
    if (!isDate(start) || !isDate(end) || start > end) {
      return Response.json({ error: "Invalid date range" }, { status: 400 });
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
        { error: "No active GA4 property connected for this client" },
        { status: 404 },
      );
    }

    const syncLog = await prisma.gaSyncLog.create({
      data: {
        gaPropertyId: gaProperty.id,
        status: "running",
        message: `GA4 sync started for ${start} to ${end}`,
        startedAt: new Date(),
      },
    });
    syncLogId = syncLog.id;

    const allRows: any[] = [];
    const limit = 10_000;
    let offset = 0;

    while (true) {
      const [report] = await analyticsDataClient.runReport({
        property: `properties/${gaProperty.propertyId}`,
        dateRanges: [{ startDate: start, endDate: end }],
        dimensions: [
          { name: "date" },
          { name: "sessionSource" },
          { name: "sessionMedium" },
          { name: "landingPagePlusQueryString" },
        ],
        metrics: [
          { name: "sessions" },
          { name: "totalUsers" },
          { name: "keyEvents" },
          { name: "engagedSessions" },
          { name: "engagementRate" },
          { name: "userEngagementDuration" },
        ],
        limit,
        offset,
      });

      const rows = report.rows || [];
      allRows.push(...rows);
      offset += rows.length;

      if (!rows.length || offset >= Number(report.rowCount || 0)) break;
    }

    const records = allRows.flatMap((row) => {
      const dateValue = row.dimensionValues?.[0]?.value || "";
      if (!/^\d{8}$/.test(dateValue)) return [];

      const landingPageValue = row.dimensionValues?.[3]?.value;
      return [
        {
          gaPropertyId: gaProperty.id,
          date: parseGaDate(dateValue),
          source: row.dimensionValues?.[1]?.value || "(not set)",
          medium: row.dimensionValues?.[2]?.value || "(not set)",
          landingPage:
            landingPageValue && landingPageValue !== "(not set)"
              ? landingPageValue
              : "Unknown Page",
          sessions: Number(row.metricValues?.[0]?.value || 0),
          users: Number(row.metricValues?.[1]?.value || 0),
          conversions: Number(row.metricValues?.[2]?.value || 0),
          engagedSessions: Number(row.metricValues?.[3]?.value || 0),
          engagementRate: Number(row.metricValues?.[4]?.value || 0),
          userEngagementDuration: Number(row.metricValues?.[5]?.value || 0),
        },
      ];
    });

    const lastSyncedAt = new Date();
    const startUtc = new Date(`${start}T00:00:00.000Z`);
    const endUtc = new Date(`${end}T23:59:59.999Z`);

    await prisma.$transaction(async (tx) => {
      await tx.gaDailyMetric.deleteMany({
        where: {
          gaPropertyId: gaProperty.id,
          date: { gte: startUtc, lte: endUtc },
        },
      });

      for (const batch of chunks(records, 1_000)) {
        await tx.gaDailyMetric.createMany({ data: batch });
      }

      await tx.gaProperty.update({
        where: { id: gaProperty.id },
        data: { lastSyncedAt },
      });

      await tx.gaSyncLog.update({
        where: { id: syncLog.id },
        data: {
          status: "success",
          message: `GA4 sync completed. Saved ${records.length} rows.`,
          finishedAt: lastSyncedAt,
        },
      });
    });

    return Response.json({
      success: true,
      message: `GA4 sync completed. Saved ${records.length} rows.`,
      saved: records.length,
      propertyId: gaProperty.propertyId,
      lastSyncedAt,
    });
  } catch (error) {
    if (syncLogId) {
      await prisma.gaSyncLog
        .update({
          where: { id: syncLogId },
          data: {
            status: "failed",
            message: error instanceof Error ? error.message : "GA4 sync failed",
            finishedAt: new Date(),
          },
        })
        .catch(() => undefined);
    }

    console.error("GA4 SYNC ERROR:", error);
    return Response.json(
      { error: error instanceof Error ? error.message : "GA4 sync failed" },
      { status: 500 },
    );
  }
}