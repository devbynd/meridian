import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const BASE_URL = "https://graph.facebook.com/v25.0";
const PAGE_ID = "384749345696454";

export async function POST() {
  const accessToken = process.env.META_PAGE_ACCESS_TOKEN;

  if (!accessToken) {
    return Response.json({ error: "No access token" }, { status: 400 });
  }

  try {
    // Pull last 90 days of data
    const since = new Date();
    since.setDate(since.getDate() - 90);
    const sinceStr = since.toISOString().split("T")[0];
    const untilStr = new Date().toISOString().split("T")[0];

    const res = await fetch(
      `${BASE_URL}/${PAGE_ID}/insights?metric=page_post_engagements,page_follows,page_views_total&period=day&since=${sinceStr}&until=${untilStr}&access_token=${accessToken}`
    );
    const data = await res.json();

    if (data.error) throw new Error(data.error.message);

    let count = 0;

    for (const insight of data.data) {
      for (const value of insight.values) {
        const date = new Date(value.end_time);
        date.setHours(0, 0, 0, 0);

        await prisma.dailyMetric.upsert({
          where: {
            assetId_date_metricName: {
              assetId: PAGE_ID,
              date,
              metricName: insight.name,
            },
          },
          update: { value: value.value },
          create: {
            assetId: PAGE_ID,
            date,
            metricName: insight.name,
            value: value.value,
          },
        });
        count++;
      }
    }

    return Response.json({ success: true, message: `Backfilled ${count} records` });
  } catch (err: any) {
    return Response.json({ error: err.message }, { status: 500 });
  }
}