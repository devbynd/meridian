import { PrismaClient } from "@prisma/client";
import { canAccessClient, getCurrentUser } from "@/lib/auth/permissions";

const prisma = new PrismaClient();

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return Response.json(
        { logs: [], error: "Unauthorized" },
        { status: 401 },
      );
    }

    const { searchParams } = new URL(request.url);
    const clientId = searchParams.get("clientId");

    if (!clientId) {
      return Response.json(
        { logs: [], error: "clientId is required" },
        { status: 400 },
      );
    }

    const allowed = await canAccessClient(clientId);

    if (!allowed) {
      return Response.json(
        { logs: [], error: "Forbidden" },
        { status: 403 },
      );
    }

    const logs = await prisma.syncLog.findMany({
      where: {
        asset: {
          clientId,
        },
      },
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
        clientId: log.asset.clientId,
        status: log.status,
        message: log.message,
        startedAt: log.startedAt,
        finishedAt: log.finishedAt,
        platform: log.asset.platform || "Unknown",
        assetName: log.asset.assetName || "Unknown asset",
        clientName: log.asset.client.name || "Unknown client",
      })),
    });
  } catch (error) {
    console.error("Failed to load sync logs:", error);
    return Response.json(
      {
        logs: [],
        error: "Failed to load sync logs",
      },
      { status: 500 },
    );
  }
}