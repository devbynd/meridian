import { PrismaClient } from "@prisma/client";
import { getInstagramInsights } from "@/lib/meta/facebook";

const prisma = new PrismaClient();
const BASE_URL = "https://graph.facebook.com/v25.0";
const PAGE_ID = "384749345696454";
const INSTAGRAM_ASSET_ID = "17841410402191437";

function formatDate(date: Date) {
  return date.toISOString().split("T")[0];
}

function addDays(date: Date, days: number) {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
}

export async function POST(request: Request) {
  const accessToken = process.env.META_PAGE_ACCESS_TOKEN;

  if (!accessToken) {
    return Response.json({ error: "No access token" }, { status: 400 });
  }

  try {
    const body = await request.json().catch(() => ({}));

    const platform = body.platform || "facebook";
    const startStr = body.start || "2025-01-01";
    const endStr = body.end || new Date().toISOString().split("T")[0];

    const startDate = new Date(startStr);
    const endDate = new Date(endStr);

    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
      return Response.json(
        { error: "Invalid start or end date" },
        { status: 400 }
      );
    }

    if (startDate > endDate) {
      return Response.json(
        { error: "Start date cannot be later than end date" },
        { status: 400 }
      );
    }

    // INSTAGRAM BACKFILL
    if (platform === "instagram") {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);

      const daysDiff =
        (yesterday.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24);

      if (daysDiff > 30) {
        return Response.json(
          {
            error:
              "Instagram backfill only supports the last 30 days excluding today.",
          },
          { status: 400 }
        );
      }

      let totalSaved = 0;
      let chunkStart = new Date(startDate);

      while (chunkStart <= endDate) {
        const chunkEnd =
          addDays(chunkStart, 29) < endDate
            ? addDays(chunkStart, 29)
            : new Date(endDate);

        const raw = await getInstagramInsights(
          accessToken,
          formatDate(chunkStart),
          formatDate(chunkEnd)
        );

        if (raw?.error) {
          throw new Error(raw.error.message || "Instagram backfill failed");
        }

        for (const insight of raw?.data || []) {
          if (Array.isArray(insight.values)) {
            for (const value of insight.values) {
              const date = value?.end_time
                ? new Date(value.end_time)
                : null;

              if (!date) continue;

              date.setHours(0, 0, 0, 0);

              const metricValue =
                typeof value.value === "object" && value.value !== null
                  ? value.value.value ?? 0
                  : value.value ?? 0;

              await prisma.dailyMetric.upsert({
                where: {
                  assetId_date_metricName: {
                    assetId: INSTAGRAM_ASSET_ID,
                    date,
                    metricName: insight.name,
                  },
                },
                update: {
                  value: metricValue,
                },
                create: {
                  assetId: INSTAGRAM_ASSET_ID,
                  date,
                  metricName: insight.name,
                  value: metricValue,
                },
              });

              totalSaved++;
            }
          }

          else if (insight.total_value) {
            const date = new Date(chunkEnd);
            date.setHours(0, 0, 0, 0);

            const metricValue =
              typeof insight.total_value === "object" &&
              insight.total_value !== null
                ? insight.total_value.value ?? 0
                : insight.total_value ?? 0;

            await prisma.dailyMetric.upsert({
              where: {
                assetId_date_metricName: {
                  assetId: INSTAGRAM_ASSET_ID,
                  date,
                  metricName: insight.name,
                },
              },
              update: {
                value: metricValue,
              },
              create: {
                assetId: INSTAGRAM_ASSET_ID,
                date,
                metricName: insight.name,
                value: metricValue,
              },
            });

            totalSaved++;
          }
        }

        chunkStart = addDays(chunkEnd, 1);
      }

      return Response.json({
        success: true,
        message: `Instagram backfilled ${totalSaved} records from ${startStr} to ${endStr}`,
      });
    }

    // FACEBOOK BACKFILL
    const metrics = [
      "page_post_engagements",
      "page_follows",
      "page_views_total",
    ].join(",");

    let totalSaved = 0;
    let chunkStart = new Date(startDate);

    while (chunkStart <= endDate) {
      const chunkEnd =
        addDays(chunkStart, 89) < endDate
          ? addDays(chunkStart, 89)
          : new Date(endDate);

      const sinceStr = formatDate(chunkStart);
      const untilStr = formatDate(chunkEnd);

      const url = `${BASE_URL}/${PAGE_ID}/insights?metric=${metrics}&period=day&since=${sinceStr}&until=${untilStr}&access_token=${accessToken}`;

      const res = await fetch(url);
      const data = await res.json();

      if (data.error) {
        throw new Error(
          `Meta API error for ${sinceStr} to ${untilStr}: ${data.error.message}`
        );
      }

      for (const insight of data.data || []) {
        for (const value of insight.values || []) {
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
            update: {
              value: value.value,
            },
            create: {
              assetId: PAGE_ID,
              date,
              metricName: insight.name,
              value: value.value,
            },
          });

          totalSaved++;
        }
      }

      chunkStart = addDays(chunkEnd, 1);
    }

    return Response.json({
      success: true,
      message: `Facebook backfilled ${totalSaved} records from ${startStr} to ${endStr}`,
    });
  } catch (err: any) {
    return Response.json(
      { error: err.message || "Backfill failed" },
      { status: 500 }
    );
  }
}