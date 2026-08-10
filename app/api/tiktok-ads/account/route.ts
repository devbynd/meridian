import { PrismaClient } from "@prisma/client";
import { canAccessClient, getCurrentUser } from "@/lib/auth/permissions";
import { encryptTikTokToken } from "@/lib/tiktok-ads";

const prisma = new PrismaClient();

async function authorize(clientId: string) {
  const user = await getCurrentUser();
  return Boolean(user && (await canAccessClient(clientId)));
}

export async function GET(request: Request) {
  const clientId = new URL(request.url).searchParams.get("clientId") || "";
  if (!clientId) return Response.json({ error: "clientId is required" }, { status: 400 });
  if (!(await authorize(clientId))) return Response.json({ error: "Forbidden" }, { status: 403 });

  const account = await prisma.tikTokAdsAccount.findFirst({
    where: { clientId, status: "active" },
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      advertiserId: true,
      advertiserName: true,
      connectionMode: true,
      currencyCode: true,
      timeZone: true,
      status: true,
      tokenExpiresAt: true,
      lastSyncedAt: true,
      createdAt: true,
      updatedAt: true,
    },
  });
  return Response.json({ connected: Boolean(account), account });
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const clientId = typeof body.clientId === "string" ? body.clientId.trim() : "";
    const advertiserId =
      typeof body.advertiserId === "string" ? body.advertiserId.replace(/\D/g, "") : "";
    const accessToken =
      typeof body.accessToken === "string" ? body.accessToken.trim() : "";

    if (!clientId || !advertiserId || !accessToken) {
      return Response.json(
        { error: "clientId, advertiserId, and accessToken are required" },
        { status: 400 },
      );
    }
    if (!(await authorize(clientId))) return Response.json({ error: "Forbidden" }, { status: 403 });

    const account = await prisma.$transaction(async (tx) => {
      await tx.tikTokAdsAccount.updateMany({
        where: { clientId, status: "active", NOT: { advertiserId } },
        data: { status: "inactive" },
      });
      return tx.tikTokAdsAccount.upsert({
        where: { clientId_advertiserId: { clientId, advertiserId } },
        update: {
          encryptedToken: encryptTikTokToken(accessToken),
          advertiserName: body.advertiserName?.trim() || null,
          connectionMode: "api",
          status: "active",
        },
        create: {
          clientId,
          advertiserId,
          advertiserName: body.advertiserName?.trim() || null,
          encryptedToken: encryptTikTokToken(accessToken),
          connectionMode: "api",
        },
        select: {
          id: true,
          advertiserId: true,
          advertiserName: true,
          status: true,
        },
      });
    });
    return Response.json({ account, message: "TikTok Ads account connected." });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Failed to save TikTok Ads account" },
      { status: 500 },
    );
  }
}

export async function DELETE(request: Request) {
  const clientId = new URL(request.url).searchParams.get("clientId") || "";
  if (!clientId) return Response.json({ error: "clientId is required" }, { status: 400 });
  if (!(await authorize(clientId))) return Response.json({ error: "Forbidden" }, { status: 403 });
  await prisma.tikTokAdsAccount.deleteMany({ where: { clientId } });
  return Response.json({ success: true });
}
