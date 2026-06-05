import { PrismaClient } from "@prisma/client";
import { getInstagramInsights } from "@/lib/meta/facebook";
import { canAccessClient, getCurrentUser } from "@/lib/auth/permissions";

const prisma = new PrismaClient();
const BASE_URL = "https://graph.facebook.com/v25.0";

function formatDate(date: Date) {
  return date.toISOString().split("T")[0];
}

function addDays(date: Date, days: number) {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));

    const clientId = body.clientId;
    const platform = body.platform || "facebook";
    const startStr = body.start || "2025-01-01";
    const endStr = body.end || new Date().toISOString().split("T")[0];

    if (!clientId) {
      return Response.json({ error: "clientId is required" }, { status: 400 });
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

    const tokenRecord = await prisma.metaToken.findUnique({
      where: {
        assetId: asset.assetId,
      },
    });

    const accessToken = tokenRecord?.pageToken;

    if (!accessToken) {
      return Response.json(
        { error: `No stored token found for this ${platform} asset` },
        { status: 400 }
      );
    }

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
          asset.assetId,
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
              const date = value?.end_time ? new Date(value.end_time) : null;
              if (!date) continue;

              date.setHours(0, 0, 0, 0);

              const metricValue =
                typeof value.value === "object" && value.value !== null
                  ? value.value.value ?? 0
                  : value.value ?? 0;

              await prisma.dailyMetric.upsert({
                where: {
                  assetId_metricName_date: {
                    assetId: asset.assetId,
                    metricName: insight.name,
                    date,
                  },
                },
                update: { value: metricValue },
                create: {
                  assetId: asset.assetId,
                  date,
                  metricName: insight.name,
                  value: metricValue,
                },
              });

              totalSaved++;
            }
          } else if (insight.total_value) {
            const date = new Date(chunkEnd);
            date.setHours(0, 0, 0, 0);

            const metricValue =
              typeof insight.total_value === "object" &&
              insight.total_value !== null
                ? insight.total_value.value ?? 0
                : insight.total_value ?? 0;

            await prisma.dailyMetric.upsert({
              where: {
                assetId_metricName_date: {
                  assetId: asset.assetId,
                  metricName: insight.name,
                  date,
                },
              },
              update: { value: metricValue },
              create: {
                assetId: asset.assetId,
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

const metrics = [
  "page_post_engagements",
  "page_follows",
  "page_views_total",
  "page_impressions_unique",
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

      const url = `${BASE_URL}/${asset.assetId}/insights?metric=${metrics}&period=day&since=${sinceStr}&until=${untilStr}&access_token=${accessToken}`;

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
              assetId_metricName_date: {
                assetId: asset.assetId,
                metricName: insight.name,
                date,
              },
            },
            update: { value: value.value },
            create: {
              assetId: asset.assetId,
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
  } catch (err) {
    return Response.json(
      {
        error: err instanceof Error ? err.message : "Backfill failed",
      },
      { status: 500 }
    );
  }
}