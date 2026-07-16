import { PrismaClient } from "@prisma/client";
import { canAccessClient, getCurrentUser } from "@/lib/auth/permissions";
import { refreshLongLivedToken } from "@/lib/meta/refresh-token";

const prisma = new PrismaClient();
const BASE_URL = "https://graph.facebook.com/v25.0";

type MetaInsightResult = {
  dimension_values?: string[];
  value?: number | string | { value?: number | string | null } | null;
};

type MetaInsightBreakdown = {
  dimension_keys?: string[];
  results?: MetaInsightResult[];
};

type MetaInsightMetric = {
  name?: string;
  total_value?: {
    breakdowns?: MetaInsightBreakdown[];
    value?: number | string | null;
  };
  values?: Array<{
    value?: unknown;
  }>;
};

type MetaInsightsResponse = {
  data?: MetaInsightMetric[];
  error?: {
    message?: string;
    error_user_msg?: string;
  };
};

type AdsActionValue = {
  action_type?: string;
  value?: number | string;
};

const RESULT_ACTION_PRIORITY = [
  "messaging_conversation_started_7d",
  "messaging_first_reply",
  "lead",
  "lead_grouped",
  "purchase",
  "omni_purchase",
  "landing_page_view",
  "link_click",
  "mobile_app_install",
  "app_install",
  "post_engagement",
  "video_view",
];

function matchesAdsActionType(actionType: string, candidate: string) {
  const normalizedActionType = actionType.toLowerCase();
  const normalizedCandidate = candidate.toLowerCase();

  return (
    normalizedActionType === normalizedCandidate ||
    normalizedActionType.endsWith(`.${normalizedCandidate}`)
  );
}

function getAdsActionValue(
  actions: AdsActionValue[],
  candidateTypes: string[],
) {
  const normalizedCandidates = candidateTypes.map((type) => type.toLowerCase());

  return actions.reduce((total, action) => {
    const actionType = String(action.action_type || "").toLowerCase();
    const matches = normalizedCandidates.some((candidate) =>
      matchesAdsActionType(actionType, candidate),
    );

    return matches ? total + Number(action.value || 0) : total;
  }, 0);
}

function getAdsRowMetrics(row: any) {
  const actions: AdsActionValue[] = Array.isArray(row.actions)
    ? row.actions
    : [];
  const costPerActions: AdsActionValue[] = Array.isArray(
    row.cost_per_action_type,
  )
    ? row.cost_per_action_type
    : [];
  const primaryAction =
    RESULT_ACTION_PRIORITY.map((candidate) =>
      actions.find(
        (item) =>
          Number(item.value || 0) > 0 &&
          matchesAdsActionType(String(item.action_type || ""), candidate),
      ),
    ).find(Boolean) ||
    actions.find((item) => Number(item.value || 0) > 0) ||
    null;
  const resultType = primaryAction?.action_type || null;
  const results = Number(primaryAction?.value || 0);
  const matchingCost = costPerActions.find(
    (item) => item.action_type === resultType,
  );
  const reach = Number(row.reach || 0);
  const impressions = Number(row.impressions || 0);

  return {
    frequency: Number(row.frequency || (reach > 0 ? impressions / reach : 0)),
    linkClicks: Number(
      row.inline_link_clicks || getAdsActionValue(actions, ["link_click"]),
    ),
    messagingConversationsStarted: getAdsActionValue(actions, [
      "messaging_conversation_started_7d",
      "messaging_conversation_started",
    ]),
    newMessagingContacts: getAdsActionValue(actions, ["messaging_first_reply"]),
    results,
    resultType,
    costPerResult: Number(
      matchingCost?.value ||
        (results > 0 ? Number(row.spend || 0) / results : 0),
    ),
  };
}

function getMetaErrorMessage(response: MetaInsightsResponse, fallback: string) {
  return response.error?.error_user_msg || response.error?.message || fallback;
}

function isInvalidInsightsMetricError(response: MetaInsightsResponse) {
  const message = getMetaErrorMessage(response, "").toLowerCase();

  return message.includes("valid insights metric");
}

function getResultValue(result: MetaInsightResult) {
  const rawValue =
    typeof result.value === "object" && result.value !== null
      ? result.value.value
      : result.value;

  return Number(rawValue || 0);
}

function getDimensionValue(
  result: MetaInsightResult,
  breakdown: MetaInsightBreakdown,
  names: string[],
  fallbackIndex: number,
) {
  const values = result.dimension_values || [];
  const keys = (breakdown.dimension_keys || []).map((key) => key.toLowerCase());
  const index = keys.findIndex((key) => names.includes(key));

  if (index >= 0) {
    return values[index];
  }

  return values[fallbackIndex];
}

function getMappedMetricValues(metric: MetaInsightMetric) {
  const mappedValues: Record<string, number> = {};

  for (const value of metric.values || []) {
    if (
      !value.value ||
      typeof value.value !== "object" ||
      Array.isArray(value.value)
    ) {
      continue;
    }

    for (const [key, rawValue] of Object.entries(value.value)) {
      mappedValues[key] = Number(rawValue || 0);
    }
  }

  return mappedValues;
}

