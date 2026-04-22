import { NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";
import {
  exchangeCodeForToken,
  getLongLivedToken,
  getPageToken,
} from "@/lib/meta/facebook";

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

    const pending = await prisma.pendingMetaConnection.create({
      data: {
        clientId,
        userToken: userAccessToken,
        pagesJson: JSON.stringify(pages.data),
        expiresAt: new Date(Date.now() + 1000 * 60 * 15),
      },
    });

    return NextResponse.redirect(
      new URL(`/dashboard/clients/connect/select-page?pending=${pending.id}`, req.url)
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