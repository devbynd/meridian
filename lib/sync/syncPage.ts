import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const BASE_URL = "https://graph.facebook.com/v25.0";

export async function syncPageData(assetId: string, accessToken: string) {
  const startedAt = new Date();
  let status = "success";
  let message = "";

  try {
    // Step 1: Pull basic page data
    const pageRes = await fetch(
      `${BASE_URL}/${assetId}?fields=id,name,fan_count,followers_count&access_token=${accessToken}`
    );
    const pageData = await pageRes.json();

    if (pageData.error) {
      throw new Error(pageData.error.message);
    }

    // Step 2: Store metrics as daily records
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const metrics = [
      { metricName: "fan_count", value: pageData.fan_count },
      { metricName: "followers_count", value: pageData.followers_count },
    ];

    for (const metric of metrics) {
      await prisma.dailyMetric.upsert({
        where: {
          assetId_date_metricName: {
            assetId,
            date: today,
            metricName: metric.metricName,
          },
        },
        update: { value: metric.value },
        create: {
          assetId,
          date: today,
          metricName: metric.metricName,
          value: metric.value,
        },
      });
    }

message = "Sync completed successfully";    
console.log(message);

  } catch (err: any) {
    status = "failed";
    message = err.message || "Unknown error";
    console.error("Sync error:", message);
  }

  // Step 3: Log the sync attempt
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