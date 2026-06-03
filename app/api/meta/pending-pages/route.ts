import { PrismaClient } from "@prisma/client";
import { getInstagramFromPage } from "@/lib/meta/facebook";

const prisma = new PrismaClient();

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const pendingId = searchParams.get("pending");

  if (!pendingId) {
    return Response.json({ error: "pending id is required" }, { status: 400 });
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

  const assets = [];

  for (const page of pages) {
    assets.push({
      id: `facebook:${page.id}`,
      platform: "facebook",
      assetId: page.id,
      assetName: page.name,
      pageId: page.id,
      pageName: page.name,
    });

    try {
      const igData = await getInstagramFromPage(page.id, page.access_token);

      if (igData?.instagram_business_account) {
        const ig = igData.instagram_business_account;

        assets.push({
          id: `instagram:${ig.id}`,
          platform: "instagram",
          assetId: ig.id,
          assetName: ig.username || "Instagram",
          pageId: page.id,
          pageName: page.name,
        });
      }
    } catch {
    }
  }

  return Response.json({
    clientId: pending.clientId,
    assets,
  });
}