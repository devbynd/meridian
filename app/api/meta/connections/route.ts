import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

export async function GET() {
  const connections = await prisma.clientAsset.findMany({
    orderBy: { createdAt: "desc" },
  });

  return Response.json({ connections });
}