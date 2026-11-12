import { prisma } from "@/lib/prisma";
import { canAccessClient, getCurrentUser } from "@/lib/auth/permissions";



type Totals = {
  spend: number;
  impressions: number;
  clicks: number;
  reach: number;
  results: number;
  linkClicks: number;
  messagingConversationsStarted: number;
  newMessagingContacts: number;
};

type DailyRow = Totals & {
  date: Date;
};

type CampaignBreakdownRow = Totals & {
  campaignId: string;
  campaignName: string;
  status: string | null;
  objective: string | null;
};

type AdSetBreakdownRow = Totals & {
  adSetId: string;
  adSetName: string;
  campaignId: string;
  status: string | null;
};

type AdBreakdownRow = Totals & {
  adId: string;
  adName: string;
  campaignId: string;
  campaignName: string | null;
  adSetId: string;
  adSetName: string | null;
  status: string | null;
};

function computeDerived(
  spend: number,
  impressions: number,
  clicks: number,
  reach: number,
  results: number,
) {
  const ctr = impressions > 0 ? (clicks / impressions) * 100 : 0;
  const cpc = clicks > 0 ? spend / clicks : 0;
  const cpm = impressions > 0 ? (spend / impressions) * 1000 : 0;
  const frequency = reach > 0 ? impressions / reach : 0;
  const costPerResult = results > 0 ? spend / results : 0;

  return { ctr, cpc, cpm, frequency, costPerResult };
}

function emptyTotals(): Totals {
  return {
    spend: 0,
    impressions: 0,
    clicks: 0,
    reach: 0,
    results: 0,
    linkClicks: 0,
    messagingConversationsStarted: 0,
    newMessagingContacts: 0,
  };
}

function addToTotals(target: Totals, source: Totals) {
  target.spend += Number(source.spend || 0);
  target.impressions += Number(source.impressions || 0);
  target.clicks += Number(source.clicks || 0);
  target.reach += Number(source.reach || 0);
  target.results += Number(source.results || 0);
  target.linkClicks += Number(source.linkClicks || 0);
  target.messagingConversationsStarted += Number(
    source.messagingConversationsStarted || 0,
  );
  target.newMessagingContacts += Number(source.newMessagingContacts || 0);
}

function withDerived<T extends Totals>(row: T) {
  return {
    ...row,
    ...computeDerived(
      row.spend,
      row.impressions,
      row.clicks,
      row.reach,
      row.results,
    ),
  };
}

