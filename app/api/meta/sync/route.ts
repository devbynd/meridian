import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const BASE_URL = "https://graph.facebook.com/v25.0";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { clientId, platform } = body;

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

    const accessToken = process.env.META_PAGE_ACCESS_TOKEN;

    if (!accessToken) {
      return Response.json(
        { error: "Missing META_PAGE_ACCESS_TOKEN" },
        { status: 500 }
      );
    }

    // Dates
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    const since = yesterday.toISOString().split("T")[0];
    const until = today.toISOString().split("T")[0];

    // =========================
    // FACEBOOK SYNC
    // =========================
    if (platform === "facebook") {
      const metricsRes = await fetch(
        `${BASE_URL}/${asset.assetId}/insights?metric=page_post_engagements,page_follows,page_views_total,page_total_actions,page_impressions&period=day&since=${since}&until=${until}&access_token=${accessToken}`
      );

      const metricsJson = await metricsRes.json();

      if (metricsJson?.error) {
        throw new Error(metricsJson.error.message);
      }

      const records: any[] = [];

      for (const metric of metricsJson.data || []) {
        for (const value of metric.values || []) {
          records.push({
            assetId: asset.assetId,
            metricName: metric.name,
            date: new Date(value.end_time),
            value: value.value,
          });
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

      return Response.json({
        message: "Facebook sync completed",
        records: records.length,
      });
    }

    // =========================
    // INSTAGRAM SYNC
    // =========================
    if (platform === "instagram") {
      const metricsRes = await fetch(
        `${BASE_URL}/${asset.assetId}/insights?metric=accounts_engaged,reach&period=day&metric_type=total_value&since=${since}&until=${until}&access_token=${accessToken}`
      );

      const metricsJson = await metricsRes.json();

      if (metricsJson?.error) {
        throw new Error(metricsJson.error.message);
      }

      const records: any[] = [];

      for (const metric of metricsJson.data || []) {
        if (metric.total_value) {
          records.push({
            assetId: asset.assetId,
            metricName: metric.name,
            date: new Date(until),
            value:
              typeof metric.total_value === "object"
                ? metric.total_value.value
                : metric.total_value,
          });
        }
      }

      // follower_count (special case)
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
              value: value.value,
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
          update: {
            value: record.value,
          },
          create: record,
        });
      }

      return Response.json({
        message: "Instagram sync completed",
        records: records.length,
      });
    }

    return Response.json({ error: "Invalid platform" }, { status: 400 });
  } catch (error) {
    console.error("SYNC ERROR:", error);

    return Response.json(
      {
        error:
          error instanceof Error ? error.message : "Sync failed",
      },
      { status: 500 }
    );
  }
}