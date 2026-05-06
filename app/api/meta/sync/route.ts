import { PrismaClient } from "@prisma/client";
import { canAccessClient, getCurrentUser } from "@/lib/auth/permissions";
import { refreshLongLivedToken } from "@/lib/meta/refresh-token";

const prisma = new PrismaClient();
const BASE_URL = "https://graph.facebook.com/v25.0";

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

  if (pageJson?.error) {
    throw new Error(pageJson.error.message);
  }

  const recordDate = new Date();
  recordDate.setHours(0, 0, 0, 0);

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
      message: `Facebook sync completed with ${records.length} records`,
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
    message: "Facebook sync completed",
    records: records.length,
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

const ageGenderRes = await fetch(
  `${BASE_URL}/${asset.assetId}/insights?metric=engaged_audience_demographics,reached_audience_demographics&period=lifetime&metric_type=total_value&timeframe=this_month&breakdown=age,gender&access_token=${accessToken}`
);

const cityRes = await fetch(
  `${BASE_URL}/${asset.assetId}/insights?metric=engaged_audience_demographics,reached_audience_demographics&period=lifetime&metric_type=total_value&timeframe=this_month&breakdown=city&access_token=${accessToken}`
);

const ageGenderJson = await ageGenderRes.json();
const cityJson = await cityRes.json();
const breakdownDate = new Date();
breakdownDate.setHours(0, 0, 0, 0);

// Save age + gender breakdowns
if (!ageGenderJson?.error) {
  for (const metric of ageGenderJson.data || []) {
    const breakdowns = metric.total_value?.breakdowns || [];

    for (const breakdown of breakdowns) {
      for (const result of breakdown.results || []) {
        const [ageGroup, gender] = result.dimension_values || [];
        const value = Number(result.value || 0);

        if (!ageGroup || !gender) continue;

        await prisma.audienceBreakdown.upsert({
          where: {
            assetId_date_ageGroup_gender: {
              assetId: asset.assetId,
              date: breakdownDate,
              ageGroup,
              gender,
            },
          },
          update: {
            value,
          },
          create: {
            assetId: asset.assetId,
            date: breakdownDate,
            ageGroup,
            gender,
            value,
          },
        });
      }
    }
  }
}

// Save city breakdowns
if (!cityJson?.error) {
  for (const metric of cityJson.data || []) {
    const breakdowns = metric.total_value?.breakdowns || [];

    for (const breakdown of breakdowns) {
      for (const result of breakdown.results || []) {
        const [city] = result.dimension_values || [];
        const value = Number(result.value || 0);

        if (!city) continue;

        await prisma.cityBreakdown.upsert({
          where: {
            assetId_date_city: {
              assetId: asset.assetId,
              date: breakdownDate,
              city,
            },
          },
          update: {
            value,
          },
          create: {
            assetId: asset.assetId,
            date: breakdownDate,
            city,
            value,
          },
        });
      }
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
    message: `Instagram sync completed with ${records.length} records`,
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
  message: "Instagram sync completed",
  records: records.length,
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
