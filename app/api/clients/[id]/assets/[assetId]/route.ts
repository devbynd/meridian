import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string; assetId: string }> }
) {
  try {
    const { id, assetId } = await context.params;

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