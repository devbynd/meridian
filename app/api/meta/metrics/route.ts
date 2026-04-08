import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

export async function GET(request: Request) {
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

  return Response.json({ metrics: Object.values(grouped) });
}