import { PrismaClient } from "@prisma/client";
import { canAccessClient, getCurrentUser } from "@/lib/auth/permissions";
import {
  GOOGLE_ADS_API_VERSION,
  getGoogleAdsAccessToken,
  googleAdsErrorMessage,
  normalizeGoogleAdsCustomerId,
} from "@/lib/google-ads-oauth";

const prisma = new PrismaClient();

type Values = {
  spend: number;
  impressions: number;
  clicks: number;
  conversions: number;
  conversionValue: number;
};

const empty = (): Values => ({
  spend: 0,
  impressions: 0,
  clicks: 0,
  conversions: 0,
  conversionValue: 0,
});

const micros = (value: unknown) => Number(value || 0) / 1_000_000;
const derived = <T extends Values>(row: T) => ({
  ...row,
  ctr: row.impressions ? (row.clicks / row.impressions) * 100 : 0,
  cpc: row.clicks ? row.spend / row.clicks : 0,
  costPerConversion: row.conversions ? row.spend / row.conversions : 0,
});

function add(target: Values, row: any) {
  target.spend += micros(row.metrics?.costMicros);
  target.impressions += Number(row.metrics?.impressions || 0);
  target.clicks += Number(row.metrics?.clicks || 0);
  target.conversions += Number(row.metrics?.conversions || 0);
  target.conversionValue += Number(row.metrics?.conversionsValue || 0);
}

async function search(
  customerId: string,
  managerCustomerId: string,
  accessToken: string,
  query: string,
) {
  const developerToken = process.env.GOOGLE_ADS_DEVELOPER_TOKEN;
  if (!developerToken) throw new Error("Google Ads developer token is missing.");

  const headers: Record<string, string> = {
    Authorization: `Bearer ${accessToken}`,
    "Content-Type": "application/json",
    "developer-token": developerToken,
  };
  if (managerCustomerId) headers["login-customer-id"] = managerCustomerId;

  const response = await fetch(
    `https://googleads.googleapis.com/${GOOGLE_ADS_API_VERSION}/customers/${customerId}/googleAds:searchStream`,
    {
      method: "POST",
      headers,
      body: JSON.stringify({ query }),
      cache: "no-store",
    },
  );
  const data = await response.json();
  if (!response.ok) {
    throw new Error(
      googleAdsErrorMessage(data, "Google Ads rejected the ad group request."),
    );
  }
  return (Array.isArray(data) ? data : []).flatMap(
    (chunk: any) => chunk.results || [],
  );
}

