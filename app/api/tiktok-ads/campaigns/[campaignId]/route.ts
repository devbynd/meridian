import { prisma } from "@/lib/prisma";
import { canAccessClient, getCurrentUser } from "@/lib/auth/permissions";
import { refreshTikTokCurrency } from "@/lib/tiktok-ads-currency";



type Additive = {
  spend: number; impressions: number; reach: number; destinationClicks: number;
  clicksAll: number; conversions: number; videoViews2s: number; videoViews6s: number;
  videoViews25: number; videoViews50: number; videoViews75: number; videoViews100: number;
};
type BreakdownMetricRow = Partial<Additive> & {
  averagePlayTimePerUser?: number | null;
  averagePlayTimePerVideoView?: number | null;
};
const empty = (): Additive => ({ spend: 0, impressions: 0, reach: 0, destinationClicks: 0, clicksAll: 0, conversions: 0, videoViews2s: 0, videoViews6s: 0, videoViews25: 0, videoViews50: 0, videoViews75: 0, videoViews100: 0 });
function add(target: Additive, source: Partial<Additive>) { (Object.keys(target) as (keyof Additive)[]).forEach((key) => { target[key] += Number(source[key] || 0); }); }
function derived<T extends Additive>(row: T, averagePlayTimePerUser = 0, averagePlayTimePerVideoView = 0) {
  return { ...row, cpm: row.impressions ? row.spend / row.impressions * 1000 : 0, costPer1000Reached: row.reach ? row.spend / row.reach * 1000 : 0, frequency: row.reach ? row.impressions / row.reach : 0, destinationCpc: row.destinationClicks ? row.spend / row.destinationClicks : 0, destinationCtr: row.impressions ? row.destinationClicks / row.impressions * 100 : 0, averagePlayTimePerUser, averagePlayTimePerVideoView };
}
function validDateRange(start: string, end: string) { return /^\d{4}-\d{2}-\d{2}$/.test(start) && /^\d{4}-\d{2}-\d{2}$/.test(end) && start <= end; }

function summarizeBreakdowns<T extends BreakdownMetricRow>(
  rows: T[],
  identity: (row: T) => { id: string; name: string; secondary: string; status: string | null },
) {
  const grouped = new Map<string, { meta: ReturnType<typeof identity>; values: Additive; userWeight: number; viewWeight: number }>();
  for (const row of rows) {
    const meta = identity(row);
    const current = grouped.get(meta.id) || { meta, values: empty(), userWeight: 0, viewWeight: 0 };
    const values: Additive = {
      spend: Number(row.spend || 0), impressions: Number(row.impressions || 0), reach: Number(row.reach || 0),
      destinationClicks: Number(row.destinationClicks || 0), clicksAll: Number(row.clicksAll || 0), conversions: Number(row.conversions || 0),
      videoViews2s: Number(row.videoViews2s || 0), videoViews6s: Number(row.videoViews6s || 0), videoViews25: Number(row.videoViews25 || 0),
      videoViews50: Number(row.videoViews50 || 0), videoViews75: Number(row.videoViews75 || 0), videoViews100: Number(row.videoViews100 || 0),
    };
    add(current.values, values);
    current.userWeight += Number(row.averagePlayTimePerUser || 0) * values.reach;
    current.viewWeight += Number(row.averagePlayTimePerVideoView || 0) * values.videoViews2s;
    current.meta = meta;
    grouped.set(meta.id, current);
  }
  return Array.from(grouped.values()).map(({ meta, values, userWeight, viewWeight }) => ({
    ...meta,
    ...derived(values, userWeight / Math.max(values.reach, 1), viewWeight / Math.max(values.videoViews2s, 1)),
  }));
}

export async function GET(request: Request, context: { params: Promise<{ campaignId: string }> }) {
  try {
    const user = await getCurrentUser(); if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
    const { campaignId } = await context.params; const params = new URL(request.url).searchParams;
    const clientId = params.get("clientId") || ""; const start = params.get("start") || ""; const end = params.get("end") || "";
    if (!clientId || !campaignId || !validDateRange(start, end)) return Response.json({ error: "Valid clientId, campaignId, start, and end are required." }, { status: 400 });
    if (!(await canAccessClient(clientId))) return Response.json({ error: "Forbidden" }, { status: 403 });
    const account = await prisma.tikTokAdsAccount.findFirst({ where: { clientId, status: "active" }, orderBy: { updatedAt: "desc" } });
    if (!account) return Response.json({ error: "Connect TikTok Ads from Connections." }, { status: 400 });
    const currency = account.currencyCode || await refreshTikTokCurrency(account);
    const range = { gte: new Date(`${start}T00:00:00.000Z`), lte: new Date(`${end}T23:59:59.999Z`) };
    const [rows, adGroupMetricRows, adMetricRows] = await Promise.all([
      prisma.tikTokCampaignMetric.findMany({ where: { tiktokAdsAccountId: account.id, campaignId, date: range }, orderBy: { date: "asc" } }),
      prisma.tikTokAdGroupMetric.findMany({ where: { tiktokAdsAccountId: account.id, campaignId, date: range }, orderBy: { date: "asc" } }),
      prisma.tikTokAdMetric.findMany({ where: { tiktokAdsAccountId: account.id, campaignId, date: range }, orderBy: { date: "asc" } }),
    ]);
    if (!rows.length) return Response.json({ error: "Campaign not found for this date range." }, { status: 404 });
    const summary = empty(); let playTimeUserWeighted = 0; let playTimeViewWeighted = 0;
    const daily = rows.map((row) => {
      const values: Additive = { spend: Number(row.spend || 0), impressions: Number(row.impressions || 0), reach: Number(row.reach || 0), destinationClicks: Number(row.destinationClicks || 0), clicksAll: Number(row.clicksAll || 0), conversions: Number(row.conversions || 0), videoViews2s: Number(row.videoViews2s || 0), videoViews6s: Number(row.videoViews6s || 0), videoViews25: Number(row.videoViews25 || 0), videoViews50: Number(row.videoViews50 || 0), videoViews75: Number(row.videoViews75 || 0), videoViews100: Number(row.videoViews100 || 0) };
      add(summary, values); playTimeUserWeighted += Number(row.averagePlayTimePerUser || 0) * values.reach; playTimeViewWeighted += Number(row.averagePlayTimePerVideoView || 0) * values.videoViews2s;
      return { date: row.date.toISOString().slice(0, 10), ...derived(values, Number(row.averagePlayTimePerUser || 0), Number(row.averagePlayTimePerVideoView || 0)) };
    });
    const latest = rows[rows.length - 1];
    const adGroups = summarizeBreakdowns(adGroupMetricRows, (row) => ({ id: row.adGroupId, name: row.adGroupName, secondary: row.adGroupId, status: row.status }));
    const ads = summarizeBreakdowns(adMetricRows, (row) => ({ id: row.adId, name: row.adName, secondary: `${row.adGroupName}${row.adFormat ? ` · ${row.adFormat}` : ""}`, status: row.status }));
    return Response.json({ campaign: { campaignId, campaignName: latest.campaignName, status: latest.status, objective: latest.objective, budget: latest.budget == null ? null : Number(latest.budget), budgetMode: latest.budgetMode }, summary: derived(summary, playTimeUserWeighted / Math.max(summary.reach, 1), playTimeViewWeighted / Math.max(summary.videoViews2s, 1)), daily, adGroups, ads, currency, lastSyncedAt: account.lastSyncedAt });
  } catch (error) { return Response.json({ error: error instanceof Error ? error.message : "Unable to load TikTok campaign details." }, { status: 500 }); }
}
