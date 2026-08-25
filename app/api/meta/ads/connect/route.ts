import { NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";
import { canAccessClient, getCurrentUser } from "@/lib/auth/permissions";

const prisma = new PrismaClient();

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { clientId, adAccountId, adAccountName } = await request.json();

    if (!clientId || !adAccountId) {
      return NextResponse.json(
        { error: "clientId and adAccountId are required" },
        { status: 400 }
      );
    }

    const allowed = await canAccessClient(clientId);
    if (!allowed) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const formattedId = adAccountId.startsWith("act_")
      ? adAccountId
      : `act_${adAccountId}`;

    const asset = await prisma.clientAsset.upsert({
      where: {
        // if you don't have a unique constraint on clientId+platform, use findFirst+create/update instead
        id: (await prisma.clientAsset.findFirst({
          where: { clientId, platform: "ads" },
        }))?.id || "new",
      },
      update: {
        assetId: formattedId,
        assetName: adAccountName || "Ad Account",
        status: "active",
      },
      create: {
        clientId,
        platform: "ads",
        assetId: formattedId,
        assetName: adAccountName || "Ad Account",
        status: "active",
      },
    });

    return NextResponse.json({ success: true, asset });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to connect ad account" },
      { status: 500 }
    );
  }
}
export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const clientId = searchParams.get("clientId");

    if (!clientId) {
      return NextResponse.json({ error: "clientId is required" }, { status: 400 });
    }

    const allowed = await canAccessClient(clientId);
    if (!allowed) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const asset = await prisma.clientAsset.findFirst({
      where: { clientId, platform: "ads" },
      orderBy: { updatedAt: "desc" },
    });

    return NextResponse.json({ asset: asset || null });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to load ad account" },
      { status: 500 }
    );
  }
}
