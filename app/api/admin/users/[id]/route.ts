import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { getServerSession } from "next-auth";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";

const prisma = new PrismaClient();

async function requireAdmin() {
  const session = await getServerSession(authOptions);
  const role = (session?.user as any)?.role;

  if (!session || role !== "admin") {
    return null;
  }

  return session;
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await requireAdmin();

  if (!session) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const body = await request.json();
  const { name, email, password, role, clientIds } = body;

  const updateData: any = {};

  if (name) updateData.name = name;
  if (email) updateData.email = email;
  if (role) updateData.role = role === "admin" ? "admin" : "user";

  if (password) {
    updateData.password = await bcrypt.hash(password, 10);
  }

  await prisma.user.update({
    where: { id },
    data: updateData,
  });

  if (Array.isArray(clientIds)) {
    await prisma.userClient.deleteMany({
      where: { userId: id },
    });

    await prisma.userClient.createMany({
      data: clientIds.map((clientId: string) => ({
        userId: id,
        clientId,
      })),
      skipDuplicates: true,
    });
  }

  return Response.json({ success: true });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await requireAdmin();

  if (!session) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const currentUserId = (session.user as any).id;

  if (id === currentUserId) {
    return Response.json(
      { error: "You cannot delete your own account" },
      { status: 400 }
    );
  }

  await prisma.user.delete({
    where: { id },
  });

  return Response.json({ success: true });
}