async function saveAgeGenderBreakdowns(
  response: MetaInsightsResponse,
  assetId: string,
  date: Date,
  warnings: string[],
  fallbackMessage: string,
  suppressInvalidMetricWarning = false,
) {
  if (response?.error) {
    if (
      suppressInvalidMetricWarning &&
      isInvalidInsightsMetricError(response)
    ) {
      return 0;
    }

    warnings.push(
      `${fallbackMessage}: ${getMetaErrorMessage(response, fallbackMessage)}`,
    );
    return 0;
  }

  let saved = 0;

  for (const metric of response.data || []) {
    for (const breakdown of metric.total_value?.breakdowns || []) {
      for (const result of breakdown.results || []) {
        const values = result.dimension_values || [];
        const fallbackOffset = values.length > 2 ? values.length - 2 : 0;
        const ageGroup = getDimensionValue(
          result,
          breakdown,
          ["age", "age_group"],
          fallbackOffset,
        );
        const gender = getDimensionValue(
          result,
          breakdown,
          ["gender"],
          fallbackOffset + 1,
        );
        const value = getResultValue(result);

        if (!ageGroup || !gender) continue;

        await prisma.audienceBreakdown.upsert({
          where: {
            assetId_date_ageGroup_gender: {
              assetId,
              date,
              ageGroup,
              gender,
            },
          },
          update: {
            value,
          },
          create: {
            assetId,
            date,
            ageGroup,
            gender,
            value,
          },
        });
        saved += 1;
      }
    }

    for (const [label, value] of Object.entries(
      getMappedMetricValues(metric),
    )) {
      const [gender, ageGroup] = label.split(".");

      if (!ageGroup || !gender) continue;

      await prisma.audienceBreakdown.upsert({
        where: {
          assetId_date_ageGroup_gender: {
            assetId,
            date,
            ageGroup,
            gender,
          },
        },
        update: {
          value,
        },
        create: {
          assetId,
          date,
          ageGroup,
          gender,
          value,
        },
      });
      saved += 1;
    }
  }

  return saved;
}

async function saveInstagramDemographicBreakdown(
  response: MetaInsightsResponse,
  assetId: string,
  date: Date,
  type: "age" | "gender",
  warnings: string[],
) {
  if (response?.error) {
    warnings.push(
      getMetaErrorMessage(
        response,
        `Instagram ${type} demographic data was not available.`,
      ),
    );

    return 0;
  }

  let saved = 0;

  for (const metric of response.data || []) {
    for (const breakdown of metric.total_value?.breakdowns || []) {
      for (const result of breakdown.results || []) {
        const label = result.dimension_values?.[0];
        const value = getResultValue(result);

        if (!label) continue;

        const ageGroup = type === "age" ? label : "ALL";
        const gender = type === "gender" ? label : "ALL";

        await prisma.audienceBreakdown.upsert({
          where: {
            assetId_date_ageGroup_gender: {
              assetId,
              date,
              ageGroup,
              gender,
            },
          },
          update: { value },
          create: {
            assetId,
            date,
            ageGroup,
            gender,
            value,
          },
        });

        saved++;
      }
    }
  }

  return saved;
}

async function saveCityBreakdowns(
  response: MetaInsightsResponse,
  assetId: string,
  date: Date,
  warnings: string[],
  fallbackMessage: string,
  suppressInvalidMetricWarning = false,
) {
  if (response?.error) {
    if (
      suppressInvalidMetricWarning &&
      isInvalidInsightsMetricError(response)
    ) {
      return 0;
    }

    warnings.push(
      `${fallbackMessage}: ${getMetaErrorMessage(response, fallbackMessage)}`,
    );
    return 0;
  }

  let saved = 0;

  for (const metric of response.data || []) {
    for (const breakdown of metric.total_value?.breakdowns || []) {
      for (const result of breakdown.results || []) {
        const values = result.dimension_values || [];
        const city = getDimensionValue(
          result,
          breakdown,
          ["city"],
          values.length > 1 ? values.length - 1 : 0,
        );
        const value = getResultValue(result);

        if (!city) continue;

        await prisma.cityBreakdown.upsert({
          where: {
            assetId_date_city: {
              assetId,
              date,
              city,
            },
          },
          update: {
            value,
          },
          create: {
            assetId,
            date,
            city,
            value,
          },
        });
        saved += 1;
      }
    }

    for (const [city, value] of Object.entries(getMappedMetricValues(metric))) {
      if (!city) continue;

      await prisma.cityBreakdown.upsert({
        where: {
          assetId_date_city: {
            assetId,
            date,
            city,
          },
        },
        update: {
          value,
        },
        create: {
          assetId,
          date,
          city,
          value,
        },
      });
      saved += 1;
    }
  }

  return saved;
}

