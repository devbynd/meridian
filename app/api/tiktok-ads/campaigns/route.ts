import { prisma } from "@/lib/prisma";
import { canAccessClient, getCurrentUser } from "@/lib/auth/permissions";
import { refreshTikTokCurrency } from "@/lib/tiktok-ads-currency";



function dateRange(start: string | null, end: string | null) {
  if (!start || !end || !/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(end) || start > end) throw new Error("Invalid date range");
  return { gte: new Date(`${start}T00:00:00.000Z`), lte: new Date(`${end}T23:59:59.999Z`) };
}

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser(); if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
    const params = new URL(request.url).searchParams; const clientId = params.get("clientId") || "";
    if (!clientId) return Response.json({ error: "clientId is required" }, { status: 400 });
    if (!(await canAccessClient(clientId))) return Response.json({ error: "Forbidden" }, { status: 403 });
    const account = await prisma.tikTokAdsAccount.findFirst({ where: { clientId, status: "active" }, orderBy: { updatedAt: "desc" } });
    if (!account) return Response.json({ connected: false, campaigns: [] });
    const currency = account.currencyCode || await refreshTikTokCurrency(account);
    const [rows, available] = await Promise.all([
      prisma.tikTokCampaignMetric.findMany({ where: { tiktokAdsAccountId: account.id, ...(params.get("allTime") === "1" ? {} : { date: dateRange(params.get("start"), params.get("end")) }) }, orderBy: { date: "desc" } }),
      prisma.tikTokCampaignMetric.aggregate({
        where: { tiktokAdsAccountId: account.id },
        _min: { date: true },
        _max: { date: true },
      }),
    ]);
    const campaigns = new Map<string, { campaignId: string; campaignName: string; status: string | null; objective: string | null; budget: number | null; budgetMode: string | null }>();
    for (const row of rows) if (!campaigns.has(row.campaignId)) campaigns.set(row.campaignId, { campaignId: row.campaignId, campaignName: row.campaignName, status: row.status, objective: row.objective, budget: row.budget == null ? null : Number(row.budget), budgetMode: row.budgetMode });
    const summary = rows.reduce((totals, row) => ({
      spend: totals.spend + Number(row.spend || 0),
      impressions: totals.impressions + Number(row.impressions || 0),
      clicks: totals.clicks + Number(row.destinationClicks || 0),
      conversions: totals.conversions + Number(row.conversions || 0),
    }), { spend: 0, impressions: 0, clicks: 0, conversions: 0 });
    return Response.json({
      connected: true,
      connectionMode: account.connectionMode,
      campaigns: Array.from(campaigns.values()),
      summary,
      currency,
      lastSyncedAt: account.lastSyncedAt,
      availableStart: available._min.date?.toISOString().slice(0, 10) || null,
      availableEnd: available._max.date?.toISOString().slice(0, 10) || null,
    });
  } catch (error) { return Response.json({ error: error instanceof Error ? error.message : "Failed to load TikTok campaigns" }, { status: 400 }); }
}
