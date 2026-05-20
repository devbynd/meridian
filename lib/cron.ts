import cron from "node-cron";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const BASE_URL = "https://graph.facebook.com/v25.0";
const PAGE_ID = "384749345696454";

let cronJob: any = null;

export function startCronJob() {
  if (cronJob) return;

  // Run daily at 2 AM
  cronJob = cron.schedule("0 2 * * *", async () => {
    console.log("[CRON] Starting daily metrics sync...");
    try {
      await syncMetrics();
      console.log("[CRON] Daily metrics sync completed successfully");
    } catch (error: any) {
      console.error("[CRON] Daily metrics sync failed:", error.message);
    }
  });

  console.log("[CRON] Cron job scheduled to run daily at 2 AM");
}

export async function syncMetrics() {
  const accessToken = process.env.META_PAGE_ACCESS_TOKEN;

  if (!accessToken) {
    throw new Error("No access token");
  }

  // Pull last 90 days of data
  const since = new Date();
  since.setDate(since.getDate() - 90);
  const sinceStr = since.toISOString().split("T")[0];
  const untilStr = new Date().toISOString().split("T")[0];

  // Use metrics that show daily changes
  const res = await fetch(
    `${BASE_URL}/${PAGE_ID}/insights?metric=page_post_engagements,page_fan_adds,page_fan_adds_unique,page_views_total,page_impressions&period=day&since=${sinceStr}&until=${untilStr}&access_token=${accessToken}`
  );
  const data = await res.json();

  if (data.error) throw new Error(data.error.message);

  let count = 0;

  for (const insight of data.data) {
    for (const value of insight.values) {
      const date = new Date(value.end_time);
      date.setHours(0, 0, 0, 0);

      // Map metric names
      let metricName = insight.name;
      if (insight.name === "page_fan_adds") metricName = "fan_count";
      if (insight.name === "page_fan_adds_unique") metricName = "followers_count";

      await prisma.dailyMetric.upsert({
        where: {
          assetId_metricName_date: {
            assetId: PAGE_ID,
            date,
            metricName,
          },
        },
        update: { value: value.value },
        create: {
          assetId: PAGE_ID,
          date,
          metricName,
          value: value.value,
        },
      });
      count++;
    }
  }

  return count;
}