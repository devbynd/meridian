import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { canAccessClient, getCurrentUser } from "@/lib/auth/permissions";
import { TIKTOK_STATE_COOKIE, tikTokAppCredentials, tikTokCookieOptions } from "@/lib/tiktok-ads-oauth";

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user?.id) return Response.json({ error: "Unauthorized" }, { status: 401 });
    const clientId = new URL(request.url).searchParams.get("clientId")?.trim() || "";
    if (!clientId || !(await canAccessClient(clientId))) return Response.json({ error: "Select an accessible client." }, { status: 403 });
    const { appId, redirectUri } = tikTokAppCredentials();
    const state = randomBytes(32).toString("base64url");
    const url = new URL("https://business-api.tiktok.com/portal/auth");
    url.search = new URLSearchParams({ app_id: appId, redirect_uri: redirectUri, state }).toString();
    const response = NextResponse.redirect(url);
    response.cookies.set(TIKTOK_STATE_COOKIE, Buffer.from(JSON.stringify({ state, clientId, userId: user.id })).toString("base64url"), tikTokCookieOptions);
    return response;
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Unable to start TikTok authorization." }, { status: 500 });
  }
}
