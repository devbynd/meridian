import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { canAccessClient, getCurrentUser } from "@/lib/auth/permissions";
import { encryptTikTokToken } from "@/lib/tiktok-ads";
import { TIKTOK_ORGANIC_SCOPES, tiktokOrganicConfig } from "@/lib/tiktok-organic";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  const clientId = new URL(request.url).searchParams.get("clientId");
  if (!user || !clientId || !(await canAccessClient(clientId))) {
    return NextResponse.json({ error: "Access denied" }, { status: 403 });
  }
  const config = tiktokOrganicConfig();
  if (!config || config.origin !== new URL(request.url).origin) {
    return NextResponse.json({ error: "Open Meridian at the hostname registered for the TikTok callback." }, { status: 503 });
  }
  const state = randomBytes(32).toString("base64url");
  const query = new URLSearchParams({
    client_key: config.appId,
    response_type: "code",
    scope: TIKTOK_ORGANIC_SCOPES,
    redirect_uri: config.redirectUri,
    state,
  });
  const response = NextResponse.redirect(`https://www.tiktok.com/v2/auth/authorize/?${query}`);
  response.cookies.set("tiktok_organic_state", encryptTikTokToken(JSON.stringify({
    state, clientId, userId: user.id, expiresAt: Date.now() + 600_000,
  })), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/api/tiktok/oauth", maxAge: 600 });
  return response;
}
