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

function getMetaErrorMessage(
  response: MetaInsightsResponse,
  fallback: string
) {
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
  fallbackIndex: number
) {
  const values = result.dimension_values || [];
  const keys = (breakdown.dimension_keys || []).map((key) =>
    key.toLowerCase()
  );
  const index = keys.findIndex((key) => names.includes(key));

  if (index >= 0) {
    return values[index];
  }

  return values[fallbackIndex];
}

function getMappedMetricValues(metric: MetaInsightMetric) {
  const mappedValues: Record<string, number> = {};

  for (const value of metric.values || []) {
    if (!value.value || typeof value.value !== "object" || Array.isArray(value.value)) {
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
  suppressInvalidMetricWarning = false
) {
  if (response?.error) {
    if (suppressInvalidMetricWarning && isInvalidInsightsMetricError(response)) {
      return 0;
    }

warnings.push(
  `${fallbackMessage}: ${getMetaErrorMessage(response, fallbackMessage)}`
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
          fallbackOffset
        );
        const gender = getDimensionValue(
          result,
          breakdown,
          ["gender"],
          fallbackOffset + 1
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

    for (const [label, value] of Object.entries(getMappedMetricValues(metric))) {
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
  warnings: string[]
) {
  if (response?.error) {
    warnings.push(
      getMetaErrorMessage(
        response,
        `Instagram ${type} demographic data was not available.`
      )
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
  suppressInvalidMetricWarning = false
) {
  if (response?.error) {
    if (suppressInvalidMetricWarning && isInvalidInsightsMetricError(response)) {
      return 0;
    }

warnings.push(
  `${fallbackMessage}: ${getMetaErrorMessage(response, fallbackMessage)}`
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
          values.length > 1 ? values.length - 1 : 0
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
  accessToken: string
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
    const { clientId, platform } = body;

    const user = await getCurrentUser();

if (!user) {
  return Response.json({ error: "Unauthorized" }, { status: 401 });
}
 if (!clientId) {
      return Response.json(
        { error: "clientId is required" },
        { status: 400 }
      );
    }

    if (!platform) {
      return Response.json(
        { error: "platform is required" },
        { status: 400 }
      );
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
        { status: 404 }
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
let accessToken = tokenRecord?.pageToken;

if (!accessToken) {
  return Response.json(
    {
      error: `No stored token found for this ${platform} asset.`,
    },
    { status: 400 }
  );
}

const expiresAt = tokenRecord?.expiresAt;

if (expiresAt) {
  const expiryDate = new Date(expiresAt);

  const daysUntilExpiry =
    (expiryDate.getTime() - Date.now()) /
    (1000 * 60 * 60 * 24);

  // Refresh if less than 7 days left
if (daysUntilExpiry < 7) {
  const refreshed = await refreshLongLivedToken(accessToken);

  if (refreshed?.error) {
    throw new Error(
      refreshed.error.message || "Failed to refresh Meta token"
    );
  }

  if (!refreshed?.access_token) {
    throw new Error("Meta token refresh failed. Please reconnect Facebook.");
  }

  accessToken = refreshed.access_token;

  const newExpiry = new Date();
  newExpiry.setSeconds(
    newExpiry.getSeconds() + Number(refreshed.expires_in || 0)
  );

await prisma.metaToken.update({
  where: {
    assetId: asset.assetId,
  },
  data: {
    pageToken: refreshed.access_token,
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
    `${BASE_URL}/${asset.assetId}?fields=followers_count,fan_count&access_token=${accessToken}`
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
  `${BASE_URL}/${asset.assetId}/insights?metric=${fbInsightsMetrics}&period=day&since=${since}&until=${until}&access_token=${accessToken}`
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
    fbInsightsJson.error.message || "Facebook daily insights were not available."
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


  // const ageGenderJson = (await ageGenderRes.json()) as MetaInsightsResponse;
  // const cityJson = (await cityRes.json()) as MetaInsightsResponse;

  // await saveAgeGenderBreakdowns(
  //   ageGenderJson,
  //   asset.assetId,
  //   recordDate,
  //   warnings,
  //   "Facebook age and gender breakdown data was not available.",
  //   true
  // );
  // await saveCityBreakdowns(
  //   cityJson,
  //   asset.assetId,
  //   recordDate,
  //   warnings,
  //   "Facebook city breakdown data was not available.",
  //   true
  // );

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

    if (platform === "instagram") {
      const metricsRes = await fetch(
        `${BASE_URL}/${asset.assetId}/insights?metric=accounts_engaged,reach&period=day&metric_type=total_value&since=${since}&until=${until}&access_token=${accessToken}`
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
                : metric.total_value
            ),
          });
        }
      }

      const followerRes = await fetch(
        `${BASE_URL}/${asset.assetId}/insights?metric=follower_count&period=day&since=${since}&until=${until}&access_token=${accessToken}`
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
    graphAccessToken
  )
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
    graphAccessToken
  )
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
    graphAccessToken
  )
);
const followerAgeJson =
  (await followerAgeRes.json()) as MetaInsightsResponse;

const followerGenderJson =
  (await followerGenderRes.json()) as MetaInsightsResponse;
const followerCityJson =
  (await followerCityRes.json()) as MetaInsightsResponse;

let ageGenderRows = 0;
let cityRows = await saveCityBreakdowns(
  followerCityJson,
  asset.assetId,
  breakdownDate,
  warnings,
  "Instagram follower city breakdown data was not available."
);

if (ageGenderRows === 0) {
  const reachedAgeGenderRes = await fetch(
    buildInsightsUrl(
      asset.assetId,
      {
        metric: "engaged_audience_demographics,reached_audience_demographics",
        period: "lifetime",
        metric_type: "total_value",
        timeframe: "this_month",
        breakdown: "age,gender",
      },
      graphAccessToken
    )
  );
  const reachedAgeGenderJson =
    (await reachedAgeGenderRes.json()) as MetaInsightsResponse;

  ageGenderRows = await saveAgeGenderBreakdowns(
    reachedAgeGenderJson,
    asset.assetId,
    breakdownDate,
    warnings,
    "Instagram reached or engaged age and gender breakdown data was not available."
  );
}

if (cityRows === 0) {
  const reachedCityRes = await fetch(
    buildInsightsUrl(
      asset.assetId,
      {
        metric: "engaged_audience_demographics,reached_audience_demographics",
        period: "lifetime",
        metric_type: "total_value",
        timeframe: "this_month",
        breakdown: "city",
      },
      graphAccessToken
    )
  );
  const reachedCityJson =
    (await reachedCityRes.json()) as MetaInsightsResponse;

  cityRows = await saveCityBreakdowns(
    reachedCityJson,
    asset.assetId,
    breakdownDate,
    warnings,
    "Instagram reached or engaged city breakdown data was not available."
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
    { status: 500 }
  );
}

}
