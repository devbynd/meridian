import { PrismaClient } from "@prisma/client";
import {
  getPageBasicInfo,
  getPagePosts,
  getInstagramBasicInfo,
  getInstagramPosts,
} from "@/lib/meta/facebook";

const prisma = new PrismaClient();

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const platform = (searchParams.get("platform") || "facebook").toLowerCase();
    const clientId = searchParams.get("clientId");

    if (!clientId) {
      return Response.json(
        {
          page: null,
          posts: [],
          error: "clientId is required",
        },
        { status: 400 }
      );
    }

    if (!["facebook", "instagram"].includes(platform)) {
      return Response.json(
        {
          page: null,
          posts: [],
          error: "Invalid platform",
        },
        { status: 400 }
      );
    }

    const asset = await prisma.clientAsset.findFirst({
      where: {
        clientId,
        platform,
      },
    });

    if (!asset) {
      return Response.json(
        {
          page: null,
          posts: [],
          error: `No ${platform} asset connected for this client`,
        },
        { status: 404 }
      );
    }

    if (platform === "instagram") {
      const page = await getInstagramBasicInfo(asset.assetId);
      const postsData = await getInstagramPosts(asset.assetId);

      return Response.json({
        page: page?.error ? null : page,
        posts: Array.isArray(postsData?.data) ? postsData.data : [],
        error: page?.error?.message || postsData?.error?.message || null,
      });
    }

    const page = await getPageBasicInfo(asset.assetId);
    const postsData = await getPagePosts(asset.assetId);

    return Response.json({
      page: page?.error ? null : page,
      posts: Array.isArray(postsData?.data) ? postsData.data : [],
      error: page?.error?.message || postsData?.error?.message || null,
    });
  } catch (error) {
    return Response.json(
      {
        page: null,
        posts: [],
        error:
          error instanceof Error ? error.message : "Failed to load page data",
      },
      { status: 500 }
    );
  }
}