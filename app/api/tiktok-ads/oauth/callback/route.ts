import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { canAccessClient, getCurrentUser } from "@/lib/auth/permissions";
import { encryptTikTokToken, TIKTOK_API_BASE } from "@/lib/tiktok-ads";
import { TIKTOK_PENDING_COOKIE, TIKTOK_STATE_COOKIE, tikTokAppCredentials, tikTokCookieOptions } from "@/lib/tiktok-ads-oauth";

export async function GET(request: Request) {
  let clientId = "";
  try {
    const user = await getCurrentUser();
    const stored = (await cookies()).get(TIKTOK_STATE_COOKIE)?.value;
    if (!user?.id || !stored) throw new Error("TikTok authorization expired. Please connect again.");
    const saved = JSON.parse(Buffer.from(stored, "base64url").toString("utf8")) as { state: string; clientId: string; userId: string };
    const params = new URL(request.url).searchParams;
    if (!saved.state || params.get("state") !== saved.state || saved.userId !== user.id) throw new Error("TikTok authorization state did not match.");
    clientId = saved.clientId;
    if (!clientId || !(await canAccessClient(clientId))) throw new Error("You no longer have access to this client.");
    const code = params.get("auth_code");
    if (!code) throw new Error("TikTok did not return an authorization code. Please try again.");
    const { appId, secret } = tikTokAppCredentials();
    const tokenResponse = await fetch(`${TIKTOK_API_BASE}/oauth2/access_token/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ app_id: appId, secret, auth_code: code }),
      cache: "no-store",
    });
    const data = await tokenResponse.json();
    if (!tokenResponse.ok || data.code !== 0 || typeof data.data?.access_token !== "string") throw new Error(data.message || "TikTok could not complete authorization.");
    const pending = encryptTikTokToken(JSON.stringify({ clientId, userId: user.id, token: data.data.access_token, expiresAt: Date.now() + 600000 }));
    const url = new URL("/dashboard/connections", request.url);
    url.searchParams.set("clientId", clientId);
    url.searchParams.set("tiktokAds", "select");
    const response = NextResponse.redirect(url);
    response.cookies.set(TIKTOK_PENDING_COOKIE, pending, tikTokCookieOptions);
    response.cookies.set(TIKTOK_STATE_COOKIE, "", { ...tikTokCookieOptions, maxAge: 0 });
    return response;
  } catch (error) {
    const url = new URL("/dashboard/connections", request.url);
    if (clientId) url.searchParams.set("clientId", clientId);
    url.searchParams.set("tiktokAds", "error");
    url.searchParams.set("message", error instanceof Error ? error.message.slice(0, 180) : "TikTok authorization failed.");
    const response = NextResponse.redirect(url);
    response.cookies.set(TIKTOK_STATE_COOKIE, "", { ...tikTokCookieOptions, maxAge: 0 });
    return response;
  }
}