function buildInsightsUrl(
  assetId: string,
  params: Record<string, string>,
  accessToken: string,
) {
  const searchParams = new URLSearchParams({
    ...params,
    access_token: accessToken,
  });

  return `${BASE_URL}/${assetId}/insights?${searchParams.toString()}`;
}

export async function POST(request: Request) {
  let syncLogId: string | null = null;

  try {
    const body = await request.json();
    const { clientId, platform, start, end } = body;

    const user = await getCurrentUser();

    if (!user) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!clientId) {
      return Response.json({ error: "clientId is required" }, { status: 400 });
    }

    if (!platform) {
      return Response.json({ error: "platform is required" }, { status: 400 });
    }

    const allowed = await canAccessClient(clientId);

    if (!allowed) {
      return Response.json({ error: "Forbidden" }, { status: 403 });
    }

    const asset = await prisma.clientAsset.findFirst({
      where: {
        clientId,
        platform,
      },
    });

    if (!asset) {
      return Response.json(
        { error: `No ${platform} asset connected for this client` },
        { status: 404 },
      );
    }

    let tokenRecord = await prisma.metaToken.findUnique({
      where: {
        assetId: asset.assetId,
      },
    });

    if (!tokenRecord && platform === "instagram") {
      const facebookAsset = await prisma.clientAsset.findFirst({
        where: {
          clientId,
          platform: "facebook",
        },
      });

      if (facebookAsset) {
        tokenRecord = await prisma.metaToken.findUnique({
          where: {
            assetId: facebookAsset.assetId,
          },
        });
      }
    }

    if (!tokenRecord && platform === "ads") {
      const facebookAsset = await prisma.clientAsset.findFirst({
        where: { clientId, platform: "facebook" },
      });

      if (facebookAsset) {
        tokenRecord = await prisma.metaToken.findUnique({
          where: { assetId: facebookAsset.assetId },
        });
      }
    }

    let accessToken =
      platform === "ads"
        ? tokenRecord?.userToken || tokenRecord?.pageToken
        : tokenRecord?.pageToken;
    if (!accessToken) {
      return Response.json(
        {
          error: `No stored token found for this ${platform} asset.`,
        },
        { status: 400 },
      );
    }

    const expiresAt = tokenRecord?.expiresAt;

    if (expiresAt) {
      const expiryDate = new Date(expiresAt);

      const daysUntilExpiry =
        (expiryDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24);

      // Refresh if less than 7 days left
      if (daysUntilExpiry < 7) {
        const refreshed = await refreshLongLivedToken(accessToken);

        if (refreshed?.error) {
          throw new Error(
            refreshed.error.message || "Failed to refresh Meta token",
          );
        }

        if (!refreshed?.access_token) {
          throw new Error(
            "Meta token refresh failed. Please reconnect Facebook.",
          );
        }

        accessToken = refreshed.access_token;

        const newExpiry = new Date();
        newExpiry.setSeconds(
          newExpiry.getSeconds() + Number(refreshed.expires_in || 0),
        );

        await prisma.metaToken.update({
          where: {
            id: tokenRecord.id,
          },
          data: {
            ...(platform === "ads" && tokenRecord.userToken
              ? { userToken: refreshed.access_token }
              : { pageToken: refreshed.access_token }),
            expiresAt: newExpiry,
            lastRefreshed: new Date(),
          },
        });
      }
    }

    if (!accessToken) {
      throw new Error("Meta token refresh failed. Please reconnect Facebook.");
    }

    const graphAccessToken = accessToken;

    const syncLog = await prisma.syncLog.create({
      data: {
        assetId: asset.id,
        status: "running",
        message: `Sync started for ${platform}`,
        startedAt: new Date(),
      },
    });

    syncLogId = syncLog.id;

    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    const since = yesterday.toISOString().split("T")[0];
    const until = today.toISOString().split("T")[0];

    if (platform === "facebook") {
      const pageRes = await fetch(
        `${BASE_URL}/${asset.assetId}?fields=followers_count,fan_count&access_token=${accessToken}`,
      );

      const pageJson = await pageRes.json();

      console.log("FACEBOOK PAGE RESPONSE:", pageJson);

      if (pageJson?.error) {
        throw new Error(pageJson.error.message);
      }

      const recordDate = new Date();
      recordDate.setHours(0, 0, 0, 0);
      const warnings: string[] = [];

      const records: Array<{
        assetId: string;
        metricName: string;
        date: Date;
        value: number;
      }> = [
        {
          assetId: asset.assetId,
          metricName: "followers_count",
          date: recordDate,
          value: Number(pageJson.followers_count || 0),
        },
        {
          assetId: asset.assetId,
          metricName: "fan_count",
          date: recordDate,
          value: Number(pageJson.fan_count || 0),
        },
      ];

      const fbInsightsMetrics = [
        "page_post_engagements",
        "page_daily_follows",
        "page_views_total",
      ].join(",");

      const fbInsightsRes = await fetch(
        `${BASE_URL}/${asset.assetId}/insights?metric=${fbInsightsMetrics}&period=day&since=${since}&until=${until}&access_token=${accessToken}`,
      );

      const fbInsightsJson = await fbInsightsRes.json();

      if (!fbInsightsJson?.error) {
        for (const insight of fbInsightsJson.data || []) {
          for (const value of insight.values || []) {
            const metricDate = new Date(value.end_time);
            metricDate.setHours(0, 0, 0, 0);

            records.push({
              assetId: asset.assetId,
              metricName: insight.name,
              date: metricDate,
              value: Number(value.value || 0),
            });
          }
        }
      } else {
        warnings.push(
          fbInsightsJson.error.message ||
            "Facebook daily insights were not available.",
        );
      }

      for (const record of records) {
        await prisma.dailyMetric.upsert({
          where: {
            assetId_metricName_date: {
              assetId: record.assetId,
              metricName: record.metricName,
              date: record.date,
            },
          },
          update: {
            value: record.value,
          },
          create: record,
        });
      }

      await prisma.syncLog.update({
        where: { id: syncLog.id },
        data: {
          status: "success",
          message:
            warnings.length > 0
              ? `Facebook sync completed with ${records.length} records. ${warnings.join(" ")}`
              : `Facebook sync completed with ${records.length} records`,
          finishedAt: new Date(),
        },
      });

      await prisma.clientAsset.update({
        where: { id: asset.id },
        data: {
          latestSync: new Date(),
        },
      });

      return Response.json({
        success: true,
        message:
          warnings.length > 0
            ? `Facebook sync completed. ${warnings.join(" ")}`
            : "Facebook sync completed",
        records: records.length,
        warnings,
      });
    }

    if (platform === "ads") {
      const warnings: string[] = [];
      let campaignSaved = 0;
      let adSetSaved = 0;
      let adSaved = 0;

      const adsSinceStr =
        start ||
        new Date(new Date().setDate(new Date().getDate() - 30))
          .toISOString()
          .split("T")[0];

      const adsUntilStr = end || today.toISOString().split("T")[0];

      const accountRes = await fetch(
        `${BASE_URL}/${asset.assetId}?fields=currency&access_token=${accessToken}`,
      );
      const accountJson = await accountRes.json();

      if (accountJson?.error) {
        warnings.push(
          accountJson.error.message || "Ad account currency was not available.",
        );
      } else if (accountJson?.currency) {
        await prisma.clientAsset.update({
          where: { id: asset.id },
          data: { currency: String(accountJson.currency).toUpperCase() },
        });
      }

      const adSetsRes = await fetch(
        `${BASE_URL}/${asset.assetId}/adsets?fields=id,name,campaign_id,effective_status,daily_budget,lifetime_budget&limit=500&access_token=${accessToken}`,
      );

      const adSetsJson = await adSetsRes.json();

      if (adSetsJson?.error) {
        warnings.push(
          adSetsJson.error.message || "Ad Set details were not available.",
        );
      }

      const adSetDetails = new Map<
        string,
        {
          status: string | null;
          dailyBudget: number | null;
          lifetimeBudget: number | null;
        }
      >();

      for (const adSet of adSetsJson.data || []) {
        adSetDetails.set(adSet.id, {
          status: adSet.effective_status || null,
          dailyBudget:
            adSet.daily_budget !== undefined
              ? Number(adSet.daily_budget) / 100
              : null,
          lifetimeBudget:
            adSet.lifetime_budget !== undefined
              ? Number(adSet.lifetime_budget) / 100
              : null,
        });
      }

      const adsRes = await fetch(
        `${BASE_URL}/${asset.assetId}/ads?fields=id,name,adset_id,campaign_id,effective_status&limit=500&access_token=${accessToken}`,
      );

      const adsJson = await adsRes.json();

      if (adsJson?.error) {
        warnings.push(
          adsJson.error.message || "Ad details were not available.",
        );
      }

      const adDetails = new Map<string, { status: string | null }>();

      for (const ad of adsJson.data || []) {
        adDetails.set(ad.id, {
          status: ad.effective_status || null,
        });
      }

      const adInsightsRes = await fetch(
        `${BASE_URL}/${asset.assetId}/insights?fields=spend,impressions,reach,frequency,clicks,inline_link_clicks,ctr,cpc,cpm,date_start,date_stop&time_increment=1&time_range=${encodeURIComponent(
          JSON.stringify({
            since: adsSinceStr,
            until: adsUntilStr,
          }),
        )}&access_token=${accessToken}`,
      );

      const adInsightsJson = await adInsightsRes.json();

      if (adInsightsJson?.error) {
        throw new Error(adInsightsJson.error.message);
      }

      const records: Array<{
        assetId: string;
        metricName: string;
        date: Date;
        value: number;
      }> = [];

      const recordDate = new Date();
      recordDate.setHours(0, 0, 0, 0);

      const metricFields = [
        "spend",
        "impressions",
        "reach",
        "clicks",
        "ctr",
        "cpc",
        "cpm",
        "frequency",
        "inline_link_clicks",
      ];

      for (const row of adInsightsJson.data || []) {
        const metricDate = row.date_start
          ? new Date(`${row.date_start}T00:00:00Z`)
          : recordDate;

        metricDate.setHours(0, 0, 0, 0);

        for (const field of metricFields) {
          if (row[field] !== undefined) {
            records.push({
              assetId: asset.assetId,
              metricName: field,
              date: metricDate,
              value: Number(row[field] || 0),
            });
          }
        }
      }

      for (const record of records) {
        await prisma.dailyMetric.upsert({
          where: {
            assetId_metricName_date: {
              assetId: record.assetId,
              metricName: record.metricName,
              date: record.date,
            },
          },
          update: { value: record.value },
          create: record,
        });
      }

      const campaignsRes = await fetch(
        `${BASE_URL}/${asset.assetId}/campaigns?fields=id,name,effective_status,objective,daily_budget,lifetime_budget&limit=500&access_token=${accessToken}`,
      );

      const campaignsJson = await campaignsRes.json();

      if (campaignsJson?.error) {
        warnings.push(
          campaignsJson.error.message || "Campaign details were not available.",
        );
      }

      const campaignDetails = new Map<
        string,
        {
          status: string | null;
          objective: string | null;
          dailyBudget: number | null;
          lifetimeBudget: number | null;
        }
      >();

      for (const campaign of campaignsJson.data || []) {
        campaignDetails.set(campaign.id, {
          status: campaign.effective_status || null,
          objective: campaign.objective || null,
          dailyBudget:
            campaign.daily_budget !== undefined
              ? Number(campaign.daily_budget) / 100
              : null,
          lifetimeBudget:
            campaign.lifetime_budget !== undefined
              ? Number(campaign.lifetime_budget) / 100
              : null,
        });
      }

      const campaignRes = await fetch(
        `${BASE_URL}/${asset.assetId}/insights?level=campaign&fields=campaign_id,campaign_name,objective,buying_type,spend,impressions,clicks,inline_link_clicks,reach,frequency,ctr,cpc,cpm,actions,cost_per_action_type,date_start,date_stop&time_increment=1&time_range=${encodeURIComponent(
          JSON.stringify({
            since: adsSinceStr,
            until: adsUntilStr,
          }),
        )}&limit=500&access_token=${accessToken}`,
      );

      // Campaign-level breakdown
      const adSetRes = await fetch(
        `${BASE_URL}/${asset.assetId}/insights?level=adset&fields=campaign_id,campaign_name,adset_id,adset_name,spend,impressions,reach,frequency,clicks,inline_link_clicks,ctr,cpc,cpm,actions,cost_per_action_type,date_start,date_stop&time_increment=1&time_range=${encodeURIComponent(
          JSON.stringify({
            since: adsSinceStr,
            until: adsUntilStr,
          }),
        )}&limit=500&access_token=${accessToken}`,
      );

      const adSetJson = await adSetRes.json();

      if (adSetJson?.error) {
        warnings.push(
          adSetJson.error.message || "Ad Set insights were not available.",
        );
      }

      const adLevelRes = await fetch(
        `${BASE_URL}/${asset.assetId}/insights?level=ad&fields=campaign_id,campaign_name,adset_id,adset_name,ad_id,ad_name,spend,impressions,reach,frequency,clicks,inline_link_clicks,ctr,cpc,cpm,actions,cost_per_action_type,date_start,date_stop&time_increment=1&time_range=${encodeURIComponent(
          JSON.stringify({
            since: adsSinceStr,
            until: adsUntilStr,
          }),
        )}&limit=500&access_token=${accessToken}`,
      );

      const adLevelJson = await adLevelRes.json();

      if (adLevelJson?.error) {
        warnings.push(
          adLevelJson.error.message || "Ad insights were not available.",
        );
      }

      if (!adSetJson?.error) {
        for (const row of adSetJson.data || []) {
          if (!row.adset_id) continue;

          const adSetDate = row.date_start
            ? new Date(`${row.date_start}T00:00:00Z`)
            : recordDate;

          adSetDate.setHours(0, 0, 0, 0);
          const adSetMeta = adSetDetails.get(row.adset_id);
          const additionalMetrics = getAdsRowMetrics(row);

          await prisma.adSetMetric.upsert({
            where: {
              assetId_date_adSetId: {
                assetId: asset.assetId,
                date: adSetDate,
                adSetId: row.adset_id,
              },
            },
            update: {
              campaignId: row.campaign_id || "",
              campaignName: row.campaign_name || "Unnamed Campaign",
              adSetName: row.adset_name || "Unnamed Ad Set",
              spend: Number(row.spend || 0),
              impressions: Number(row.impressions || 0),
              clicks: Number(row.clicks || 0),
              reach: Number(row.reach || 0),
              ctr: Number(row.ctr || 0),
              cpc: Number(row.cpc || 0),
              cpm: Number(row.cpm || 0),
              frequency: additionalMetrics.frequency,
              linkClicks: additionalMetrics.linkClicks,
              messagingConversationsStarted:
                additionalMetrics.messagingConversationsStarted,
              newMessagingContacts: additionalMetrics.newMessagingContacts,
              status: adSetMeta?.status || null,
              dailyBudget: adSetMeta?.dailyBudget ?? null,
              lifetimeBudget: adSetMeta?.lifetimeBudget ?? null,
              results: additionalMetrics.results,
              resultType: additionalMetrics.resultType,
              costPerResult: additionalMetrics.costPerResult,
            },
            create: {
              assetId: asset.assetId,
              date: adSetDate,
              campaignId: row.campaign_id || "",
              campaignName: row.campaign_name || "Unnamed Campaign",
              adSetId: row.adset_id,
              adSetName: row.adset_name || "Unnamed Ad Set",
              spend: Number(row.spend || 0),
              impressions: Number(row.impressions || 0),
              clicks: Number(row.clicks || 0),
              reach: Number(row.reach || 0),
              ctr: Number(row.ctr || 0),
              cpc: Number(row.cpc || 0),
              cpm: Number(row.cpm || 0),
              frequency: additionalMetrics.frequency,
              linkClicks: additionalMetrics.linkClicks,
              messagingConversationsStarted:
                additionalMetrics.messagingConversationsStarted,
              newMessagingContacts: additionalMetrics.newMessagingContacts,
              status: adSetMeta?.status || null,
              dailyBudget: adSetMeta?.dailyBudget ?? null,
              lifetimeBudget: adSetMeta?.lifetimeBudget ?? null,
              results: additionalMetrics.results,
              resultType: additionalMetrics.resultType,
              costPerResult: additionalMetrics.costPerResult,
            },
          });
          adSetSaved += 1;
        }
      }

      if (!adLevelJson?.error) {
        for (const row of adLevelJson.data || []) {
          if (!row.ad_id || !row.adset_id || !row.campaign_id) continue;

          const adDate = row.date_start
            ? new Date(`${row.date_start}T00:00:00Z`)
            : recordDate;

          adDate.setHours(0, 0, 0, 0);

          const adMeta = adDetails.get(row.ad_id);
          const additionalMetrics = getAdsRowMetrics(row);

          await prisma.adMetric.upsert({
            where: {
              assetId_date_adId: {
                assetId: asset.assetId,
                date: adDate,
                adId: row.ad_id,
              },
            },
            update: {
              campaignId: row.campaign_id,
              campaignName: row.campaign_name || "Unnamed Campaign",
              adSetId: row.adset_id,
              adSetName: row.adset_name || "Unnamed Ad Set",
              adName: row.ad_name || "Unnamed Ad",
              status: adMeta?.status || null,
              spend: Number(row.spend || 0),
              impressions: Number(row.impressions || 0),
              clicks: Number(row.clicks || 0),
              reach: Number(row.reach || 0),
              ctr: Number(row.ctr || 0),
              cpc: Number(row.cpc || 0),
              cpm: Number(row.cpm || 0),
              frequency: additionalMetrics.frequency,
              linkClicks: additionalMetrics.linkClicks,
              messagingConversationsStarted:
                additionalMetrics.messagingConversationsStarted,
              newMessagingContacts: additionalMetrics.newMessagingContacts,
              results: additionalMetrics.results,
              resultType: additionalMetrics.resultType,
              costPerResult: additionalMetrics.costPerResult,
            },
            create: {
              assetId: asset.assetId,
              date: adDate,
              campaignId: row.campaign_id,
              campaignName: row.campaign_name || "Unnamed Campaign",
              adSetId: row.adset_id,
              adSetName: row.adset_name || "Unnamed Ad Set",
              adId: row.ad_id,
              adName: row.ad_name || "Unnamed Ad",
              status: adMeta?.status || null,
              spend: Number(row.spend || 0),
              impressions: Number(row.impressions || 0),
              clicks: Number(row.clicks || 0),
              reach: Number(row.reach || 0),
              ctr: Number(row.ctr || 0),
              cpc: Number(row.cpc || 0),
              cpm: Number(row.cpm || 0),
              frequency: additionalMetrics.frequency,
              linkClicks: additionalMetrics.linkClicks,
              messagingConversationsStarted:
                additionalMetrics.messagingConversationsStarted,
              newMessagingContacts: additionalMetrics.newMessagingContacts,
              results: additionalMetrics.results,
              resultType: additionalMetrics.resultType,
              costPerResult: additionalMetrics.costPerResult,
            },
          });

          adSaved += 1;
        }
      }

      const campaignJson = await campaignRes.json();

      if (campaignJson?.error) {
        warnings.push(
          campaignJson.error.message || "Campaign insights were not available.",
        );
      }

      if (!campaignJson?.error) {
        for (const row of campaignJson.data || []) {
          if (!row.campaign_id) continue;

          const campaignDate = row.date_start
            ? new Date(`${row.date_start}T00:00:00Z`)
            : recordDate;

          const campaignMeta = campaignDetails.get(row.campaign_id);

          const additionalMetrics = getAdsRowMetrics(row);

          campaignDate.setHours(0, 0, 0, 0);

          await prisma.adCampaignMetric.upsert({
            where: {
              assetId_date_campaignId: {
                assetId: asset.assetId,
                date: campaignDate,
                campaignId: row.campaign_id,
              },
            },
            update: {
              campaignName: row.campaign_name || "Unnamed Campaign",
              status: campaignMeta?.status || null,
              objective: campaignMeta?.objective || row.objective || null,
              dailyBudget: campaignMeta?.dailyBudget ?? null,
              lifetimeBudget: campaignMeta?.lifetimeBudget ?? null,
              spend: Number(row.spend || 0),
              impressions: Number(row.impressions || 0),
              clicks: Number(row.clicks || 0),
              reach: Number(row.reach || 0),
              ctr: Number(row.ctr || 0),
              cpc: Number(row.cpc || 0),
              cpm: Number(row.cpm || 0),
              frequency: additionalMetrics.frequency,
              linkClicks: additionalMetrics.linkClicks,
              messagingConversationsStarted:
                additionalMetrics.messagingConversationsStarted,
              newMessagingContacts: additionalMetrics.newMessagingContacts,
              results: additionalMetrics.results,
              resultType: additionalMetrics.resultType,
              costPerResult: additionalMetrics.costPerResult,
            },
            create: {
              assetId: asset.assetId,
              status: campaignMeta?.status || null,
              objective: campaignMeta?.objective || row.objective || null,
              dailyBudget: campaignMeta?.dailyBudget ?? null,
              lifetimeBudget: campaignMeta?.lifetimeBudget ?? null,
              date: campaignDate,
              campaignId: row.campaign_id,
              campaignName: row.campaign_name || "Unnamed Campaign",
              spend: Number(row.spend || 0),
              impressions: Number(row.impressions || 0),
              clicks: Number(row.clicks || 0),
              reach: Number(row.reach || 0),
              ctr: Number(row.ctr || 0),
              cpc: Number(row.cpc || 0),
              cpm: Number(row.cpm || 0),
              frequency: additionalMetrics.frequency,
              linkClicks: additionalMetrics.linkClicks,
              messagingConversationsStarted:
                additionalMetrics.messagingConversationsStarted,
              newMessagingContacts: additionalMetrics.newMessagingContacts,
              results: additionalMetrics.results,
              resultType: additionalMetrics.resultType,
              costPerResult: additionalMetrics.costPerResult,
            },
          });
          campaignSaved += 1;
        }
      }

      const totalSaved = records.length + campaignSaved + adSetSaved + adSaved;

      await prisma.syncLog.update({
        where: { id: syncLog.id },
        data: {
          status: "success",
          message:
            warnings.length > 0
              ? `Ads sync completed with ${totalSaved} records. ${warnings.join(" ")}`
              : `Ads sync completed with ${totalSaved} records`,
          finishedAt: new Date(),
        },
      });

      await prisma.clientAsset.update({
        where: { id: asset.id },
        data: { latestSync: new Date() },
      });

      return Response.json({
        success: true,
        message:
          warnings.length > 0
            ? `Ads sync completed. ${warnings.join(" ")}`
            : "Ads sync completed",
        records: totalSaved,
        breakdown: {
          accountMetrics: records.length,
          campaigns: campaignSaved,
          adSets: adSetSaved,
          ads: adSaved,
        },
        warnings,
      });
    }

    if (platform === "instagram") {
      const metricsRes = await fetch(
        `${BASE_URL}/${asset.assetId}/insights?metric=accounts_engaged,reach&period=day&metric_type=total_value&since=${since}&until=${until}&access_token=${accessToken}`,
      );

      const metricsJson = await metricsRes.json();

      if (metricsJson?.error) {
        throw new Error(metricsJson.error.message);
      }

      const records: Array<{
        assetId: string;
        metricName: string;
        date: Date;
        value: number;
      }> = [];
      const warnings: string[] = [];

      for (const metric of metricsJson.data || []) {
        if (metric.total_value) {
          records.push({
            assetId: asset.assetId,
            metricName: metric.name,
            date: new Date(until),
            value: Number(
              typeof metric.total_value === "object"
                ? metric.total_value.value
                : metric.total_value,
            ),
          });
        }
      }

      const followerRes = await fetch(
        `${BASE_URL}/${asset.assetId}/insights?metric=follower_count&period=day&since=${since}&until=${until}&access_token=${accessToken}`,
      );

      const followerJson = await followerRes.json();

      if (!followerJson?.error) {
        for (const metric of followerJson.data || []) {
          for (const value of metric.values || []) {
            records.push({
              assetId: asset.assetId,
              metricName: "follower_count",
              date: new Date(value.end_time),
              value: Number(value.value || 0),
            });
          }
        }
      }

      const breakdownDate = new Date();
      breakdownDate.setHours(0, 0, 0, 0);

      const followerAgeRes = await fetch(
        buildInsightsUrl(
          asset.assetId,
          {
            metric: "follower_demographics",
            period: "lifetime",
            metric_type: "total_value",
            timeframe: "last_90_days",
            breakdown: "age",
          },
          graphAccessToken,
        ),
      );

      const followerGenderRes = await fetch(
        buildInsightsUrl(
          asset.assetId,
          {
            metric: "follower_demographics",
            period: "lifetime",
            metric_type: "total_value",
            timeframe: "last_90_days",
            breakdown: "gender",
          },
          graphAccessToken,
        ),
      );

      const followerCityRes = await fetch(
        buildInsightsUrl(
          asset.assetId,
          {
            metric: "follower_demographics",
            period: "lifetime",
            metric_type: "total_value",
            timeframe: "last_90_days",
            breakdown: "city",
          },
          graphAccessToken,
        ),
      );

      const followerAgeJson =
        (await followerAgeRes.json()) as MetaInsightsResponse;

      const followerGenderJson =
        (await followerGenderRes.json()) as MetaInsightsResponse;
      const followerCityJson =
        (await followerCityRes.json()) as MetaInsightsResponse;

      const ageRows = await saveInstagramDemographicBreakdown(
        followerAgeJson,
        asset.assetId,
        breakdownDate,
        "age",
        warnings,
      );

      const genderRows = await saveInstagramDemographicBreakdown(
        followerGenderJson,
        asset.assetId,
        breakdownDate,
        "gender",
        warnings,
      );

      let ageGenderRows = ageRows + genderRows;
      let cityRows = await saveCityBreakdowns(
        followerCityJson,
        asset.assetId,
        breakdownDate,
        warnings,
        "Instagram follower city breakdown data was not available.",
      );

      if (ageGenderRows === 0) {
        const reachedAgeGenderRes = await fetch(
          buildInsightsUrl(
            asset.assetId,
            {
              metric:
                "engaged_audience_demographics,reached_audience_demographics",
              period: "lifetime",
              metric_type: "total_value",
              timeframe: "this_month",
              breakdown: "age,gender",
            },
            graphAccessToken,
          ),
        );
        const reachedAgeGenderJson =
          (await reachedAgeGenderRes.json()) as MetaInsightsResponse;

        ageGenderRows = await saveAgeGenderBreakdowns(
          reachedAgeGenderJson,
          asset.assetId,
          breakdownDate,
          warnings,
          "Instagram reached or engaged age and gender breakdown data was not available.",
        );
      }

      if (cityRows === 0) {
        const reachedCityRes = await fetch(
          buildInsightsUrl(
            asset.assetId,
            {
              metric:
                "engaged_audience_demographics,reached_audience_demographics",
              period: "lifetime",
              metric_type: "total_value",
              timeframe: "this_month",
              breakdown: "city",
            },
            graphAccessToken,
          ),
        );
        const reachedCityJson =
          (await reachedCityRes.json()) as MetaInsightsResponse;

        cityRows = await saveCityBreakdowns(
          reachedCityJson,
          asset.assetId,
          breakdownDate,
          warnings,
          "Instagram reached or engaged city breakdown data was not available.",
        );
      }

      for (const record of records) {
        await prisma.dailyMetric.upsert({
          where: {
            assetId_metricName_date: {
              assetId: record.assetId,
              metricName: record.metricName,
              date: record.date,
            },
          },
          update: {
            value: record.value,
          },
          create: record,
        });
      }

      await prisma.syncLog.update({
        where: { id: syncLog.id },
        data: {
          status: "success",
          message:
            warnings.length > 0
              ? `Instagram sync completed with ${records.length} records. ${warnings.join(" ")}`
              : `Instagram sync completed with ${records.length} records`,
          finishedAt: new Date(),
        },
      });

      await prisma.clientAsset.update({
        where: { id: asset.id },
        data: {
          latestSync: new Date(),
        },
      });

      return Response.json({
        success: true,
        message:
          warnings.length > 0
            ? `Instagram sync completed. ${warnings.join(" ")}`
            : "Instagram sync completed",
        records: records.length,
        warnings,
      });
    }

    await prisma.syncLog.update({
      where: { id: syncLog.id },
      data: {
        status: "failed",
        message: "Invalid platform",
        finishedAt: new Date(),
      },
    });
    return Response.json({ error: "Invalid platform" }, { status: 400 });
  } catch (error) {
    console.error("SYNC ERROR:", error);

    if (syncLogId) {
      await prisma.syncLog.update({
        where: { id: syncLogId },
        data: {
          status: "failed",
          message: error instanceof Error ? error.message : "Sync failed",
          finishedAt: new Date(),
        },
      });
    }

    return Response.json(
      {
        error: error instanceof Error ? error.message : "Sync failed",
      },
      { status: 500 },
    );
  }
}