function parseDateFilter(start: string | null, end: string | null) {
  const dateFilter: { gte?: Date; lte?: Date } = {};

  if (start) {
    const startDate = new Date(`${start}T00:00:00.000Z`);

    if (Number.isNaN(startDate.getTime())) {
      throw new Error("Invalid start date");
    }

    dateFilter.gte = startDate;
  }

  if (end) {
    const endDate = new Date(`${end}T23:59:59.999Z`);

    if (Number.isNaN(endDate.getTime())) {
      throw new Error("Invalid end date");
    }

    dateFilter.lte = endDate;
  }

  if (
    dateFilter.gte &&
    dateFilter.lte &&
    dateFilter.gte.getTime() > dateFilter.lte.getTime()
  ) {
    throw new Error("The start date must be before the end date");
  }

  return Object.keys(dateFilter).length > 0 ? dateFilter : undefined;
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
    const campaignId = searchParams.get("campaignId") || "all";

    if (!clientId) {
      return Response.json({ error: "clientId is required" }, { status: 400 });
    }

    const allowed = await canAccessClient(clientId);

    if (!allowed) {
      return Response.json({ error: "Forbidden" }, { status: 403 });
    }

    const asset = await prisma.clientAsset.findFirst({
      where: { clientId, platform: "ads", status: "active" },
    });

    if (!asset) {
      return Response.json({
        campaign: null,
        summary: withDerived(emptyTotals()),
        metrics: [],
        campaignBreakdown: [],
        adSetBreakdown: [],
        adBreakdown: [],
        campaignOptions: [],
        adSetOptions: [],
        statusOptions: [],
        currency: null,
        lastSyncedAt: null,
        error: "No ads asset connected for this client",
      });
    }

    const dateFilter = parseDateFilter(start, end);

    // These catalogs are intentionally independent of the selected date range.
    // This keeps every campaign and ad set visible even when it recorded zero
    // delivery during the selected period.
    const [campaignCatalog, adSetCatalog, bounds] = await Promise.all([
      prisma.adCampaignMetric.findMany({
        where: { assetId: asset.assetId },
        select: {
          campaignId: true,
          campaignName: true,
          status: true,
          objective: true,
        },
        distinct: ["campaignId"],
        orderBy: { campaignName: "asc" },
      }),
      prisma.adSetMetric.findMany({
        where: { assetId: asset.assetId },
        select: {
          adSetId: true,
          adSetName: true,
          campaignId: true,
          status: true,
        },
        distinct: ["adSetId"],
        orderBy: { adSetName: "asc" },
      }),
      prisma.adCampaignMetric.aggregate({
        where: { assetId: asset.assetId },
        _min: { date: true },
        _max: { date: true },
      }),
    ]);

    const campaignWhere: {
      assetId: string;
      campaignId?: string;
      date?: { gte?: Date; lte?: Date };
    } = {
      assetId: asset.assetId,
    };

    if (campaignId !== "all") {
      campaignWhere.campaignId = campaignId;
    }

    if (dateFilter) {
      campaignWhere.date = dateFilter;
    }

    const campaignMetricRows = await prisma.adCampaignMetric.findMany({
      where: campaignWhere,
      orderBy: { date: "asc" },
    });

    // Seed the overview using the full campaign catalog so campaigns with zero
    // delivery in the selected date range are still displayed.
    const campaignMap = new Map<string, CampaignBreakdownRow>();

    for (const campaign of campaignCatalog) {
      if (campaignId !== "all" && campaign.campaignId !== campaignId) continue;

      campaignMap.set(campaign.campaignId, {
        campaignId: campaign.campaignId,
        campaignName: campaign.campaignName,
        status: campaign.status,
        objective: campaign.objective,
        ...emptyTotals(),
      });
    }

    for (const row of campaignMetricRows) {
      const existing = campaignMap.get(row.campaignId) || {
        campaignId: row.campaignId,
        campaignName: row.campaignName,
        status: row.status,
        objective: row.objective,
        ...emptyTotals(),
      };

      existing.campaignName = row.campaignName;
      existing.status = row.status;
      existing.objective = row.objective;
      addToTotals(existing, row);
      campaignMap.set(row.campaignId, existing);
    }

    const campaignBreakdown = Array.from(campaignMap.values())
      .map(withDerived)
      .sort((a, b) => b.spend - a.spend);

    const selectedCampaign =
      campaignId === "all"
        ? null
        : campaignBreakdown.find(
            (item: CampaignBreakdownRow) => item.campaignId === campaignId,
          ) ||
          campaignCatalog.find(
            (item: {
              campaignId: string;
              campaignName: string;
              status: string | null;
              objective: string | null;
            }) => item.campaignId === campaignId,
          ) ||
          null;

    // Create daily chart/table data. When no campaign is selected, campaigns
    // are combined into one row per day for backwards compatibility.
    const dailyMap = new Map<string, DailyRow>();

    for (const row of campaignMetricRows) {
      const key = row.date.toISOString().split("T")[0];
      const existing = dailyMap.get(key) || {
        date: row.date,
        ...emptyTotals(),
      };

      addToTotals(existing, row);
      dailyMap.set(key, existing);
    }

    const metrics = Array.from(dailyMap.values())
      .sort((a, b) => a.date.getTime() - b.date.getTime())
      .map((row) => ({
        ...withDerived(row),
        date: row.date.toISOString().split("T")[0],
      }));

    const summaryTotals = emptyTotals();

    for (const row of dailyMap.values()) {
      addToTotals(summaryTotals, row);
    }

    const summary = withDerived(summaryTotals);

    let adSetBreakdown: Array<
      AdSetBreakdownRow & ReturnType<typeof computeDerived>
    > = [];
    let adBreakdown: Array<AdBreakdownRow & ReturnType<typeof computeDerived>> =
      [];
    let adCatalog: Array<{
      adId: string;
      adName: string;
      campaignId: string;
      campaignName: string | null;
      adSetId: string;
      adSetName: string | null;
      status: string | null;
    }> = [];

    if (campaignId !== "all") {
      const adSetWhere: {
        assetId: string;
        campaignId: string;
        date?: { gte?: Date; lte?: Date };
      } = {
        assetId: asset.assetId,
        campaignId,
      };

      if (dateFilter) {
        adSetWhere.date = dateFilter;
      }

      const adWhere: {
        assetId: string;
        campaignId: string;
        date?: { gte?: Date; lte?: Date };
      } = {
        assetId: asset.assetId,
        campaignId,
      };

      if (dateFilter) {
        adWhere.date = dateFilter;
      }

      const [adSetMetricRows, adMetricRows, adCatalogRows] = await Promise.all([
        prisma.adSetMetric.findMany({
          where: adSetWhere,
          orderBy: { date: "asc" },
        }),
        prisma.adMetric.findMany({
          where: adWhere,
          orderBy: { date: "asc" },
        }),
        prisma.adMetric.findMany({
          where: { assetId: asset.assetId, campaignId },
          select: {
            adId: true,
            adName: true,
            campaignId: true,
            campaignName: true,
            adSetId: true,
            adSetName: true,
            status: true,
          },
          distinct: ["adId"],
          orderBy: { adName: "asc" },
        }),
      ]);

      adCatalog = adCatalogRows;

      const adSetMap = new Map<string, AdSetBreakdownRow>();

      for (const adSet of adSetCatalog) {
        if (adSet.campaignId !== campaignId) continue;

        adSetMap.set(adSet.adSetId, {
          adSetId: adSet.adSetId,
          adSetName: adSet.adSetName,
          campaignId: adSet.campaignId,
          status: adSet.status,
          ...emptyTotals(),
        });
      }

      for (const row of adSetMetricRows) {
        const existing = adSetMap.get(row.adSetId) || {
          adSetId: row.adSetId,
          adSetName: row.adSetName,
          campaignId: row.campaignId,
          status: row.status,
          ...emptyTotals(),
        };

        existing.adSetName = row.adSetName;
        existing.status = row.status;
        addToTotals(existing, row);
        adSetMap.set(row.adSetId, existing);
      }

      adSetBreakdown = Array.from(adSetMap.values())
        .map(withDerived)
        .sort((a, b) => b.spend - a.spend);

      const adMap = new Map<string, AdBreakdownRow>();

      for (const ad of adCatalog) {
        adMap.set(ad.adId, {
          adId: ad.adId,
          adName: ad.adName,
          campaignId: ad.campaignId,
          campaignName: ad.campaignName,
          adSetId: ad.adSetId,
          adSetName: ad.adSetName,
          status: ad.status,
          ...emptyTotals(),
        });
      }

      for (const row of adMetricRows) {
        const existing = adMap.get(row.adId) || {
          adId: row.adId,
          adName: row.adName,
          campaignId: row.campaignId,
          campaignName: row.campaignName,
          adSetId: row.adSetId,
          adSetName: row.adSetName,
          status: row.status,
          ...emptyTotals(),
        };

        existing.adName = row.adName;
        existing.campaignName = row.campaignName;
        existing.adSetId = row.adSetId;
        existing.adSetName = row.adSetName;
        existing.status = row.status;
        addToTotals(existing, row);
        adMap.set(row.adId, existing);
      }

      adBreakdown = Array.from(adMap.values())
        .map(withDerived)
        .sort((a, b) => b.spend - a.spend);
    }

    const statusSet = new Set<string>();

    for (const row of campaignCatalog) {
      if (row.status) statusSet.add(row.status);
    }

    for (const row of adSetCatalog) {
      if (row.status) statusSet.add(row.status);
    }

    for (const row of adCatalog) {
      if (row.status) statusSet.add(row.status);
    }

    return Response.json({
      campaign: selectedCampaign
        ? {
            campaignId: selectedCampaign.campaignId,
            campaignName: selectedCampaign.campaignName,
            status: selectedCampaign.status,
            objective: selectedCampaign.objective,
          }
        : null,
      summary,
      metrics,
      campaignBreakdown,
      adSetBreakdown,
      adBreakdown,

      campaignOptions: campaignCatalog.map(
        (campaign: { campaignId: string; campaignName: string }) => ({
          id: campaign.campaignId,
          name: campaign.campaignName,
        }),
      ),
      adSetOptions: adSetCatalog.map(
        (adSet: {
          adSetId: string;
          adSetName: string;
          campaignId: string;
        }) => ({
          id: adSet.adSetId,
          name: adSet.adSetName,
          campaignId: adSet.campaignId,
        }),
      ),
      statusOptions: Array.from(statusSet).sort(),
      currency: asset.currency || "USD",
      lastSyncedAt: asset.latestSync || asset.updatedAt,
      availableStart: bounds._min.date?.toISOString().slice(0, 10) || null,
      availableEnd: bounds._max.date?.toISOString().slice(0, 10) || null,
      error: null,
    });
  } catch (error) {
    console.error("ADS BREAKDOWN API ERROR:", error);

    const message =
      error instanceof Error ? error.message : "Failed to load ads breakdown";
    const status =
      message === "Invalid start date" ||
      message === "Invalid end date" ||
      message === "The start date must be before the end date"
        ? 400
        : 500;

    return Response.json(
      {
        campaign: null,
        summary: withDerived(emptyTotals()),
        metrics: [],
        campaignBreakdown: [],
        adSetBreakdown: [],
        adBreakdown: [],
        campaignOptions: [],
        adSetOptions: [],
        statusOptions: [],
        currency: null,
        lastSyncedAt: null,
        error: message,
      },
      { status },
    );
  }
}
