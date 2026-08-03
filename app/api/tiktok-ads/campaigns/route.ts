import { PrismaClient } from "@prisma/client";
import { canAccessClient, getCurrentUser } from "@/lib/auth/permissions";

const prisma = new PrismaClient();

type Totals = {
  spend: number;
  impressions: number;
  reach: number;
  clicks: number;
  conversions: number;
  videoViews: number;
  likes: number;
  comments: number;
  shares: number;
};

const empty = (): Totals => ({
  spend: 0, impressions: 0, reach: 0, clicks: 0, conversions: 0,
  videoViews: 0, likes: 0, comments: 0, shares: 0,
});

function add(target: Totals, source: Totals) {
  for (const key of Object.keys(target) as (keyof Totals)[]) {
    target[key] += Number(source[key] || 0);
  }
}

function derived<T extends Totals>(row: T) {
  return {
    ...row,
    frequency: row.reach > 0 ? row.impressions / row.reach : 0,
    ctr: row.impressions > 0 ? (row.clicks / row.impressions) * 100 : 0,
    cpc: row.clicks > 0 ? row.spend / row.clicks : 0,
    cpm: row.impressions > 0 ? (row.spend / row.impressions) * 1000 : 0,
    costPerResult: row.conversions > 0 ? row.spend / row.conversions : 0,
  };
}

function dateRange(start: string | null, end: string | null) {
  if (!start || !end || !/^\d{4}-\d{2}-\d{2}$/.test(start) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(end) || start > end) {
    throw new Error("Invalid date range");
  }
  return {
    gte: new Date(`${start}T00:00:00.000Z`),
    lte: new Date(`${end}T23:59:59.999Z`),
  };
}

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
    const params = new URL(request.url).searchParams;
    const clientId = params.get("clientId") || "";
    if (!clientId) return Response.json({ error: "clientId is required" }, { status: 400 });
    if (!(await canAccessClient(clientId))) return Response.json({ error: "Forbidden" }, { status: 403 });

    const account = await prisma.tikTokAdsAccount.findFirst({
      where: { clientId, status: "active" },
      orderBy: { updatedAt: "desc" },
    });
    if (!account) {
      return Response.json({
        connected: false, account: null, campaigns: [],
        summary: derived(empty()), currency: "USD", lastSyncedAt: null,
      });
    }

    const rows = await prisma.tikTokCampaignMetric.findMany({
      where: {
        tiktokAdsAccountId: account.id,
        date: dateRange(params.get("start"), params.get("end")),
      },
      orderBy: { date: "asc" },
    });
    const summary = empty();
    const map = new Map<string, any>();
    for (const row of rows) {
      const campaign = map.get(row.campaignId) || {
        campaignId: row.campaignId,
        campaignName: row.campaignName,
        status: row.status,
        objective: row.objective,
        budget: row.budget,
        budgetMode: row.budgetMode,
        ...empty(),
      };
      campaign.campaignName = row.campaignName;
      campaign.status = row.status;
      campaign.objective = row.objective;
      campaign.budget = row.budget;
      campaign.budgetMode = row.budgetMode;
      add(campaign, row);
      add(summary, row);
      map.set(row.campaignId, campaign);
    }

    return Response.json({
      connected: true,
      account: {
        advertiserId: account.advertiserId,
        advertiserName: account.advertiserName,
      },
      campaigns: Array.from(map.values()).map(derived).sort((a, b) => b.spend - a.spend),
      summary: derived(summary),
      currency: account.currencyCode || "USD",
      lastSyncedAt: account.lastSyncedAt,
    });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Failed to load TikTok campaigns" },
      { status: 400 },
    );
  }
}
