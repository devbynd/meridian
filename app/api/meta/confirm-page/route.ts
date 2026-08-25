import { PrismaClient } from "@prisma/client";
import { getInstagramFromPage } from "@/lib/meta/facebook";

const prisma = new PrismaClient();

type PendingMetaPage = {
  id: string;
  name: string;
  access_token: string;
};

type AvailableMetaAsset = {
  id: string;
  platform: "facebook" | "instagram";
  assetId: string;
  assetName: string;
  pageId: string;
  pageToken: string;
};

export async function POST(req: Request) {
  try {
    const { pendingId, selectedAssets } = await req.json();

    if (!pendingId || !Array.isArray(selectedAssets) || selectedAssets.length === 0) {
      return Response.json(
        { error: "pendingId and selectedAssets are required" },
        { status: 400 }
      );
    }

    const pending = await prisma.pendingMetaConnection.findUnique({
      where: { id: pendingId },
    });

    if (!pending) {
      return Response.json(
        { error: "Pending connection not found" },
        { status: 404 }
      );
    }

    if (pending.expiresAt < new Date()) {
      return Response.json(
        { error: "Pending connection expired" },
        { status: 410 }
      );
    }

    const pages = JSON.parse(pending.pagesJson) as PendingMetaPage[];

    const availableAssets: AvailableMetaAsset[] = [];

    for (const page of pages) {
      availableAssets.push({
        id: `facebook:${page.id}`,
        platform: "facebook",
        assetId: page.id,
        assetName: page.name,
        pageId: page.id,
        pageToken: page.access_token,
      });

      try {
        const igData = await getInstagramFromPage(page.id, page.access_token);

        if (igData?.instagram_business_account) {
          const ig = igData.instagram_business_account;

          availableAssets.push({
            id: `instagram:${ig.id}`,
            platform: "instagram",
            assetId: ig.id,
            assetName: ig.username || "Instagram",
            pageId: page.id,
            pageToken: page.access_token,
          });
        }
      } catch {
        // Skip Instagram lookup failures safely.
      }
    }

    const assetsToConnect = availableAssets.filter((asset) =>
      selectedAssets.includes(asset.id)
    );

    if (assetsToConnect.length === 0) {
      return Response.json(
        { error: "No valid selected assets found" },
        { status: 400 }
      );
    }

    for (const asset of assetsToConnect) {
      const existingAsset = await prisma.clientAsset.findFirst({
        where: {
          clientId: pending.clientId,
          platform: asset.platform,
          assetId: asset.assetId,
        },
      });

      if (existingAsset) {
        await prisma.clientAsset.update({
          where: { id: existingAsset.id },
          data: {
            assetName: asset.assetName,
            status: "active",
          },
        });
      } else {
        await prisma.clientAsset.create({
          data: {
            clientId: pending.clientId,
            platform: asset.platform,
            assetId: asset.assetId,
            assetName: asset.assetName,
            status: "active",
          },
        });
      }

      const tokenExpiry = new Date();
tokenExpiry.setDate(tokenExpiry.getDate() + 60);
      await prisma.metaToken.upsert({
  where: {
    assetId: asset.assetId,
  },
  update: {
    pageToken: asset.pageToken,
    userToken: pending.userToken,
    expiresAt: tokenExpiry,
    lastRefreshed: new Date(),
  },
  create: {
    assetId: asset.assetId,
    pageToken: asset.pageToken,
    userToken: pending.userToken,
    expiresAt: tokenExpiry,
    lastRefreshed: new Date(),
  },
});
    }

    await prisma.pendingMetaConnection.delete({
      where: { id: pendingId },
    });

    return Response.json({
      success: true,
      connected: assetsToConnect.length,
    });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to confirm assets",
      },
      { status: 500 }
    );
  }
}
