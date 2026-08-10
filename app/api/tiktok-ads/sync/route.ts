import { PrismaClient } from "@prisma/client";
import { canAccessClient, getCurrentUser } from "@/lib/auth/permissions";
import { decryptTikTokToken, tikTokRequest } from "@/lib/tiktok-ads";

const prisma = new PrismaClient();

type ReportRow = {
  dimensions?: { stat_time_day?: string; campaign_id?: string };
  metrics?: Record<string, string | number | undefined>;
};

type ReportData = {
  list?: ReportRow[];
  page_info?: { total_page?: number };
};

type Campaign = {
  campaign_id: string;
  campaign_name?: string;
  operation_status?: string;
  objective_type?: string;
  budget?: number | string;
  budget_mode?: string;
};

function validDate(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function number(value: unknown) {
  const parsed = Number(value || 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

export async function POST(request: Request) {
  let logId: string | null = null;
  try {
    const user = await getCurrentUser();
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
    const body = await request.json().catch(() => ({}));
    const clientId = typeof body.clientId === "string" ? body.clientId.trim() : "";
    const { start, end } = body;
    if (!clientId) return Response.json({ error: "clientId is required" }, { status: 400 });
    if (!validDate(start) || !validDate(end) || start > end) {
      return Response.json({ error: "Invalid date range" }, { status: 400 });
    }
    if (!(await canAccessClient(clientId))) {
      return Response.json({ error: "Forbidden" }, { status: 403 });
    }

    const account = await prisma.tikTokAdsAccount.findFirst({
      where: { clientId, status: "active" },
      orderBy: { updatedAt: "desc" },
    });
    if (!account) {
      return Response.json({ error: "No TikTok Ads account connected for this client" }, { status: 404 });
    }

    const log = await prisma.tikTokAdsSyncLog.create({
      data: {
        tiktokAdsAccountId: account.id,
        status: "running",
        message: `TikTok Ads sync started for ${start} to ${end}`,
        startedAt: new Date(),
      },
    });
    logId = log.id;
    if (!account.encryptedToken || account.connectionMode === "import") {
      return Response.json(
        { error: "This TikTok account currently uses report imports. Connect the approved TikTok API before using Sync Now." },
        { status: 400 },
      );
    }
    const token = decryptTikTokToken(account.encryptedToken);

    const campaignData = await tikTokRequest<{ list?: Campaign[] }>(
      "/campaign/get/",
      token,
      {
        advertiser_id: account.advertiserId,
        page_size: "1000",
        fields: JSON.stringify([
          "campaign_id", "campaign_name", "operation_status",
          "objective_type", "budget", "budget_mode",
        ]),
      },
    );
    const campaigns = new Map(
      (campaignData.list || []).map((item) => [String(item.campaign_id), item]),
    );

    const rows: ReportRow[] = [];
    let page = 1;
    let totalPages = 1;
    do {
      const report = await tikTokRequest<ReportData>(
        "/report/integrated/get/",
        token,
        {
          advertiser_id: account.advertiserId,
          report_type: "BASIC",
          data_level: "AUCTION_CAMPAIGN",
          dimensions: JSON.stringify(["campaign_id", "stat_time_day"]),
          metrics: JSON.stringify([
            "spend", "impressions", "reach", "clicks", "clicks_all",
            "conversion", "video_watched_2s", "video_watched_6s",
            "video_views_p25", "video_views_p50", "video_views_p75",
            "video_views_p100", "average_video_play_per_user",
            "average_video_play",
          ]),
          start_date: start,
          end_date: end,
          page: String(page),
          page_size: "1000",
        },
      );
      rows.push(...(report.list || []));
      totalPages = Number(report.page_info?.total_page || 1);
      page += 1;
    } while (page <= totalPages);

    const records = rows.flatMap((row) => {
      const campaignId = row.dimensions?.campaign_id;
      const day = row.dimensions?.stat_time_day?.slice(0, 10);
      if (!campaignId || !day) return [];
      const campaign = campaigns.get(String(campaignId));
      const metrics = row.metrics || {};
      return [{
        tiktokAdsAccountId: account.id,
        date: new Date(`${day}T00:00:00.000Z`),
        campaignId: String(campaignId),
        campaignName: campaign?.campaign_name || `Campaign ${campaignId}`,
        status: campaign?.operation_status || null,
        objective: campaign?.objective_type || null,
        budget: campaign?.budget == null ? null : number(campaign.budget),
        budgetMode: campaign?.budget_mode || null,
        spend: number(metrics.spend),
        impressions: number(metrics.impressions),
        reach: number(metrics.reach),
        destinationClicks: number(metrics.clicks),
        clicksAll: number(metrics.clicks_all),
        conversions: number(metrics.conversion),
        videoViews2s: number(metrics.video_watched_2s),
        videoViews6s: number(metrics.video_watched_6s),
        videoViews25: number(metrics.video_views_p25),
        videoViews50: number(metrics.video_views_p50),
        videoViews75: number(metrics.video_views_p75),
        videoViews100: number(metrics.video_views_p100),
        averagePlayTimePerUser: number(metrics.average_video_play_per_user),
        averagePlayTimePerVideoView: number(metrics.average_video_play),
      }];
    });
    const finishedAt = new Date();

    await prisma.$transaction(async (tx) => {
      await tx.tikTokCampaignMetric.deleteMany({
        where: {
          tiktokAdsAccountId: account.id,
          date: {
            gte: new Date(`${start}T00:00:00.000Z`),
            lte: new Date(`${end}T23:59:59.999Z`),
          },
        },
      });
      if (records.length) await tx.tikTokCampaignMetric.createMany({ data: records });
      await tx.tikTokAdsAccount.update({
        where: { id: account.id },
        data: { lastSyncedAt: finishedAt },
      });
      await tx.tikTokAdsSyncLog.update({
        where: { id: log.id },
        data: {
          status: "success",
          message: `TikTok Ads sync completed. Saved ${records.length} campaign rows.`,
          finishedAt,
        },
      });
    });

    return Response.json({
      success: true,
      saved: records.length,
      lastSyncedAt: finishedAt,
      message: `TikTok Ads sync completed. Saved ${records.length} campaign rows.`,
    });
  } catch (error) {
    if (logId) {
      await prisma.tikTokAdsSyncLog.update({
        where: { id: logId },
        data: {
          status: "failed",
          message: error instanceof Error ? error.message : "TikTok Ads sync failed",
          finishedAt: new Date(),
        },
      }).catch(() => undefined);
    }
    return Response.json(
      { error: error instanceof Error ? error.message : "TikTok Ads sync failed" },
      { status: 500 },
    );
  }
}
