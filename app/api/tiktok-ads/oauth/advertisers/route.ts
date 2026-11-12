import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { after } from "next/server";
import { canAccessClient, getCurrentUser } from "@/lib/auth/permissions";
import { prisma } from "@/lib/prisma";
import { encryptTikTokToken, tikTokRequest } from "@/lib/tiktok-ads";
import { readTikTokPending, TIKTOK_PENDING_COOKIE, tikTokAppCredentials, tikTokCookieOptions } from "@/lib/tiktok-ads-oauth";
import { autoSyncTikTokAccount } from "@/lib/tiktok-ads-auto-sync";

export const maxDuration = 60;

async function authorizedAccounts() {
  const user = await getCurrentUser();
  const value = (await cookies()).get(TIKTOK_PENDING_COOKIE)?.value;
  if (!user?.id || !value) throw new Error("TikTok authorization expired. Please connect again.");
  const pending = readTikTokPending(value);
  if (pending.userId !== user.id || !(await canAccessClient(pending.clientId))) throw new Error("You cannot access this TikTok authorization.");
  const { appId, secret } = tikTokAppCredentials();
  const data = await tikTokRequest<{ list?: Array<{ advertiser_id: string; advertiser_name?: string }> }>("/oauth2/advertiser/get/", pending.token, { app_id: appId, secret });
  return { pending, advertisers: (data.list || []).map((item) => ({ id: String(item.advertiser_id), name: item.advertiser_name || "" })) };
}

export async function GET() {
  try {
    const { advertisers } = await authorizedAccounts();
    return Response.json({ advertisers });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Unable to load TikTok accounts." }, { status: 400 });
  }
}

export async function POST(request: Request) {
  try {
    const { pending, advertisers } = await authorizedAccounts();
    const body = await request.json();
    if (body.clientId !== pending.clientId) return Response.json({ error: "The selected client changed. Connect again." }, { status: 400 });
    const selected = advertisers.find((item) => item.id === body.advertiserId);
    if (!selected) return Response.json({ error: "Select an authorized advertiser account." }, { status: 400 });
    const encryptedToken = encryptTikTokToken(pending.token);
    const account = await prisma.$transaction(async (tx) => {
      await tx.tikTokAdsAccount.updateMany({ where: { clientId: pending.clientId, status: "active", NOT: { advertiserId: selected.id } }, data: { status: "inactive" } });
      return tx.tikTokAdsAccount.upsert({
        where: { clientId_advertiserId: { clientId: pending.clientId, advertiserId: selected.id } },
        create: { clientId: pending.clientId, advertiserId: selected.id, advertiserName: selected.name || null, encryptedToken, connectionMode: "api", status: "active" },
        update: { advertiserName: selected.name || null, encryptedToken, connectionMode: "api", status: "active", tokenExpiresAt: null },
        select: { id: true, advertiserId: true, advertiserName: true, status: true, createdAt: true },
      });
    });
    const response = NextResponse.json({ account });
    response.cookies.set(TIKTOK_PENDING_COOKIE, "", { ...tikTokCookieOptions, maxAge: 0 });
    after(async () => {
      try { await autoSyncTikTokAccount(account.id); }
      catch (error) { console.error("TikTok initial sync failed:", error instanceof Error ? error.message : "Unknown error"); }
    });
    return response;
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Unable to connect TikTok account." }, { status: 400 });
  }
}
