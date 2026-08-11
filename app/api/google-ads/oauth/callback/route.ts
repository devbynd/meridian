import { PrismaClient } from "@prisma/client";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { canAccessClient, getCurrentUser } from "@/lib/auth/permissions";
import {
  GOOGLE_ADS_OAUTH_STATE_COOKIE,
  GOOGLE_ADS_SCOPE,
  googleAdsErrorMessage,
  googleAdsOAuthAppCredentials,
  googleAdsRedirectUri,
} from "@/lib/google-ads-oauth";
import {
  decryptGoogleAdsRefreshToken,
  encryptGoogleAdsRefreshToken,
} from "@/lib/google-ads-token";

const prisma = new PrismaClient();

type OAuthState = {
  state: string;
  clientId: string;
  userId: string;
  reconnect?: boolean;
};

function callbackRedirect(
  request: Request,
  clientId: string,
  status: "connected" | "error",
  message?: string,
) {
  const url = new URL("/dashboard/connections", request.url);

  if (clientId) url.searchParams.set("clientId", clientId);
  url.searchParams.set("googleAds", status);
  if (message) url.searchParams.set("message", message.slice(0, 180));

  const response = NextResponse.redirect(url);
  response.cookies.set(GOOGLE_ADS_OAUTH_STATE_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return response;
}

export async function GET(request: Request) {
  let clientId = "";

  try {
    const user = await getCurrentUser();

    if (!user) {
      return callbackRedirect(
        request,
        "",
        "error",
        "Your app session expired. Sign in and connect again.",
      );
    }

    const cookieStore = await cookies();
    const encodedState = cookieStore.get(GOOGLE_ADS_OAUTH_STATE_COOKIE)?.value;

    if (!encodedState) {
      throw new Error("The Google authorization request expired. Try again.");
    }

    let oauthState: OAuthState;

    try {
      oauthState = JSON.parse(
        Buffer.from(encodedState, "base64url").toString("utf8"),
      ) as OAuthState;
    } catch {
      throw new Error("The Google authorization state is invalid.");
    }

    clientId = oauthState.clientId;
    const userId = typeof user.id === "string" ? user.id : "";
    const url = new URL(request.url);
    const returnedState = url.searchParams.get("state") || "";
    const oauthError = url.searchParams.get("error");

    if (
      !returnedState ||
      returnedState !== oauthState.state ||
      userId !== oauthState.userId
    ) {
      throw new Error("The Google authorization state did not match.");
    }

    if (!(await canAccessClient(clientId))) {
      throw new Error("You no longer have access to the selected client.");
    }

    if (oauthError) {
      throw new Error(
        oauthError === "access_denied"
          ? "Google Ads connection was cancelled."
          : "Google could not authorize this connection.",
      );
    }

    const code = url.searchParams.get("code");

    if (!code) {
      throw new Error("Google did not return an authorization code.");
    }

    const { clientId: oauthClientId, clientSecret } =
      googleAdsOAuthAppCredentials();
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: oauthClientId,
        client_secret: clientSecret,
        redirect_uri: googleAdsRedirectUri(request),
        grant_type: "authorization_code",
      }),
      cache: "no-store",
    });
    const tokenData = await tokenResponse.json();

    if (!tokenResponse.ok || !tokenData.access_token) {
      throw new Error(
        googleAdsErrorMessage(
          tokenData,
          "Google could not complete the authorization.",
        ),
      );
    }

    const grantedScopes =
      typeof tokenData.scope === "string"
        ? tokenData.scope.split(/\s+/).filter(Boolean)
        : [];

    if (grantedScopes.length > 0 && !grantedScopes.includes(GOOGLE_ADS_SCOPE)) {
      throw new Error(
        "Google Ads permission was not granted. Reconnect and approve the requested access.",
      );
    }

    const existingCredential = await prisma.googleAdsCredential.findUnique({
      where: { clientId },
    });

    let encryptedRefreshToken: string | undefined;

    if (tokenData.refresh_token) {
      encryptedRefreshToken = encryptGoogleAdsRefreshToken(
        String(tokenData.refresh_token),
      );
    } else if (existingCredential?.encryptedRefreshToken) {
      if (oauthState.reconnect) {
        const storedRefreshToken = decryptGoogleAdsRefreshToken(
          existingCredential.encryptedRefreshToken,
        );
        const refreshCheckResponse = await fetch(
          "https://oauth2.googleapis.com/token",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/x-www-form-urlencoded",
            },
            body: new URLSearchParams({
              client_id: oauthClientId,
              client_secret: clientSecret,
              refresh_token: storedRefreshToken,
              grant_type: "refresh_token",
            }),
            cache: "no-store",
          },
        );

        if (!refreshCheckResponse.ok) {
          throw new Error(
            "Google did not issue a new long-term authorization. Remove this app from your Google Account permissions, then reconnect Google Ads.",
          );
        }
      }

      encryptedRefreshToken = existingCredential.encryptedRefreshToken;
    }

    if (!encryptedRefreshToken) {
      throw new Error(
        "Google did not provide long-term authorization. Reconnect Google Ads and approve all requested permissions.",
      );
    }

    let googleEmail: string | null = null;
    const userInfoResponse = await fetch(
      "https://openidconnect.googleapis.com/v1/userinfo",
      {
        headers: {
          Authorization: `Bearer ${String(tokenData.access_token)}`,
        },
        cache: "no-store",
      },
    );

    if (userInfoResponse.ok) {
      const userInfo = await userInfoResponse.json();
      googleEmail = typeof userInfo?.email === "string" ? userInfo.email : null;
    }

    await prisma.googleAdsCredential.upsert({
      where: { clientId },
      update: {
        connectedByUserId: userId,
        googleEmail,
        encryptedRefreshToken,
        scopes:
          typeof tokenData.scope === "string"
            ? tokenData.scope
            : existingCredential?.scopes || null,
      },
      create: {
        clientId,
        connectedByUserId: userId,
        googleEmail,
        encryptedRefreshToken,
        scopes: typeof tokenData.scope === "string" ? tokenData.scope : null,
      },
    });

    return callbackRedirect(request, clientId, "connected");
  } catch (error) {
    return callbackRedirect(
      request,
      clientId,
      "error",
      error instanceof Error ? error.message : "Google Ads connection failed.",
    );
  }
}
