import { PrismaClient } from "@prisma/client";
import { canAccessClient, getCurrentUser } from "@/lib/auth/permissions";
import { decryptGoogleAdsRefreshToken } from "@/lib/google-ads-token";

const prisma = new PrismaClient();

const ACTIVE = "active";
const DISCONNECTED = "disconnected";
const REVOKED = "revoked";
const ACTIVE_CAMPAIGN_STATUSES = ["ACTIVE", "ENABLED", "ENABLE"];

type ConnectionPlatform =
  | "ads"
  | "facebook"
  | "instagram"
  | "google_ads"
  | "tiktok_ads";

type ConnectionAction = "disconnect" | "reconnect";

function platformLabel(platform: string) {
  switch (platform) {
    case "ads":
      return "Meta Ads";
    case "facebook":
      return "Facebook";
    case "instagram":
      return "Instagram";
    case "google_ads":
      return "Google Ads";
    case "tiktok_ads":
      return "TikTok Ads";
    default:
      return platform;
  }
}

function actorLabel(user: Awaited<ReturnType<typeof getCurrentUser>>) {
  return user?.name || user?.email || "Unknown user";
}

function normalizePlatform(value: unknown): ConnectionPlatform | null {
  return [
    "ads",
    "facebook",
    "instagram",
    "google_ads",
    "tiktok_ads",
  ].includes(String(value))
    ? (String(value) as ConnectionPlatform)
    : null;
}

function normalizeAction(value: unknown): ConnectionAction | null {
  return ["disconnect", "reconnect"].includes(String(value))
    ? (String(value) as ConnectionAction)
    : null;
}

async function countDistinctMetaCampaigns(assetId: string) {
  const rows = await prisma.adCampaignMetric.findMany({
    where: {
      assetId,
      status: { in: ACTIVE_CAMPAIGN_STATUSES },
    },
    distinct: ["campaignId"],
    select: { campaignId: true },
  });

  return rows.length;
}

async function countDistinctGoogleCampaigns(googleAdsAccountId: string) {
  const rows = await prisma.googleAdsCampaignMetric.findMany({
    where: {
      googleAdsAccountId,
      status: { in: ACTIVE_CAMPAIGN_STATUSES },
    },
    distinct: ["campaignId"],
    select: { campaignId: true },
  });

  return rows.length;
}

async function countDistinctTikTokCampaigns(tiktokAdsAccountId: string) {
  const rows = await prisma.tikTokCampaignMetric.findMany({
    where: {
      tiktokAdsAccountId,
      status: { in: ACTIVE_CAMPAIGN_STATUSES },
    },
    distinct: ["campaignId"],
    select: { campaignId: true },
  });

  return rows.length;
}

async function hasMetaCredentials(asset: {
  clientId: string;
  assetId: string;
  platform: string;
}) {
  const now = new Date();
  const directToken = await prisma.metaToken.findUnique({
    where: { assetId: asset.assetId },
    select: { id: true, expiresAt: true },
  });

  if (directToken && (!directToken.expiresAt || directToken.expiresAt > now)) {
    return true;
  }

  if (asset.platform !== "ads" && asset.platform !== "instagram") {
    return false;
  }

  const facebookAssets = await prisma.clientAsset.findMany({
    where: {
      clientId: asset.clientId,
      platform: "facebook",
      status: { not: REVOKED },
    },
    select: { assetId: true },
  });

  if (!facebookAssets.length) return false;

  const fallbackToken = await prisma.metaToken.findFirst({
    where: {
      assetId: {
        in: facebookAssets.map((facebookAsset) => facebookAsset.assetId),
      },
      OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
    },
    select: { id: true },
  });

  return Boolean(fallbackToken);
}

