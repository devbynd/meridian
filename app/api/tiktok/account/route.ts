import { canAccessClient, getCurrentUser } from "@/lib/auth/permissions";
import { prisma } from "@/lib/prisma";
import { tiktokOrganicConfig } from "@/lib/tiktok-organic";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  const clientId = new URL(request.url).searchParams.get("clientId");
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
  if (!clientId || !(await canAccessClient(clientId))) {
    return Response.json({ error: "Access denied" }, { status: 403 });
  }
  const configured = tiktokOrganicConfig()?.origin === new URL(request.url).origin;
  const account = await prisma.tikTokOrganicAccount.findUnique({
    where: { clientId },
    select: { id: true, refreshExpiresAt: true, createdAt: true, updatedAt: true },
  });
  return Response.json({
    configured,
    connected: !!account && configured && account.refreshExpiresAt > new Date(),
    reconnect: !!account && (!configured || account.refreshExpiresAt <= new Date()),
    account: account ? { id: account.id, createdAt: account.createdAt, updatedAt: account.updatedAt } : null,
  });
}

export async function DELETE(request: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const { clientId, accountId, updatedAt } = await request.json().catch(() => ({}));
  if (typeof clientId !== "string" || !(await canAccessClient(clientId))) {
    return Response.json({ error: "Access denied" }, { status: 403 });
  }
  if (typeof accountId !== "string" || !accountId) {
    return Response.json({ error: "Account ID is required" }, { status: 400 });
  }
  if (typeof updatedAt !== "string" || !Number.isFinite(Date.parse(updatedAt))) {
    return Response.json({ error: "Connection version is required" }, { status: 400 });
  }
  const result = await prisma.tikTokOrganicAccount.deleteMany({
    where: { clientId, id: accountId, updatedAt: new Date(updatedAt) },
  });
  if (!result.count) {
    return Response.json({ error: "The TikTok connection changed. Refresh and try again." }, { status: 409 });
  }
  return Response.json({ success: true });
}
