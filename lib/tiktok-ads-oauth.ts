import { decryptTikTokToken } from "@/lib/tiktok-ads";

export const TIKTOK_STATE_COOKIE = "tiktok_ads_oauth_state";
export const TIKTOK_PENDING_COOKIE = "tiktok_ads_oauth_pending";
export const tikTokCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: 10 * 60,
};

export function tikTokAppCredentials() {
  const appId = process.env.TIKTOK_APP_ID?.trim();
  const secret = process.env.TIKTOK_APP_SECRET?.trim();
  const redirectUri = process.env.TIKTOK_REDIRECT_URI?.trim();
  if (!appId || !secret || !redirectUri || !process.env.TIKTOK_TOKEN_ENCRYPTION_KEY) {
    throw new Error("TikTok app credentials, redirect URL, and token encryption key must be configured.");
  }
  return { appId, secret, redirectUri };
}

export type TikTokPending = { clientId: string; userId: string; token: string; expiresAt: number };

export function readTikTokPending(value: string): TikTokPending {
  const pending = JSON.parse(decryptTikTokToken(value)) as TikTokPending;
  if (!pending.clientId || !pending.userId || !pending.token || pending.expiresAt < Date.now()) {
    throw new Error("TikTok authorization expired. Please connect again.");
  }
  return pending;
}
