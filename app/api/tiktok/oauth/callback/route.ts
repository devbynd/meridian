import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { canAccessClient, getCurrentUser } from "@/lib/auth/permissions";
import { decryptTikTokToken } from "@/lib/tiktok-ads";
import { exchangeOrganicToken } from "@/lib/tiktok-organic";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  let clientId = "";
  try {
    const user = await getCurrentUser();
    const cookie = (await cookies()).get("tiktok_organic_state")?.value;
    if (!user || !cookie) throw new Error("Your TikTok connection expired. Please try again.");
    const state = JSON.parse(decryptTikTokToken(cookie)) as { state: string; clientId: string; userId: string; expiresAt: number };
    if (!state.state || state.state !== params.get("state") || state.userId !== user.id ||
        !(state.expiresAt > Date.now()) || !(await canAccessClient(state.clientId))) {
      throw new Error("Your TikTok connection could not be verified. Please try again.");
    }
    clientId = state.clientId;
    const code = params.get("code");
    if (!code) throw new Error("TikTok authorization was not completed.");
    const credentials = await exchangeOrganicToken({ code });
    if (!credentials.scope.split(/[\s,]+/).includes("user.insights")) {
      throw new Error("Allow account insights in TikTok to finish connecting.");
    }
    await prisma.tikTokOrganicAccount.upsert({ where: { clientId }, create: { clientId, ...credentials }, update: credentials });
    const url = new URL("/dashboard/connections", request.url);
    url.searchParams.set("clientId", clientId);
    url.searchParams.set("tiktokOrganic", "connected");
    const response = NextResponse.redirect(url);
    response.cookies.set("tiktok_organic_state", "", { path: "/api/tiktok/oauth", maxAge: 0 });
    return response;
  } catch {
    const url = new URL("/dashboard/connections", request.url);
    if (clientId) url.searchParams.set("clientId", clientId);
    url.searchParams.set("tiktokOrganic", "error");
    const response = NextResponse.redirect(url);
    response.cookies.set("tiktok_organic_state", "", { path: "/api/tiktok/oauth", maxAge: 0 });
    return response;
  }
}
