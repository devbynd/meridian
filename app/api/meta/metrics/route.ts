import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const start = searchParams.get("start");
    const end = searchParams.get("end");

    const where: any = {
      assetId: "384749345696454",
    };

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
      const date = new Date(metric.date).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      });

      if (!grouped[date]) {
        grouped[date] = { date };
      }

      grouped[date][metric.metricName] = metric.value;
    }

    const latestDate = await prisma.dailyMetric.findFirst({
      where: {
        assetId: "384749345696454",
      },
      orderBy: {
        date: "desc",
      },
    });

    let ageGenderBreakdown: any[] = [];
    let topCities: any[] = [];

    if (latestDate) {
      const demographicRows = await prisma.dailyMetric.findMany({
        where: {
          assetId: "384749345696454",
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

      ageGenderBreakdown =
        ageGenderMetric && typeof ageGenderMetric.value === "object"
          ? Object.entries(ageGenderMetric.value as Record<string, number>).map(
              ([label, value]) => ({
                label,
                value,
              })
            )
          : [];

      topCities =
        cityMetric && typeof cityMetric.value === "object"
          ? Object.entries(cityMetric.value as Record<string, number>)
              .map(([city, value]) => ({
                city,
                value,
              }))
              .sort((a, b) => Number(b.value) - Number(a.value))
              .slice(0, 10)
          : [];
    }

    return Response.json({
      metrics: Object.values(grouped),
      ageGenderBreakdown,
      topCities,
    });
  } catch (error: any) {
    return Response.json(
      {
        metrics: [],
        ageGenderBreakdown: [],
        topCities: [],
        error: error?.message || "Failed to load metrics",
      },
      { status: 500 }
    );
  }
}
