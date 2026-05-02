import { PrismaClient } from "@prisma/client";
import { canAccessClient, getCurrentUser } from "@/lib/auth/permissions";

const prisma = new PrismaClient();

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const start = searchParams.get("start");
    const end = searchParams.get("end");
    const platform = searchParams.get("platform") || "facebook";
    const clientId = searchParams.get("clientId");

    if (!clientId) {
      return Response.json({ metrics: [], error: "clientId is required" }, { status: 400 });
    }

    const allowed = await canAccessClient(clientId);

    if (!allowed) {
      return Response.json({ metrics: [], error: "Forbidden" }, { status: 403 });
    }

    const asset = await prisma.clientAsset.findFirst({
      where: { clientId, platform },
    });

    if (!asset) {
      return Response.json(
        { metrics: [], error: `No ${platform} asset connected for this client` },
        { status: 404 }
      );
    }

    const where: any = { assetId: asset.assetId };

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

      if (!grouped[date]) grouped[date] = { date };

      grouped[date][metric.metricName] = metric.value;
    }

    return Response.json({
      metrics: Object.values(grouped),
    });
  } catch (error) {
    console.error("METRICS API ERROR:", error);

    return Response.json(
      {
        metrics: [],
        error: error instanceof Error ? error.message : "Failed to load metrics",
      },
      { status: 500 }
    );
  }
}