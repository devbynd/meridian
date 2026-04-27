import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

export async function GET() {
  try {
    const logs = await prisma.syncLog.findMany({
      orderBy: {
        startedAt: "desc",
      },
      take: 50,
      include: {
        asset: {
          include: {
            client: true,
          },
        },
      },
    });

    return Response.json({
      logs: logs.map((log) => ({
        id: log.id,
        status: log.status,
        message: log.message,
        startedAt: log.startedAt,
        finishedAt: log.finishedAt,
        platform: log.asset?.platform || "Unknown",
        assetName: log.asset?.assetName || "Unknown asset",
        clientName: log.asset?.client?.name || "Unknown client",
      })),
    });
  } catch (error) {
    return Response.json(
      {
        logs: [],
        error: error instanceof Error ? error.message : "Failed to load sync logs",
      },
      { status: 500 }
    );
  }
}