import { PrismaClient } from "@prisma/client";
import { getInstagramFromPage } from "@/lib/meta/facebook";

const prisma = new PrismaClient();

export async function POST(req: Request) {
  try {
    const { pendingId, pageId } = await req.json();

    if (!pendingId || !pageId) {
      return Response.json(
        { error: "pendingId and pageId are required" },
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

    const pages = JSON.parse(pending.pagesJson);
    const selectedPage = pages.find((p: any) => p.id === pageId);

    if (!selectedPage) {
      return Response.json(
        { error: "Selected page not found" },
        { status: 404 }
      );
    }

    // Save or replace Facebook asset for this client
    const existingFacebookAsset = await prisma.clientAsset.findFirst({
      where: {
        clientId: pending.clientId,
        platform: "facebook",
      },
    });

    if (existingFacebookAsset) {
      await prisma.clientAsset.update({
        where: { id: existingFacebookAsset.id },
        data: {
          assetId: selectedPage.id,
          assetName: selectedPage.name,
        },
      });
    } else {
      await prisma.clientAsset.create({
        data: {
          clientId: pending.clientId,
          platform: "facebook",
          assetId: selectedPage.id,
          assetName: selectedPage.name,
        },
      });
    }

    await prisma.metaToken.upsert({
  where: {
    assetId: selectedPage.id,
  },
  update: {
    pageToken: selectedPage.access_token,
    userToken: pending.userToken,
    lastRefreshed: new Date(),
  },
  create: {
    assetId: selectedPage.id,
    pageToken: selectedPage.access_token,
    userToken: pending.userToken,
    lastRefreshed: new Date(),
  },
});
    

    // Save or replace linked Instagram asset for this client
    try {
      const igData = await getInstagramFromPage(
        selectedPage.id,
        selectedPage.access_token
      );

      if (igData?.instagram_business_account) {
        const ig = igData.instagram_business_account;

        const existingInstagramAsset = await prisma.clientAsset.findFirst({
          where: {
            clientId: pending.clientId,
            platform: "instagram",
          },
        });

        
      if (existingInstagramAsset) {
  await prisma.clientAsset.update({
    where: { id: existingInstagramAsset.id },
    data: {
      assetId: ig.id,
      assetName: ig.username || "Instagram",
    },
  });
} else {
  await prisma.clientAsset.create({
    data: {
      clientId: pending.clientId,
      platform: "instagram",
      assetId: ig.id,
      assetName: ig.username || "Instagram",
    },
  });
}

await prisma.metaToken.upsert({
  where: {
    assetId: ig.id,
  },
  update: {
    pageToken: selectedPage.access_token,
    userToken: pending.userToken,
    lastRefreshed: new Date(),
  },
  create: {
    assetId: ig.id,
    pageToken: selectedPage.access_token,
    userToken: pending.userToken,
    lastRefreshed: new Date(),
  },
});
      }
      
    } catch (err) {
      console.error("IG fetch failed:", err);
    }

    
    
    await prisma.pendingMetaConnection.delete({
      where: { id: pendingId },
    });

    return Response.json({ success: true });
  } catch (error) {
    return Response.json(
      {
        error: error instanceof Error ? error.message : "Failed to confirm page",
      },
      { status: 500 }
    );
  }
}