import { NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";
import {
  exchangeCodeForToken,
  getLongLivedToken,
  getPageToken,
} from "@/lib/meta/facebook";
import { getInstagramFromPage } from "@/lib/meta/facebook";

const prisma = new PrismaClient();

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const code = searchParams.get("code");
    const clientId = searchParams.get("state");

    if (!code) {
      return NextResponse.json({ error: "Missing code" }, { status: 400 });
    }

    if (!clientId) {
      return NextResponse.json({ error: "Missing clientId in state" }, { status: 400 });
    }

    const shortTokenData = await exchangeCodeForToken(code);

    if (shortTokenData?.error) {
      return NextResponse.json(
        {
          step: "exchangeCodeForToken",
          error: shortTokenData.error.message || shortTokenData.error,
        },
        { status: 500 }
      );
    }

    const longTokenData = await getLongLivedToken(shortTokenData.access_token);

    if (longTokenData?.error) {
      return NextResponse.json(
        {
          step: "getLongLivedToken",
          error: longTokenData.error.message || longTokenData.error,
        },
        { status: 500 }
      );
    }

    const userAccessToken = longTokenData.access_token;
    const pages = await getPageToken(userAccessToken);

    if (!pages?.data?.length) {
      return NextResponse.json(
        { error: "No pages found for this Facebook account" },
        { status: 404 }
      );
    }

    // For now, use the first accessible page
    const page = pages.data[0];

    // STEP: Get linked Instagram account
const igData = await getInstagramFromPage(page.id, page.access_token);
console.log("IG DATA:", JSON.stringify(igData, null, 2));

const igAccount = igData?.instagram_business_account;

if (igAccount?.id) {
  console.log("IG FOUND:", igAccount.id);

  try {
    const existingInstagramAsset = await prisma.clientAsset.findFirst({
      where: {
        clientId,
        platform: "instagram",
      },
    });

    if (existingInstagramAsset) {
      await prisma.clientAsset.update({
        where: {
          id: existingInstagramAsset.id,
        },
        data: {
          assetId: igAccount.id,
          assetName: igAccount.username || "Instagram",
        },
      });
    } else {
      await prisma.clientAsset.create({
        data: {
          clientId,
          platform: "instagram",
          assetId: igAccount.id,
          assetName: igAccount.username || "Instagram",
        },
      });
    }

    console.log("IG SAVED SUCCESSFULLY");
  } catch (err) {
    console.error("IG SAVE ERROR:", err);
  }
} else {
  console.log("NO IG ACCOUNT LINKED");
}

 const existingFacebookAsset = await prisma.clientAsset.findFirst({
  where: {
    clientId,
    platform: "facebook",
  },
});

if (existingFacebookAsset) {
  await prisma.clientAsset.update({
    where: {
      id: existingFacebookAsset.id,
    },
    data: {
      assetId: page.id,
      assetName: page.name,
    },
  });
} else {
  await prisma.clientAsset.create({
    data: {
      clientId,
      platform: "facebook",
      assetId: page.id,
      assetName: page.name,
    },
  });
}

    await prisma.metaToken.upsert({
      where: {
        assetId: page.id,
      },
      update: {
        pageToken: page.access_token,
        userToken: userAccessToken,
        lastRefreshed: new Date(),
      },
      create: {
        assetId: page.id,
        pageToken: page.access_token,
        userToken: userAccessToken,
        lastRefreshed: new Date(),
      },
    });

    return NextResponse.redirect(
      new URL(`/dashboard/clients?connected=facebook&clientId=${clientId}`, req.url)
    );
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Facebook connection failed",
      },
      { status: 500 }
    );
  }
}