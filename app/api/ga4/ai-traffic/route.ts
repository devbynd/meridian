import { PrismaClient } from "@prisma/client";
import { canAccessClient, getCurrentUser } from "@/lib/auth/permissions";

const prisma = new PrismaClient();

const AI_SOURCES = [
  "chatgpt",
  "openai",
  "perplexity",
  "gemini",
  "bard",
  "claude",
  "copilot",
  "bing",
  "you.com",
  "poe",
];

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);

    const clientId = searchParams.get("clientId");
    const start = searchParams.get("start");
    const end = searchParams.get("end");

    if (!clientId) {
      return Response.json(
        { error: "clientId is required" },
        { status: 400 }
      );
    }

    const allowed = await canAccessClient(clientId);

    if (!allowed) {
      return Response.json(
        { error: "Forbidden" },
        { status: 403 }
      );
    }

    const gaProperty = await prisma.gaProperty.findFirst({
      where: {
        clientId,
        status: "active",
      },
    });

    if (!gaProperty) {
      return Response.json(
        { error: "GA4 property not found" },
        { status: 404 }
      );
    }

    const metrics = await prisma.gaDailyMetric.findMany({
      where: {
        gaPropertyId: gaProperty.id,
        ...(start &&
          end && {
            date: {
              gte: new Date(start),
              lte: new Date(`${end}T23:59:59.999Z`),
            },
          }),
      },
      orderBy: {
        date: "asc",
      },
    });

    const aiMetrics = metrics.filter(metric =>
      AI_SOURCES.some(source =>
        metric.source?.toLowerCase().includes(source)
      )
    );

    return Response.json({
      success: true,
      metrics: aiMetrics,
    });

  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to load AI traffic",
      },
      { status: 500 }
    );
  }
}