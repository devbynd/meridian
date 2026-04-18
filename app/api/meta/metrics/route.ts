import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const FACEBOOK_ASSET_ID = "384749345696454";
const INSTAGRAM_ASSET_ID = "17841410402191437";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const start = searchParams.get("start");
    const end = searchParams.get("end");
    const platform = searchParams.get("platform") || "facebook";

    // Combined can be added later
    const assetId =
      platform === "instagram" ? INSTAGRAM_ASSET_ID : FACEBOOK_ASSET_ID;

    const where: any = { assetId };

    if (start && end) {
      where.date = {
        gte: new Date(start),
        lte: new Date(end),
      };
    }

    const metrics = await prisma.dailyMetric.findMany({
      where,
      orderBy: { date: "asc" },
    });

    const grouped: Record<string, any> = {};

    for (const metric of metrics) {
      const date = new Date(metric.date).toISOString().split("T")[0];

      if (!grouped[date]) {
        grouped[date] = { date };
      }

      grouped[date][metric.metricName] = metric.value;
    }

    // Only Facebook uses these for now
    let ageGenderBreakdown: any[] = [];
    let topCities: any[] = [];

    if (platform === "facebook") {
      const latestDate = await prisma.dailyMetric.findFirst({
        where: {
          assetId: FACEBOOK_ASSET_ID,
        },
        orderBy: {
          date: "desc",
        },
      });

      if (latestDate?.date) {
        const demographicRows = await prisma.dailyMetric.findMany({
          where: {
            assetId: FACEBOOK_ASSET_ID,
            date: latestDate.date,
            metricName: {
              in: ["page_follows_gender_age", "page_follows_city"],
            },
          },
        });

        const ageGenderMetric = demographicRows.find(
          (row) => row.metricName === "page_follows_gender_age"
        );

        const cityMetric = demographicRows.find(
          (row) => row.metricName === "page_follows_city"
        );

        if (ageGenderMetric && typeof ageGenderMetric.value === "object") {
          ageGenderBreakdown = Object.entries(
            ageGenderMetric.value as Record<string, number>
          ).map(([label, value]) => ({
            label,
            value,
          }));
        }

        if (cityMetric && typeof cityMetric.value === "object") {
          topCities = Object.entries(
            cityMetric.value as Record<string, number>
          )
            .map(([city, value]) => ({
              city,
              value,
            }))
            .sort((a, b) => Number(b.value) - Number(a.value))
            .slice(0, 10);
        }
      }
    }

    return Response.json({
      metrics: Object.values(grouped),
      ageGenderBreakdown,
      topCities,
    });
  } catch (error) {
    console.error("METRICS API ERROR:", error);

    return Response.json(
      {
        metrics: [],
        ageGenderBreakdown: [],
        topCities: [],
        error:
          error instanceof Error
            ? error.message
            : "Failed to load metrics",
      },
      { status: 500 }
    );
  }
}