import { Prisma, PrismaClient } from "@prisma/client";
import { canAccessClient, getCurrentUser } from "@/lib/auth/permissions";
import { generateKeywordHistoricalMetrics } from "@/lib/google-keyword-metrics";
import { normalizeKeywordSettings } from "@/lib/keyword-settings";

const prisma = new PrismaClient();

const text = (value: unknown) =>
  typeof value === "string" && value.trim() ? value.trim() : "";

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    const body = (await request.json().catch(() => ({}))) as Record<
      string,
      unknown
    >;
    const clientId = text(body.clientId);

    if (!user || !clientId || !(await canAccessClient(clientId))) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const requestedIds = Array.isArray(body.ids)
      ? body.ids.map(text).filter(Boolean)
      : [];
    const [rows, rawSettings] = await Promise.all([
      prisma.googleKeyword.findMany({
        where: {
          clientId,
          ...(requestedIds.length ? { id: { in: requestedIds } } : {}),
        },
      }),
      prisma.googleKeywordSettings.findUnique({ where: { clientId } }),
    ]);
    if (!rows.length) {
      return Response.json(
        { error: "There are no keywords to sync." },
        { status: 400 },
      );
    }

    const config = normalizeKeywordSettings(rawSettings);
    const groups = new Map<string, typeof rows>();
    const missingLocationRows: typeof rows = [];
    for (const row of rows) {
      const configuredLocation = config.locationOptions.find(
        (option) =>
          option.label.toLowerCase() === row.country.trim().toLowerCase(),
      );
      const locationId =
        row.locationId || configuredLocation?.geoTargetConstantId;
      if (!locationId) {
        missingLocationRows.push(row);
        continue;
      }
      groups.set(locationId, [...(groups.get(locationId) || []), row]);
    }

    const updates: Array<{
      id: string;
locationId: string;
avgMonthlySearches: number | null;
volume12m: number | null;
      volume3m: number | null;
      competition: string | null;
      competitionIndex: number | null;
      lowBid: number | null;
      highBid: number | null;
      monthlyVolumes: Prisma.InputJsonValue;
      metricsStatus: string;
      metricsError: string | null;
      lastSyncedAt: Date;
    }> = [];

    for (const [locationId, groupedRows] of groups) {
      for (let index = 0; index < groupedRows.length; index += 700) {
        const batch = groupedRows.slice(index, index + 700);
        const metricsByKeyword = await generateKeywordHistoricalMetrics({
          clientId,
          keywords: batch.map((row) => row.keyword),
          geoTargetConstantId: locationId,
          languageConstantId: config.languageConstantId,
          keywordPlanNetwork: config.keywordPlanNetwork,
        });

        for (const row of batch) {
          const metrics = metricsByKeyword.get(row.keyword.toLowerCase());
          updates.push({
            id: row.id,
locationId,
avgMonthlySearches: metrics?.avgMonthlySearches ?? null,
volume12m: metrics?.volume12m ?? null,
            volume3m: metrics?.volume3m ?? null,
            competition: metrics?.competition ?? null,
            competitionIndex: metrics?.competitionIndex ?? null,
            lowBid: metrics?.lowBid ?? null,
            highBid: metrics?.highBid ?? null,
            monthlyVolumes: metrics?.monthlyVolumes || [],
            metricsStatus: metrics?.status || "insufficient_data",
            metricsError: null,
            lastSyncedAt: metrics?.syncedAt || new Date(),
          });
        }
      }
    }

    const syncedAt = new Date();
    await prisma.$transaction([
      ...updates.map((update) =>
        prisma.googleKeyword.update({
          where: { id: update.id },
          data: {
  locationId: update.locationId,
  avgMonthlySearches: update.avgMonthlySearches,
  volume12m: update.volume12m,
            volume3m: update.volume3m,
            competition: update.competition,
            competitionIndex: update.competitionIndex,
            lowBid: update.lowBid,
            highBid: update.highBid,
            monthlyVolumes: update.monthlyVolumes,
            metricsStatus: update.metricsStatus,
            metricsError: update.metricsError,
            lastSyncedAt: update.lastSyncedAt,
          },
        }),
      ),
      ...missingLocationRows.map((row) =>
        prisma.googleKeyword.update({
          where: { id: row.id },
          data: {
            metricsStatus: "error",
            metricsError: `${row.country || "This location"} is missing a Google Geo Target ID in Keyword Settings.`,
            lastSyncedAt: syncedAt,
          },
        }),
      ),
    ]);

    const insufficient = updates.filter(
      (update) => update.metricsStatus === "insufficient_data",
    ).length;
    return Response.json({
      success: true,
      synced: updates.length,
      insufficient,
      skipped: missingLocationRows.length,
      lastSyncedAt: syncedAt,
      message: `Synced ${updates.length} keyword${updates.length === 1 ? "" : "s"} with Google Ads.`,
    });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to sync keyword metrics",
      },
      { status: 500 },
    );
  }
}
