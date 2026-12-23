import { prisma } from "@/lib/prisma";
import { decryptTikTokToken, encryptTikTokToken, TIKTOK_API_BASE } from "@/lib/tiktok-ads";

export const TIKTOK_ORGANIC_SCOPES = "user.info.basic,user.insights,video.list,video.insights";

export function tiktokOrganicConfig() {
  const appId = process.env.TIKTOK_APP_ID?.trim();
  const secret = process.env.TIKTOK_APP_SECRET?.trim();
  const redirectUri = process.env.TIKTOK_ORGANIC_REDIRECT_URI?.trim();
  if (!appId || !secret || !redirectUri || !process.env.TIKTOK_TOKEN_ENCRYPTION_KEY?.trim()) return null;
  try {
    const url = new URL(redirectUri);
    if (url.protocol === "https:" && url.pathname === "/api/tiktok/oauth/callback" &&
        !url.username && !url.password && !url.search && !url.hash) {
      return { appId, secret, redirectUri, origin: url.origin };
    }
  } catch {
    return null;
  }
  return null;
}

export class TikTokOrganicApiError extends Error {
  constructor(readonly status: number, readonly code?: number, readonly requestId?: string) {
    super("TikTok could not complete the request.");
  }
}

export async function organicRequest<T>(path: string, init: RequestInit = {}) {
  const response = await fetch(`${TIKTOK_API_BASE}${path}`, {
    ...init,
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  const payload: { code?: unknown; data?: T; request_id?: unknown } | null =
    await response.json().catch(() => null);
  if (!response.ok || payload?.code !== 0 || !payload.data) {
    const code = typeof payload?.code === "number" ? payload.code : undefined;
    const requestId = typeof payload?.request_id === "string" && /^[a-zA-Z0-9_-]{1,80}$/.test(payload.request_id)
      ? payload.request_id
      : undefined;
    throw new TikTokOrganicApiError(response.status, code, requestId);
  }
  return payload.data;
}

export async function exchangeOrganicToken(grant: { code: string } | { refreshToken: string }) {
  const config = tiktokOrganicConfig();
  if (!config) throw new Error("TikTok organic connection is not configured.");
  const params = "code" in grant
    ? { grant_type: "authorization_code", auth_code: grant.code, redirect_uri: config.redirectUri }
    : { grant_type: "refresh_token", refresh_token: grant.refreshToken };
  const path = "code" in grant ? "token" : "refresh_token";
  const data = await organicRequest<{
    open_id: string; access_token: string; refresh_token: string;
    expires_in: number; refresh_token_expires_in: number; scope?: string;
  }>(`/tt_user/oauth2/${path}/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ client_id: config.appId, client_secret: config.secret, ...params }),
  });
  if (!data.open_id || !data.access_token || !data.refresh_token ||
      !(data.expires_in > 0) || !(data.refresh_token_expires_in > 0)) {
    throw new Error("TikTok did not return a complete connection.");
  }
  return {
    openId: data.open_id,
    accessToken: encryptTikTokToken(data.access_token),
    refreshToken: encryptTikTokToken(data.refresh_token),
    accessExpiresAt: new Date(Date.now() + data.expires_in * 1000),
    refreshExpiresAt: new Date(Date.now() + data.refresh_token_expires_in * 1000),
    scope: data.scope ?? "",
  };
}

export async function getOrganicCredentials(clientId: string) {
  // Serialize refreshes so concurrent dashboard requests cannot rotate the same token twice.
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "TikTokOrganicAccount" WHERE "clientId" = ${clientId} FOR UPDATE`;
    const account = await tx.tikTokOrganicAccount.findUnique({ where: { clientId } });
    if (!account) return null;
    if (account.accessExpiresAt.valueOf() > Date.now() + 60_000) return account;
    if (account.refreshExpiresAt.valueOf() <= Date.now()) return null;
    const refreshed = await exchangeOrganicToken({ refreshToken: decryptTikTokToken(account.refreshToken) });
    if (refreshed.openId !== account.openId) throw new Error("TikTok returned a different account.");
    return tx.tikTokOrganicAccount.update({
      where: { clientId },
      data: { ...refreshed, scope: refreshed.scope || account.scope },
    });
  }, { timeout: 15_000 });
}
