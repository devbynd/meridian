import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

export async function GET() {
  const clients = await prisma.client.findMany({
    where: { status: "active" },
    include: {
      assets: true,
    },
    orderBy: { createdAt: "desc" },
  });

  const assetIds = clients.flatMap((c) => c.assets.map((a) => a.assetId));

  const tokens = assetIds.length
    ? await prisma.metaToken.findMany({
   where: {
  assetId: {
    in: clients.flatMap((c) => c.assets.map((a) => a.assetId)),
  },
},
      })
    : [];

  const logs = assetIds.length
    ? await prisma.syncLog.findMany({
        where: {
          assetId: { in: assetIds },
        },
        orderBy: {
          startedAt: "desc",
        },
      })
    : [];

  const tokenMap = new Map(tokens.map((t) => [t.assetId, t]));
  const latestLogMap = new Map<string, any>();

  for (const log of logs) {
    if (!latestLogMap.has(log.assetId)) {
      latestLogMap.set(log.assetId, log);
    }
  }

  const hydratedClients = clients.map((client) => ({
    ...client,
    assets: client.assets.map((asset) => ({
      ...asset,
      token: tokenMap.get(asset.assetId) || null,
    latestSync: asset.latestSync || null,
    })),
  }));

  return Response.json({ clients: hydratedClients });
}

export async function POST(request: Request) {
  const body = await request.json();

  const { name } = body;

  if (!name) {
    return Response.json(
      { error: "Client name is required" },
      { status: 400 }
    );
  }

  const client = await prisma.client.create({
    data: {
      name,
      status: "active",
    },
    include: { assets: true },
  });

  return Response.json({ client });
}