import { PrismaClient } from "@prisma/client";
import { getPageToken } from "@/lib/meta/tokenManager";

const prisma = new PrismaClient();
const BASE_URL = "https://graph.facebook.com/v25.0";

export async function syncPageData(assetId: string, accessToken?: string) {
  const startedAt = new Date();
  let status = "success";
  let message = "Sync completed successfully";

  // Get token from database or use provided token
  const token = accessToken || await getPageToken(assetId) || process.env.META_PAGE_ACCESS_TOKEN;

  if (!token) {
    return { status: "failed", message: "No access token available" };
  }

  try {
    // Step 1: Pull basic page data
    const pageRes = await fetch(
      `${BASE_URL}/${assetId}?fields=id,name,fan_count,followers_count&access_token=${token}`
    );
    const pageData = await pageRes.json();

    if (pageData.error) throw new Error(pageData.error.message);

    // Step 2: Pull insights data
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    const since = yesterday.toISOString().split("T")[0];
    const until = today.toISOString().split("T")[0];

    const insightsRes = await fetch(
      `${BASE_URL}/${assetId}/insights?metric=page_post_engagements,page_follows,page_views_total,page_total_actions&period=day&since=${since}&until=${until}&access_token=${token}`
    );
    const insightsData = await insightsRes.json();

    // Step 3: Store basic metrics
    const date = new Date();
    date.setHours(0, 0, 0, 0);

    const basicMetrics = [
      { metricName: "fan_count", value: pageData.fan_count },
      { metricName: "followers_count", value: pageData.followers_count },
    ];

    for (const metric of basicMetrics) {
      await prisma.dailyMetric.upsert({
        where: {
          assetId_date_metricName: {
            assetId,
            date,
            metricName: metric.metricName,
          },
        },
        update: { value: metric.value },
        create: {
          assetId,
          date,
          metricName: metric.metricName,
          value: metric.value,
        },
      });
    }

    // Store insights metrics
    if (insightsData.data) {
      for (const insight of insightsData.data) {
        const latestValue = insight.values?.[insight.values.length - 1];
        if (latestValue) {
          const insightDate = new Date(latestValue.end_time);
          insightDate.setHours(0, 0, 0, 0);

          await prisma.dailyMetric.upsert({
            where: {
              assetId_date_metricName: {
                assetId,
                date: insightDate,
                metricName: insight.name,
              },
            },
            update: { value: latestValue.value },
            create: {
              assetId,
              date: insightDate,
              metricName: insight.name,
              value: latestValue.value,
            },
          });
        }
      }
    }

    message = "Sync completed successfully";
    console.log(message);

  } catch (err: any) {
    status = "failed";
    message = err.message || "Unknown error";
    console.error("Sync error:", message);
  }

  await prisma.syncLog.create({
    data: {
      assetId,
      status,
      message,
      startedAt,
      finishedAt: new Date(),
    },
  });

  return { status, message };
}