import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const BASE_URL = "https://graph.facebook.com/v25.0";

export async function getPageToken(assetId: string): Promise<string | null> {
  // First check database for stored token
  const stored = await prisma.metaToken.findUnique({
    where: { assetId },
  });

  if (stored) {
    // Check if token is still valid (not expired)
    if (!stored.expiresAt || stored.expiresAt > new Date()) {
      return stored.pageToken;
    }
  }

  // Fall back to env variable
  return process.env.META_PAGE_ACCESS_TOKEN || null;
}

export async function storePageToken(
  assetId: string,
  pageToken: string,
  userToken?: string,
  expiresIn?: number
) {
  const expiresAt = expiresIn
    ? new Date(Date.now() + expiresIn * 1000)
    : null;

  await prisma.metaToken.upsert({
    where: { assetId },
    update: {
      pageToken,
      userToken,
      expiresAt,
      lastRefreshed: new Date(),
    },
    create: {
      assetId,
      pageToken,
      userToken,
      expiresAt,
    },
  });
}

export async function refreshPageToken(assetId: string): Promise<string | null> {
  const stored = await prisma.metaToken.findUnique({
    where: { assetId },
  });

  if (!stored?.userToken) {
    console.log("No user token stored, cannot refresh");
    return null;
  }

  try {
    // Get long lived token
    const longLivedRes = await fetch(
      `${BASE_URL}/oauth/access_token?grant_type=fb_exchange_token&client_id=${process.env.META_APP_ID}&client_secret=${process.env.META_APP_SECRET}&fb_exchange_token=${stored.userToken}`
    );
    const longLivedData = await longLivedRes.json();

    if (longLivedData.error) throw new Error(longLivedData.error.message);

    // Get page token from long lived token
    const pageTokenRes = await fetch(
      `${BASE_URL}/${assetId}?fields=access_token&access_token=${longLivedData.access_token}`
    );
    const pageTokenData = await pageTokenRes.json();

    if (pageTokenData.error) throw new Error(pageTokenData.error.message);

    // Store the new token
    await storePageToken(
      assetId,
      pageTokenData.access_token,
      longLivedData.access_token,
      longLivedData.expires_in
    );

    console.log("Token refreshed successfully!");
    return pageTokenData.access_token;

  } catch (err: any) {
    console.error("Token refresh error:", err.message);
    return null;
  }
}