async function revokeGoogleRefreshToken(encryptedRefreshToken: string) {
  const refreshToken = decryptGoogleAdsRefreshToken(encryptedRefreshToken);

  await fetch("https://oauth2.googleapis.com/revoke", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ token: refreshToken }),
    cache: "no-store",
  });
}

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const clientId = searchParams.get("clientId")?.trim() || "";
    const id = searchParams.get("id")?.trim() || "";
    const platform = normalizePlatform(searchParams.get("platform"));

    if (!clientId || !id || !platform) {
      return Response.json(
        { error: "clientId, id, and platform are required" },
        { status: 400 },
      );
    }

    if (!(await canAccessClient(clientId))) {
      return Response.json({ error: "Forbidden" }, { status: 403 });
    }

    if (platform === "google_ads") {
      const account = await prisma.googleAdsAccount.findFirst({
        where: { id, clientId },
        select: { id: true },
      });

      if (!account) {
        return Response.json({ error: "Google Ads account not found" }, { status: 404 });
      }

      return Response.json({
        activeCampaignCount: await countDistinctGoogleCampaigns(account.id),
        hasCampaignCount: true,
      });
    }

    if (platform === "tiktok_ads") {
      const account = await prisma.tikTokAdsAccount.findFirst({
        where: { id, clientId },
        select: { id: true },
      });

      if (!account) {
        return Response.json({ error: "TikTok Ads account not found" }, { status: 404 });
      }

      return Response.json({
        activeCampaignCount: await countDistinctTikTokCampaigns(account.id),
        hasCampaignCount: true,
      });
    }

    const asset = await prisma.clientAsset.findFirst({
      where: { id, clientId },
      select: { id: true, assetId: true, platform: true },
    });

    if (!asset) {
      return Response.json({ error: "Asset not found" }, { status: 404 });
    }

    return Response.json({
      activeCampaignCount:
        platform === "ads" ? await countDistinctMetaCampaigns(asset.assetId) : 0,
      hasCampaignCount: platform === "ads",
    });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to load connection details",
      },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const clientId = typeof body.clientId === "string" ? body.clientId.trim() : "";
    const id = typeof body.id === "string" ? body.id.trim() : "";
    const platform = normalizePlatform(body.platform);
    const action = normalizeAction(body.action);
    const permanent = Boolean(body.permanent);
    const confirmation =
      typeof body.confirmation === "string" ? body.confirmation.trim() : "";
    const performedBy = actorLabel(user);
    const timestamp = new Date();

    if (!clientId || !id || !platform || !action) {
      return Response.json(
        { error: "clientId, id, platform, and action are required" },
        { status: 400 },
      );
    }

    if (permanent && action === "disconnect" && confirmation !== "DISCONNECT") {
      return Response.json(
        { error: "Type DISCONNECT to permanently revoke access." },
        { status: 400 },
      );
    }

    if (!(await canAccessClient(clientId))) {
      return Response.json({ error: "Forbidden" }, { status: 403 });
    }

    if (platform === "google_ads") {
      const account = await prisma.googleAdsAccount.findFirst({
        where: { id, clientId },
        include: { googleAdsCredential: true },
      });

      if (!account) {
        return Response.json({ error: "Google Ads account not found" }, { status: 404 });
      }

      if (action === "reconnect") {
        const credential = await prisma.googleAdsCredential.findUnique({
          where: { clientId },
          select: { id: true },
        });

        if (!credential) {
          return Response.json({
            success: false,
            requiresAuth: true,
            reconnectUrl: `/api/google-ads/oauth/start?clientId=${encodeURIComponent(clientId)}&reconnect=1`,
            message: "Google authorization is missing. Reconnect Google Ads with Google.",
          });
        }

        const updated = await prisma.$transaction(async (tx) => {
          const nextAccount = await tx.googleAdsAccount.update({
            where: { id: account.id },
            data: {
              googleAdsCredentialId: credential.id,
              status: ACTIVE,
            },
          });

          await tx.googleAdsSyncLog.create({
            data: {
              googleAdsAccountId: account.id,
              status: "reconnected",
              message: `Google Ads reconnected by ${performedBy}.`,
              startedAt: timestamp,
              finishedAt: timestamp,
            },
          });

          return nextAccount;
        });

        return Response.json({ success: true, account: updated });
      }

      let revokeWarning: string | null = null;

      if (permanent && account.googleAdsCredential?.encryptedRefreshToken) {
        try {
          await revokeGoogleRefreshToken(
            account.googleAdsCredential.encryptedRefreshToken,
          );
        } catch (error) {
          revokeWarning =
            error instanceof Error
              ? error.message
              : "Google token revoke request failed.";
          console.warn("Unable to revoke Google Ads OAuth token:", error);
        }
      }

      const updated = await prisma.$transaction(async (tx) => {
        if (permanent) {
          await tx.googleAdsAccount.updateMany({
            where: { clientId, googleAdsCredentialId: account.googleAdsCredentialId },
            data: { googleAdsCredentialId: null },
          });

          if (account.googleAdsCredentialId) {
            await tx.googleAdsCredential
              .delete({ where: { id: account.googleAdsCredentialId } })
              .catch(() => null);
          }
        }

        const nextAccount = await tx.googleAdsAccount.update({
          where: { id: account.id },
          data: {
            status: permanent ? REVOKED : DISCONNECTED,
            ...(permanent ? { googleAdsCredentialId: null } : {}),
          },
        });

        await tx.googleAdsSyncLog.create({
          data: {
            googleAdsAccountId: account.id,
            status: permanent ? "revoked" : "disconnected",
            message: permanent
              ? `Google Ads access permanently revoked by ${performedBy}.${revokeWarning ? ` Revoke warning: ${revokeWarning}` : ""}`
              : `Google Ads disconnected by ${performedBy}. Syncing is paused; credentials remain stored for reconnect.`,
            startedAt: timestamp,
            finishedAt: timestamp,
          },
        });

        return nextAccount;
      });

      return Response.json({ success: true, account: updated, revokeWarning });
    }

    if (platform === "tiktok_ads") {
      const account = await prisma.tikTokAdsAccount.findFirst({
        where: { id, clientId },
        select: {
          id: true,
          encryptedToken: true,
          connectionMode: true,
        },
      });

      if (!account) {
        return Response.json({ error: "TikTok Ads account not found" }, { status: 404 });
      }

      if (action === "reconnect") {
        if (!account.encryptedToken && account.connectionMode !== "import") {
          return Response.json({
            success: false,
            requiresAuth: true,
            reconnectUrl: `/dashboard/connections?clientId=${encodeURIComponent(clientId)}`,
            message: "TikTok API credentials are missing. Re-enter the advertiser token to reconnect.",
          });
        }

        const updated = await prisma.$transaction(async (tx) => {
          const nextAccount = await tx.tikTokAdsAccount.update({
            where: { id: account.id },
            data: { status: ACTIVE },
          });

          await tx.tikTokAdsSyncLog.create({
            data: {
              tiktokAdsAccountId: account.id,
              status: "reconnected",
              message: `TikTok Ads reconnected by ${performedBy}.`,
              startedAt: timestamp,
              finishedAt: timestamp,
            },
          });

          return nextAccount;
        });

        return Response.json({ success: true, account: updated });
      }

      const updated = await prisma.$transaction(async (tx) => {
        const nextAccount = await tx.tikTokAdsAccount.update({
          where: { id: account.id },
          data: {
            status: permanent ? REVOKED : DISCONNECTED,
            ...(permanent ? { encryptedToken: null } : {}),
          },
        });

        await tx.tikTokAdsSyncLog.create({
          data: {
            tiktokAdsAccountId: account.id,
            status: permanent ? "revoked" : "disconnected",
            message: permanent
              ? `TikTok Ads access permanently revoked by ${performedBy}.`
              : `TikTok Ads disconnected by ${performedBy}. Syncing is paused; credentials remain stored for reconnect.`,
            startedAt: timestamp,
            finishedAt: timestamp,
          },
        });

        return nextAccount;
      });

      return Response.json({ success: true, account: updated });
    }

    const asset = await prisma.clientAsset.findFirst({
      where: { id, clientId },
      select: {
        id: true,
        clientId: true,
        platform: true,
        assetId: true,
        assetName: true,
      },
    });

    if (!asset) {
      return Response.json({ error: "Asset not found" }, { status: 404 });
    }

    if (action === "reconnect") {
      if (!(await hasMetaCredentials(asset))) {
        return Response.json({
          success: false,
          requiresAuth: true,
          reconnectUrl: `/api/meta/connect?clientId=${encodeURIComponent(clientId)}`,
          message: `${platformLabel(platform)} credentials are missing. Reconnect Meta to authorize this asset again.`,
        });
      }

      const updated = await prisma.$transaction(async (tx) => {
        const nextAsset = await tx.clientAsset.update({
          where: { id: asset.id },
          data: { status: ACTIVE },
        });

        await tx.syncLog.create({
          data: {
            assetId: asset.id,
            status: "reconnected",
            message: `${platformLabel(platform)} reconnected by ${performedBy}.`,
            startedAt: timestamp,
            finishedAt: timestamp,
          },
        });

        return nextAsset;
      });

      return Response.json({ success: true, asset: updated });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const nextAsset = await tx.clientAsset.update({
        where: { id: asset.id },
        data: { status: permanent ? REVOKED : DISCONNECTED },
      });

      if (permanent) {
        await tx.metaToken.deleteMany({
          where: { assetId: asset.assetId },
        });
      }

      await tx.syncLog.create({
        data: {
          assetId: asset.id,
          status: permanent ? "revoked" : "disconnected",
          message: permanent
            ? `${platformLabel(platform)} access permanently revoked by ${performedBy}.`
            : `${platformLabel(platform)} disconnected by ${performedBy}. Syncing is paused; credentials remain stored for reconnect.`,
          startedAt: timestamp,
          finishedAt: timestamp,
        },
      });

      return nextAsset;
    });

    return Response.json({ success: true, asset: updated });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to update connection",
      },
      { status: 500 },
    );
  }
}
