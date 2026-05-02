import { PrismaClient } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth/permissions";

const prisma = new PrismaClient();

export async function GET() {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    // ADMIN → see all logs
    if (user.role === "admin") {
      const logs = await prisma.syncLog.findMany({
        orderBy: { startedAt: "desc" },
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
    }

    // USER → only logs for assigned clients
    const assignedClients = await prisma.user.findUnique({
      where: { id: user.id },
      include: {
        clients: true,
      },
    });

    const clientIds = assignedClients?.clients.map((c) => c.id) || [];

    const logs = await prisma.syncLog.findMany({
      where: {
        asset: {
          clientId: { in: clientIds },
        },
      },
      orderBy: { startedAt: "desc" },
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
        error:
          error instanceof Error
            ? error.message
            : "Failed to load sync logs",
      },
      { status: 500 }
    );
  }
}