export async function GET(
  request: Request,
  context: {
    params: Promise<{ campaignId: string; adGroupId: string }>;
  },
) {
  try {
    const user = await getCurrentUser();
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

    const { campaignId, adGroupId } = await context.params;
    const { searchParams } = new URL(request.url);
    const clientId = searchParams.get("clientId") || "";
    const start = searchParams.get("start") || "";
    const end = searchParams.get("end") || "";
    const safeCampaignId = campaignId.replace(/\D/g, "");
    const safeAdGroupId = adGroupId.replace(/\D/g, "");

    if (
      !clientId ||
      !safeCampaignId ||
      !safeAdGroupId ||
      !/^\d{4}-\d{2}-\d{2}$/.test(start) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(end) ||
      start > end
    ) {
      return Response.json(
        { error: "Valid clientId, campaignId, adGroupId, start, and end are required." },
        { status: 400 },
      );
    }
    if (!(await canAccessClient(clientId))) {
      return Response.json({ error: "Forbidden" }, { status: 403 });
    }

    const account = await prisma.googleAdsAccount.findFirst({
      where: { clientId, status: "active" },
      include: { googleAdsCredential: true },
      orderBy: { updatedAt: "desc" },
    });
    if (!account?.googleAdsCredential) {
      return Response.json(
        { error: "Reconnect Google Ads from Connections." },
        { status: 400 },
      );
    }

    const accessToken = await getGoogleAdsAccessToken(
      account.googleAdsCredential.encryptedRefreshToken,
    );
    const customerId = normalizeGoogleAdsCustomerId(account.customerId);
    const managerId = normalizeGoogleAdsCustomerId(account.managerCustomerId);
    const metrics = `
      metrics.cost_micros,
      metrics.impressions,
      metrics.clicks,
      metrics.conversions,
      metrics.conversions_value`;

    const [dailyRows, keywordRows, adRows] = await Promise.all([
      search(customerId, managerId, accessToken, `
        SELECT segments.date, campaign.id, campaign.name,
          ad_group.id, ad_group.name, ad_group.status, ${metrics}
        FROM ad_group
        WHERE campaign.id = ${safeCampaignId}
          AND ad_group.id = ${safeAdGroupId}
          AND segments.date BETWEEN '${start}' AND '${end}'
        ORDER BY segments.date ASC`),
      search(customerId, managerId, accessToken, `
        SELECT ad_group.id, ad_group.name,
          ad_group_criterion.criterion_id,
          ad_group_criterion.keyword.text,
          ad_group_criterion.keyword.match_type,
          ad_group_criterion.status,
          ${metrics}
        FROM keyword_view
        WHERE campaign.id = ${safeCampaignId}
          AND ad_group.id = ${safeAdGroupId}
          AND segments.date BETWEEN '${start}' AND '${end}'`),
      search(customerId, managerId, accessToken, `
        SELECT ad_group.id, ad_group.name,
          ad_group_ad.ad.id,
          ad_group_ad.ad.name,
          ad_group_ad.ad.type,
          ad_group_ad.status,
          ${metrics}
        FROM ad_group_ad
        WHERE campaign.id = ${safeCampaignId}
          AND ad_group.id = ${safeAdGroupId}
          AND segments.date BETWEEN '${start}' AND '${end}'`),
    ]);

    const summary = empty();
    const daily = dailyRows.map((row: any) => {
      const values = empty();
      add(values, row);
      add(summary, row);
      return derived({ date: row.segments?.date || "", ...values });
    });

    const keywordMap = new Map<string, any>();
    for (const row of keywordRows) {
      const criterion = row.adGroupCriterion;
      const id = String(criterion?.criterionId || "");
      if (!id) continue;
      const item = keywordMap.get(id) || {
        keywordId: id,
        keywordText: criterion?.keyword?.text || "Unnamed keyword",
        matchType: criterion?.keyword?.matchType || null,
        status: criterion?.status || null,
        ...empty(),
      };
      add(item, row);
      keywordMap.set(id, item);
    }

    const adMap = new Map<string, any>();
    for (const row of adRows) {
      const ad = row.adGroupAd?.ad;
      const id = String(ad?.id || "");
      if (!id) continue;
      const item = adMap.get(id) || {
        adId: id,
        adName: ad?.name || `Ad ${id}`,
        adType: ad?.type || null,
        status: row.adGroupAd?.status || null,
        ...empty(),
      };
      add(item, row);
      adMap.set(id, item);
    }

    const first = dailyRows[0];
    return Response.json({
      campaign: {
        campaignId: safeCampaignId,
        campaignName: first?.campaign?.name || `Campaign ${safeCampaignId}`,
      },
      adGroup: {
        adGroupId: safeAdGroupId,
        adGroupName: first?.adGroup?.name || `Ad Group ${safeAdGroupId}`,
        status: first?.adGroup?.status || null,
      },
      summary: derived(summary),
      metrics: daily,
      keywordBreakdown: Array.from(keywordMap.values()).map(derived),
      adBreakdown: Array.from(adMap.values()).map(derived),
      currency: account.currencyCode || "USD",
      lastSyncedAt: account.lastSyncedAt,
    });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to load ad group breakdown.",
      },
      { status: 500 },
    );
  }
}
