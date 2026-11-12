import { prisma } from "@/lib/prisma";
import { canAccessClient, getCurrentUser } from "@/lib/auth/permissions";
import { encryptTikTokToken } from "@/lib/tiktok-ads";
import { after } from "next/server";
import { autoSyncTikTokAccount } from "@/lib/tiktok-ads-auto-sync";

export const maxDuration = 60;



async function authorize(clientId: string) {
  const user = await getCurrentUser();
  return Boolean(user && (await canAccessClient(clientId)));
}

export async function GET(request: Request) {
  const clientId = new URL(request.url).searchParams.get("clientId") || "";
  if (!clientId) return Response.json({ error: "clientId is required" }, { status: 400 });
  if (!(await authorize(clientId))) return Response.json({ error: "Forbidden" }, { status: 403 });

  const account = await prisma.tikTokAdsAccount.findFirst({
    where: { clientId },
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      advertiserId: true,
      advertiserName: true,
      connectionMode: true,
      currencyCode: true,
      timeZone: true,
      status: true,
      tokenExpiresAt: true,
      lastSyncedAt: true,
      createdAt: true,
      updatedAt: true,
      encryptedToken: true,
    },
  });
  return Response.json({
    connected: Boolean(account && account.status === "active"),
    account: account
      ? {
          ...account,
          encryptedToken: undefined,
          hasStoredToken: Boolean(account.encryptedToken),
        }
      : null,
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const clientId = typeof body.clientId === "string" ? body.clientId.trim() : "";
    const advertiserId =
      typeof body.advertiserId === "string" ? body.advertiserId.replace(/\D/g, "") : "";
    const accessToken =
      typeof body.accessToken === "string" ? body.accessToken.trim() : "";

    if (!clientId || !advertiserId) {
      return Response.json(
        { error: "clientId and advertiserId are required" },
        { status: 400 },
      );
    }
    if (!(await authorize(clientId))) return Response.json({ error: "Forbidden" }, { status: 403 });

    const existingAccount = await prisma.tikTokAdsAccount.findUnique({
      where: { clientId_advertiserId: { clientId, advertiserId } },
      select: { encryptedToken: true },
    });

    if (!accessToken && !existingAccount?.encryptedToken) {
      return Response.json(
        { error: "TikTok API access token is required for this advertiser." },
        { status: 400 },
      );
    }

    const account = await prisma.$transaction(async (tx) => {
      await tx.tikTokAdsAccount.updateMany({
        where: { clientId, status: "active", NOT: { advertiserId } },
        data: { status: "inactive" },
      });
      return tx.tikTokAdsAccount.upsert({
        where: { clientId_advertiserId: { clientId, advertiserId } },
        update: {
          ...(accessToken ? { encryptedToken: encryptTikTokToken(accessToken) } : {}),
          advertiserName: body.advertiserName?.trim() || null,
          connectionMode: "api",
          status: "active",
        },
        create: {
          clientId,
          advertiserId,
          advertiserName: body.advertiserName?.trim() || null,
          encryptedToken: encryptTikTokToken(accessToken),
          connectionMode: "api",
        },
        select: {
          id: true,
          advertiserId: true,
          advertiserName: true,
          status: true,
        },
      });
    });
    after(async () => {
      try { await autoSyncTikTokAccount(account.id); }
      catch (error) { console.error("TikTok initial sync failed:", error instanceof Error ? error.message : "Unknown error"); }
    });
    return Response.json({ account, message: "TikTok Ads account connected. Data sync has started." });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Failed to save TikTok Ads account" },
      { status: 500 },
    );
  }
}

export async function DELETE(request: Request) {
  const clientId = new URL(request.url).searchParams.get("clientId") || "";
  if (!clientId) return Response.json({ error: "clientId is required" }, { status: 400 });
  if (!(await authorize(clientId))) return Response.json({ error: "Forbidden" }, { status: 403 });
  await prisma.tikTokAdsAccount.updateMany({
    where: { clientId, status: "active" },
    data: { status: "disconnected" },
  });
  return Response.json({ success: true });
}
