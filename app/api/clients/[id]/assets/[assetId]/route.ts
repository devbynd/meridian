import { prisma } from "@/lib/prisma";
import { canAccessClient, getCurrentUser } from "@/lib/auth/permissions";



export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string; assetId: string }> }
) {
  try {
    const { id, assetId } = await context.params;

    if (!(await getCurrentUser())) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!(await canAccessClient(id))) {
      return Response.json({ error: "Forbidden" }, { status: 403 });
    }

    const asset = await prisma.clientAsset.findFirst({
      where: {
        id: assetId,
        clientId: id,
      },
    });

    if (!asset) {
      return Response.json(
        { error: "Asset not found for this client" },
        { status: 404 }
      );
    }

    await prisma.clientAsset.delete({
      where: {
        id: assetId,
      },
    });

    return Response.json({ success: true });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to remove asset",
      },
      { status: 500 }
    );
  }
}