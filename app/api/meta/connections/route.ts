import { PrismaClient } from "@prisma/client";
import { canAccessClient, getCurrentUser } from "@/lib/auth/permissions";

const prisma = new PrismaClient();

type MetaConnection = {
  clientId: string;
  platform: string;
  assetId: string;
  status: string;
};

const RECONNECT_REQUIRED = "reconnect_required";
const EXPIRING_SOON = "expiring_soon";
const CONNECTED = "connected";

async function findMetaToken(connection: MetaConnection) {
  const directToken = await prisma.metaToken.findUnique({
    where: { assetId: connection.assetId },
    select: { expiresAt: true, lastRefreshed: true },
  });

  if (directToken) return directToken;

  if (connection.platform !== "instagram" && connection.platform !== "ads") {
    return null;
  }

  const facebookAsset = await prisma.clientAsset.findFirst({
    where: {
      clientId: connection.clientId,
      platform: "facebook",
      status: "active",
    },
    orderBy: { createdAt: "desc" },
    select: { assetId: true },
  });

  if (!facebookAsset) return null;

  return prisma.metaToken.findUnique({
    where: { assetId: facebookAsset.assetId },
    select: { expiresAt: true, lastRefreshed: true },
  });
}

async function metaCredentialHealth(connection: MetaConnection) {
  if (connection.status !== "active") {
    return {
      credentialStatus: CONNECTED,
      reconnectReason: null,
      tokenExpiresAt: null,
      tokenLastRefreshed: null,
    };
  }

  const token = await findMetaToken(connection);

  if (!token) {
    return {
      credentialStatus: RECONNECT_REQUIRED,
      reconnectReason:
        "Meta authorization is missing. Reconnect this asset before syncing.",
      tokenExpiresAt: null,
      tokenLastRefreshed: null,
    };
  }

  if (token.expiresAt && token.expiresAt <= new Date()) {
    return {
      credentialStatus: RECONNECT_REQUIRED,
      reconnectReason:
        "Meta authorization has expired. Reconnect this asset before syncing.",
      tokenExpiresAt: token.expiresAt,
      tokenLastRefreshed: token.lastRefreshed,
    };
  }

  const daysUntilExpiry = token.expiresAt
    ? (token.expiresAt.getTime() - Date.now()) / (1000 * 60 * 60 * 24)
    : null;

  return {
    credentialStatus:
      daysUntilExpiry !== null && daysUntilExpiry < 7
        ? EXPIRING_SOON
        : CONNECTED,
    reconnectReason:
      daysUntilExpiry !== null && daysUntilExpiry < 7
        ? "Meta authorization expires soon. Sync will try to refresh it automatically."
        : null,
    tokenExpiresAt: token.expiresAt,
    tokenLastRefreshed: token.lastRefreshed,
  };
}

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return Response.json(
        { connections: [], error: "Unauthorized" },
        { status: 401 },
      );
    }

    const { searchParams } = new URL(request.url);
    const clientId = searchParams.get("clientId");

    if (!clientId) {
      return Response.json(
        { connections: [], error: "clientId is required" },
        { status: 400 },
      );
    }

    const allowed = await canAccessClient(clientId);

    if (!allowed) {
      return Response.json(
        { connections: [], error: "Forbidden" },
        { status: 403 },
      );
    }

    const connections = await prisma.clientAsset.findMany({
      where: { clientId },
      select: {
        id: true,
        clientId: true,
        platform: true,
        assetId: true,
        assetName: true,
        status: true,
        createdAt: true,
        updatedAt: true,
        latestSync: true,
      },
      orderBy: { createdAt: "desc" },
    });

    const connectionsWithHealth = await Promise.all(
      connections.map(async (connection) => ({
        ...connection,
        ...(await metaCredentialHealth(connection)),
      })),
    );

    return Response.json({ connections: connectionsWithHealth });
  } catch (error) {
    console.error("Failed to load connected assets:", error);
    return Response.json(
      { connections: [], error: "Failed to load connected assets" },
      { status: 500 },
    );
  }
}
