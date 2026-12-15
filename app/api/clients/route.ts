import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth/permissions";



type TokenStatus = {
  assetId: string;
  expiresAt: Date | null;
  lastRefreshed: Date;
};

// Only token health is sent to the browser. Never include pageToken/userToken.
function hydrateClientsWithTokens(clients: any[], tokens: TokenStatus[]) {
  const tokenMap = new Map(
    tokens.map((token) => [
      token.assetId,
      { expiresAt: token.expiresAt, lastRefreshed: token.lastRefreshed },
    ])
  );

  return clients.map((client) => ({
    ...client,
    assets: client.assets.map((asset: any) => ({
      ...asset,
      token: tokenMap.get(asset.assetId) || null,
      latestSync: asset.latestSync || null,
    })),
  }));
}

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    let clients: any[] = [];

    if (user.role === "admin") {
      clients = await prisma.client.findMany({
        where: { status: new URL(request.url).searchParams.get("includeArchived") === "1"
          ? { in: ["active", "archived"] } : "active" },
        include: { assets: true },
        orderBy: { createdAt: "desc" },
      });
    } else {
      const userWithClients = await prisma.user.findUnique({
        where: { id: user.id },
        include: {
          clients: {
            include: {
              client: {
                include: { assets: true },
              },
            },
          },
        },
      });

      clients =
        userWithClients?.clients
          .map((item) => item.client)
          .filter((client) => client.status === "active") || [];
    }

    const assetIds = clients.flatMap((client) =>
      client.assets.map((asset: any) => asset.assetId)
    );

    const tokens = assetIds.length
      ? await prisma.metaToken.findMany({
          where: {
            assetId: { in: assetIds },
          },
          select: {
            assetId: true,
            expiresAt: true,
            lastRefreshed: true,
          },
        })
      : [];

    return Response.json({
      clients: hydrateClientsWithTokens(clients, tokens),
    });
  } catch (error) {
    return Response.json(
      {
        clients: [],
        error:
          error instanceof Error ? error.message : "Failed to load clients",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { name } = body;

    if (typeof name !== "string" || !name.trim()) {
      return Response.json(
        { error: "Client name is required" },
        { status: 400 }
      );
    }

    const client = await prisma.$transaction(async (tx) => {
      const createdClient = await tx.client.create({
        data: {
          name: name.trim(),
          status: "active",
        },
        include: {
          assets: true,
        },
      });

      if (user.role !== "admin") {
        await tx.userClient.create({
          data: {
            userId: user.id,
            clientId: createdClient.id,
          },
        });
      }

      return createdClient;
    });

    return Response.json({ client }, { status: 201 });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to create client",
      },
      { status: 500 }
    );
  }
}