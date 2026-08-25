import { PrismaClient } from "@prisma/client";
import { canAccessClient, getCurrentUser } from "@/lib/auth/permissions";

const prisma = new PrismaClient();

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return Response.json(
        { connections: [], error: "Unauthorized" },
        { status: 401 },
      );
    }

    const { searchParams } = new URL(request.url);
    const clientId = searchParams.get("clientId");

    if (!clientId) {
      return Response.json(
        { connections: [], error: "clientId is required" },
        { status: 400 },
      );
    }

    const allowed = await canAccessClient(clientId);

    if (!allowed) {
      return Response.json(
        { connections: [], error: "Forbidden" },
        { status: 403 },
      );
    }

    const connections = await prisma.clientAsset.findMany({
      where: { clientId },
      select: {
        id: true,
        clientId: true,
        platform: true,
        assetId: true,
        assetName: true,
        status: true,
        createdAt: true,
        updatedAt: true,
        latestSync: true,
      },
      orderBy: { createdAt: "desc" },
    });

    return Response.json({ connections });
  } catch (error) {
    console.error("Failed to load connected assets:", error);
    return Response.json(
      { connections: [], error: "Failed to load connected assets" },
      { status: 500 },
    );
  }
}
