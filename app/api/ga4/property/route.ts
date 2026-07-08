import { PrismaClient } from "@prisma/client";
import { canAccessClient, getCurrentUser } from "@/lib/auth/permissions";

const prisma = new PrismaClient();

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { clientId, propertyId, propertyName } = body;

    if (!clientId || !propertyId) {
      return Response.json(
        { error: "clientId and propertyId are required" },
        { status: 400 }
      );
    }

    const allowed = await canAccessClient(clientId);

    if (!allowed) {
      return Response.json({ error: "Forbidden" }, { status: 403 });
    }

    const gaProperty = await prisma.gaProperty.upsert({
      where: {
        clientId_propertyId: {
          clientId,
          propertyId,
        },
      },
      update: {
        propertyName: propertyName || null,
        status: "active",
      },
      create: {
        clientId,
        propertyId,
        propertyName: propertyName || null,
        status: "active",
      },
    });

    return Response.json({
      success: true,
      gaProperty,
    });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to save GA4 property",
      },
      { status: 500 }
    );
  }
}
export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const clientId = searchParams.get("clientId");

    if (!clientId) {
      return Response.json(
        { error: "clientId is required" },
        { status: 400 }
      );
    }

    const allowed = await canAccessClient(clientId);

    if (!allowed) {
      return Response.json({ error: "Forbidden" }, { status: 403 });
    }

    const gaProperties = await prisma.gaProperty.findMany({
      where: { clientId },
      orderBy: { createdAt: "desc" },
    });

    return Response.json({
      success: true,
      gaProperties,
    });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to load GA4 properties",
      },
      { status: 500 }
    );
  }
}