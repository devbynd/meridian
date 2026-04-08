import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

export async function GET() {
  const clients = await prisma.client.findMany({
    where: { status: "active" },
    include: { assets: true },
    orderBy: { createdAt: "desc" },
  });

  return Response.json({ clients });
}

export async function POST(request: Request) {
  const body = await request.json();
  const { name } = body;

  if (!name) {
    return Response.json({ error: "Client name is required" }, { status: 400 });
  }

  const client = await prisma.client.create({
    data: {
      name,
      status: "active",
    },
  });

  return Response.json({ client });
}