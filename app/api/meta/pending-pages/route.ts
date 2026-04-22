import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const pendingId = searchParams.get("pending");

  if (!pendingId) {
    return Response.json({ error: "pending id is required" }, { status: 400 });
  }

  const pending = await prisma.pendingMetaConnection.findUnique({
    where: { id: pendingId },
  });

  if (!pending) {
    return Response.json({ error: "Pending connection not found" }, { status: 404 });
  }

  if (pending.expiresAt < new Date()) {
    return Response.json({ error: "Pending connection expired" }, { status: 410 });
  }

  return Response.json({
    clientId: pending.clientId,
    pages: JSON.parse(pending.pagesJson),
  });
}