import { prisma } from "@/lib/prisma";
import {
  canAccessClient,
  getCurrentUser,
  requireAdmin,
} from "@/lib/auth/permissions";

async function authorizeClient(id: string) {
  const user = await getCurrentUser();

  if (!user) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!(await canAccessClient(id))) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  return null;
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const denied = await authorizeClient(id);
  if (denied) return denied;

  const client = await prisma.client.findUnique({
    where: { id },
    include: { assets: true },
  });

  if (!client) {
    return Response.json({ error: "Client not found" }, { status: 404 });
  }

  return Response.json({ client });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json().catch(() => null);
  if (body?.status !== undefined) {
    if (!(await requireAdmin())) {
      return Response.json({ error: "Only admins can change client status" }, { status: 403 });
    }
    if (body.status !== "active" && body.status !== "archived") {
      return Response.json({ error: "Invalid client status" }, { status: 400 });
    }
  } else {
    const denied = await authorizeClient(id);
    if (denied) return denied;
  }
  const name = typeof body?.name === "string" ? body.name.trim() : undefined;
  const status = typeof body?.status === "string" ? body.status : undefined;

  if (name !== undefined && !name) {
    return Response.json({ error: "Client name is required" }, { status: 400 });
  }

  const existing = await prisma.client.findUnique({ where: { id } });

  if (!existing) {
    return Response.json({ error: "Client not found" }, { status: 404 });
  }

  const client = await prisma.client.update({
    where: { id },
    data: { name, status },
  });

  return Response.json({ client });
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  if (!(await getCurrentUser())) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!(await requireAdmin())) {
    return Response.json(
      { error: "Only admins can delete clients" },
      { status: 403 }
    );
  }

  const existing = await prisma.client.findUnique({ where: { id } });

  if (!existing) {
    return Response.json({ error: "Client not found" }, { status: 404 });
  }

  const assets = await prisma.clientAsset.findMany({
    where: { clientId: id },
  });

  const assetDbIds = assets.map((a) => a.id);
  const assetIds = assets.map((a) => a.assetId);

  await prisma.syncLog.deleteMany({
    where: { assetId: { in: assetDbIds } },
  });

  await prisma.metaToken.deleteMany({
    where: { assetId: { in: assetIds } },
  });

  await prisma.dailyMetric.deleteMany({
    where: { assetId: { in: assetIds } },
  });

  await prisma.audienceBreakdown.deleteMany({
    where: { assetId: { in: assetIds } },
  });

  await prisma.cityBreakdown.deleteMany({
    where: { assetId: { in: assetIds } },
  });

  await prisma.clientAsset.deleteMany({
    where: { clientId: id },
  });

  await prisma.userClient.deleteMany({
    where: { clientId: id },
  });

  await prisma.pendingMetaConnection.deleteMany({
    where: { clientId: id },
  });

  await prisma.client.delete({
    where: { id },
  });

  return Response.json({ success: true });
}