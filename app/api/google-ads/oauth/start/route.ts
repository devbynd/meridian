import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { canAccessClient, getCurrentUser } from "@/lib/auth/permissions";
import {
  GOOGLE_ADS_OAUTH_STATE_COOKIE,
  GOOGLE_ADS_SCOPE,
  googleAdsOAuthAppCredentials,
  googleAdsRedirectUri,
} from "@/lib/google-ads-oauth";

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const clientId = searchParams.get("clientId")?.trim() || "";
    const reconnect = searchParams.get("reconnect") === "1";

    if (!clientId) {
      return Response.json({ error: "clientId is required" }, { status: 400 });
    }

    if (!(await canAccessClient(clientId))) {
      return Response.json({ error: "Forbidden" }, { status: 403 });
    }

    const userId = typeof user.id === "string" ? user.id : "";

    if (!userId) {
      return Response.json(
        { error: "The current user session is missing an ID." },
        { status: 400 },
      );
    }

    const { clientId: oauthClientId } = googleAdsOAuthAppCredentials();
    const state = randomBytes(32).toString("base64url");
    const statePayload = Buffer.from(
      JSON.stringify({ state, clientId, userId, reconnect }),
    ).toString("base64url");
    const authorizationUrl = new URL(
      "https://accounts.google.com/o/oauth2/v2/auth",
    );
    authorizationUrl.search = new URLSearchParams({
      client_id: oauthClientId,
      redirect_uri: googleAdsRedirectUri(request),
      response_type: "code",
      scope: `${GOOGLE_ADS_SCOPE} openid email`,
      access_type: "offline",
      prompt: reconnect ? "select_account consent" : "consent",
      include_granted_scopes: "true",
      state,
    }).toString();

    const response = NextResponse.redirect(authorizationUrl);
    response.cookies.set(GOOGLE_ADS_OAUTH_STATE_COOKIE, statePayload, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 10 * 60,
    });

    return response;
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to start Google Ads authorization.",
      },
      { status: 500 },
    );
  }
}
