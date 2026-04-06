import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

export async function GET() {
  const metrics = await prisma.dailyMetric.findMany({
    where: {
      assetId: "384749345696454",
    },
    orderBy: { date: "asc" },
  });

  // Group metrics by date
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