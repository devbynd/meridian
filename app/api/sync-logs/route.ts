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

    const [metaLogs, ga4Logs, googleLogs, tiktokLogs] = await Promise.all([
      prisma.syncLog.findMany({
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
      }),
      prisma.gaSyncLog.findMany({
        where: {
          gaProperty: {
            clientId,
          },
        },
        orderBy: {
          startedAt: "desc",
        },
        take: 50,
        include: {
          gaProperty: {
            include: {
              client: true,
            },
          },
        },
      }),
      prisma.googleAdsSyncLog.findMany({
        where: {
          googleAdsAccount: {
            clientId,
          },
        },
        orderBy: {
          startedAt: "desc",
        },
        take: 50,
        include: {
          googleAdsAccount: {
            include: {
              client: true,
            },
          },
        },
      }),
      prisma.tikTokAdsSyncLog.findMany({
        where: {
          tiktokAdsAccount: {
            clientId,
          },
        },
        orderBy: {
          startedAt: "desc",
        },
        take: 50,
        include: {
          tiktokAdsAccount: {
            include: {
              client: true,
            },
          },
        },
      }),
    ]);

    const logs = [
      ...metaLogs.map((log) => ({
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
      ...ga4Logs.map((log) => ({
        id: log.id,
        clientId: log.gaProperty.clientId,
        status: log.status,
        message: log.message,
        startedAt: log.startedAt,
        finishedAt: log.finishedAt,
        platform: "ga4",
        assetName:
          log.gaProperty.propertyName || `GA4 ${log.gaProperty.propertyId}`,
        clientName: log.gaProperty.client.name || "Unknown client",
      })),
      ...googleLogs.map((log) => ({
        id: log.id,
        clientId: log.googleAdsAccount.clientId,
        status: log.status,
        message: log.message,
        startedAt: log.startedAt,
        finishedAt: log.finishedAt,
        platform: "google_ads",
        assetName:
          log.googleAdsAccount.accountName ||
          `Google Ads ${log.googleAdsAccount.customerId}`,
        clientName: log.googleAdsAccount.client.name || "Unknown client",
      })),
      ...tiktokLogs.map((log) => ({
        id: log.id,
        clientId: log.tiktokAdsAccount.clientId,
        status: log.status,
        message: log.message,
        startedAt: log.startedAt,
        finishedAt: log.finishedAt,
        platform: "tiktok_ads",
        assetName:
          log.tiktokAdsAccount.advertiserName ||
          `TikTok Ads ${log.tiktokAdsAccount.advertiserId}`,
        clientName: log.tiktokAdsAccount.client.name || "Unknown client",
      })),
    ]
      .sort((left, right) => right.startedAt.getTime() - left.startedAt.getTime())
      .slice(0, 50);

    return Response.json({
      logs,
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
