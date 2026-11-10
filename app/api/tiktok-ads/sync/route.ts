import { prisma } from "@/lib/prisma";
import { canAccessClient, getCurrentUser } from "@/lib/auth/permissions";
import { decryptTikTokToken, tikTokRequest } from "@/lib/tiktok-ads";

type Page<T> = { list?: T[]; page_info?: { total_page?: number } };
type ReportRow = { dimensions?: Record<string, string>; metrics?: Record<string, string | number> };
type Campaign = { campaign_id: string; campaign_name?: string; operation_status?: string; objective_type?: string; budget?: string | number; budget_mode?: string };
type AdGroup = { adgroup_id: string; adgroup_name?: string; campaign_id: string; operation_status?: string };
type Ad = { ad_id: string; ad_name?: string; adgroup_id: string; campaign_id: string; operation_status?: string; ad_format?: string };

const metrics = ["spend", "impressions", "reach", "clicks", "conversion", "video_watched_2s", "video_watched_6s", "video_views_p25", "video_views_p50", "video_views_p75", "video_views_p100", "average_video_play_per_user", "average_video_play"];

function number(value: unknown) {
  const parsed = Number(value || 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function metricValues(row: ReportRow) {
  const m = row.metrics || {};
  return {
    spend: number(m.spend), impressions: number(m.impressions), reach: number(m.reach),
    destinationClicks: number(m.clicks), conversions: number(m.conversion),
    videoViews2s: number(m.video_watched_2s), videoViews6s: number(m.video_watched_6s),
    videoViews25: number(m.video_views_p25), videoViews50: number(m.video_views_p50),
    videoViews75: number(m.video_views_p75), videoViews100: number(m.video_views_p100),
    averagePlayTimePerUser: number(m.average_video_play_per_user),
    averagePlayTimePerVideoView: number(m.average_video_play),
  };
}

async function allPages<T>(path: string, token: string, params: Record<string, string>) {
  const rows: T[] = [];
  let page = 1;
  let total = 1;
  do {
    const result = await tikTokRequest<Page<T>>(path, token, { ...params, page: String(page), page_size: "1000" });
    if (!Array.isArray(result.list)) throw new Error("TikTok returned an incomplete response. No data was changed.");
    rows.push(...result.list);
    total = Number(result.page_info?.total_page || 1);
    page++;
  } while (page <= total);
  return rows;
}

function rowDate(row: ReportRow) {
  const value = row.dimensions?.stat_time_day?.slice(0, 10);
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error("TikTok returned a report row without a valid date.");
  return new Date(`${value}T00:00:00.000Z`);
}

export async function POST(request: Request) {
  let logId: string | undefined;
  try {
    const user = await getCurrentUser();
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
    const body = await request.json().catch(() => ({}));
    const clientId = typeof body.clientId === "string" ? body.clientId.trim() : "";
    const { start, end } = body;
    if (!clientId || typeof start !== "string" || typeof end !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(end) || start > end || Number.isNaN(Date.parse(start)) || Number.isNaN(Date.parse(end))) {
      return Response.json({ error: "A valid client and date range are required." }, { status: 400 });
    }
    if (!(await canAccessClient(clientId))) return Response.json({ error: "Forbidden" }, { status: 403 });
    const account = await prisma.tikTokAdsAccount.findFirst({ where: { clientId, status: "active" }, orderBy: { updatedAt: "desc" } });
    if (!account?.encryptedToken || account.connectionMode !== "api") return Response.json({ error: "Connect a TikTok Ads account first." }, { status: 400 });
    const log = await prisma.tikTokAdsSyncLog.create({ data: { tiktokAdsAccountId: account.id, status: "running", message: `Syncing ${start} to ${end}`, startedAt: new Date() } });
    logId = log.id;
    const token = decryptTikTokToken(account.encryptedToken);
    const advertiser_id = account.advertiserId;
    const metadata = <T,>(path: string, fields: string[]) => allPages<T>(path, token, { advertiser_id, fields: JSON.stringify(fields) });
    const report = (level: string, id: string) => allPages<ReportRow>("/report/integrated/get/", token, {
      advertiser_id, report_type: "BASIC", data_level: level,
      dimensions: JSON.stringify([id, "stat_time_day"]), metrics: JSON.stringify(metrics),
      start_date: start, end_date: end,
    });
    const campaignList = await metadata<Campaign>("/campaign/get/", ["campaign_id", "campaign_name", "operation_status", "objective_type", "budget", "budget_mode"]);
    const groupList = await metadata<AdGroup>("/adgroup/get/", ["adgroup_id", "adgroup_name", "campaign_id", "operation_status"]);
    const adList = await metadata<Ad>("/ad/get/", ["ad_id", "ad_name", "adgroup_id", "campaign_id", "operation_status", "ad_format"]);
    const campaignRows = await report("AUCTION_CAMPAIGN", "campaign_id");
    const groupRows = await report("AUCTION_ADGROUP", "adgroup_id");
    const adRows = await report("AUCTION_AD", "ad_id");
    const campaigns = new Map(campaignList.map((item) => [String(item.campaign_id), item]));
    const groups = new Map(groupList.map((item) => [String(item.adgroup_id), item]));
    const ads = new Map(adList.map((item) => [String(item.ad_id), item]));
    const operations = [
      ...campaignRows.map((row) => {
        const campaignId = String(row.dimensions?.campaign_id || "");
        const date = rowDate(row);
        const campaign = campaigns.get(campaignId);
        if (!campaignId || !campaign) throw new Error(`TikTok did not return details for campaign ${campaignId}. No data was changed.`);
        const data = { campaignName: campaign.campaign_name || `Campaign ${campaignId}`, status: campaign.operation_status || null, objective: campaign.objective_type || null, budget: campaign.budget == null ? null : number(campaign.budget), budgetMode: campaign.budget_mode || null, ...metricValues(row) };
        return prisma.tikTokCampaignMetric.upsert({ where: { tiktokAdsAccountId_date_campaignId: { tiktokAdsAccountId: account.id, date, campaignId } }, create: { tiktokAdsAccountId: account.id, date, campaignId, ...data }, update: data });
      }),
      ...groupRows.map((row) => {
        const adGroupId = String(row.dimensions?.adgroup_id || "");
        const date = rowDate(row);
        const group = groups.get(adGroupId);
        if (!group?.campaign_id) throw new Error(`TikTok did not return details for ad group ${adGroupId}. No data was changed.`);
        const data = { campaignId: String(group.campaign_id), adGroupName: group.adgroup_name || `Ad group ${adGroupId}`, status: group.operation_status || null, ...metricValues(row) };
        return prisma.tikTokAdGroupMetric.upsert({ where: { tiktokAdsAccountId_date_adGroupId: { tiktokAdsAccountId: account.id, date, adGroupId } }, create: { tiktokAdsAccountId: account.id, date, adGroupId, ...data }, update: data });
      }),
      ...adRows.map((row) => {
        const adId = String(row.dimensions?.ad_id || "");
        const date = rowDate(row);
        const ad = ads.get(adId);
        if (!ad?.campaign_id || !ad.adgroup_id) throw new Error(`TikTok did not return details for ad ${adId}. No data was changed.`);
        const group = groups.get(String(ad.adgroup_id));
        const data = { campaignId: String(ad.campaign_id), adGroupId: String(ad.adgroup_id), adGroupName: group?.adgroup_name || `Ad group ${ad.adgroup_id}`, adName: ad.ad_name || `Ad ${adId}`, status: ad.operation_status || null, adFormat: ad.ad_format || null, ...metricValues(row) };
        return prisma.tikTokAdMetric.upsert({ where: { tiktokAdsAccountId_date_adId: { tiktokAdsAccountId: account.id, date, adId } }, create: { tiktokAdsAccountId: account.id, date, adId, ...data }, update: data });
      }),
    ];
    const finishedAt = new Date();
    const message = `TikTok Ads sync completed: ${campaignRows.length} campaign, ${groupRows.length} ad group, and ${adRows.length} ad rows.`;
    await prisma.$transaction([...operations,
      prisma.tikTokAdsAccount.update({ where: { id: account.id }, data: { lastSyncedAt: finishedAt } }),
      prisma.tikTokAdsSyncLog.update({ where: { id: log.id }, data: { status: "success", message, finishedAt } }),
    ]);
    return Response.json({ success: true, message, lastSyncedAt: finishedAt });
  } catch (error) {
    const message = error instanceof Error ? error.message : "TikTok Ads sync failed";
    if (logId) await prisma.tikTokAdsSyncLog.update({ where: { id: logId }, data: { status: "failed", message, finishedAt: new Date() } }).catch(() => undefined);
    return Response.json({ error: message }, { status: 500 });
  }
}
