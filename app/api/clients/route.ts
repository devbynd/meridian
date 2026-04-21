import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

export async function GET() {
  const clients = await prisma.client.findMany({
    where: { status: "active" },
    include: { assets: true },
    orderBy: { createdAt: "desc" },
  });

  return Response.json({ clients });
}

export async function POST(request: Request) {
  const body = await request.json();

  const {
    name,
    facebookPageId,
    facebookPageName,
    instagramBusinessId,
    instagramAssetName,
  } = body;

  if (!name) {
    return Response.json(
      { error: "Client name is required" },
      { status: 400 }
    );
  }

  const assetCreates = [];

  if (facebookPageId) {
    assetCreates.push({
      platform: "facebook",
      assetId: facebookPageId,
      assetName: facebookPageName || name,
    });
  }

  if (instagramBusinessId) {
    assetCreates.push({
      platform: "instagram",
      assetId: instagramBusinessId,
      assetName: instagramAssetName || name,
    });
  }

  const client = await prisma.client.create({
    data: {
      name,
      status: "active",
      assets: {
        create: assetCreates,
      },
    },
    include: { assets: true },
  });

  return Response.json({ client });
}