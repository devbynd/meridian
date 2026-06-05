import { PrismaClient } from "@prisma/client";
import { canAccessClient, getCurrentUser } from "@/lib/auth/permissions";
import {
  getPageBasicInfo,
  getPagePosts,
  getInstagramBasicInfo,
  getInstagramPosts,
} from "@/lib/meta/facebook";

const prisma = new PrismaClient();

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return Response.json(
        { page: null, posts: [], error: "Unauthorized" },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const platform = (searchParams.get("platform") || "facebook").toLowerCase();
    const clientId = searchParams.get("clientId");

    if (!clientId) {
      return Response.json(
        { page: null, posts: [], error: "clientId is required" },
        { status: 400 }
      );
    }

    const allowed = await canAccessClient(clientId);

    if (!allowed) {
      return Response.json(
        { page: null, posts: [], error: "Forbidden" },
        { status: 403 }
      );
    }

    if (!["facebook", "instagram"].includes(platform)) {
      return Response.json(
        { page: null, posts: [], error: "Invalid platform" },
        { status: 400 }
      );
    }

    const connectedAssets = await prisma.clientAsset.findMany({
  where: {
    clientId,
  },
  select: {
    platform: true,
  },
});

const availablePlatforms = Array.from(
  new Set(connectedAssets.map((asset) => asset.platform))
);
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
          availablePlatforms,
          error: `No ${platform} asset connected for this client`,
        },
        { status: 404 }
      );
    }

    const tokenRecord = await prisma.metaToken.findUnique({
      where: {
        assetId: asset.assetId,
      },
    });

    const accessToken = tokenRecord?.pageToken;

    if (!accessToken) {
      return Response.json(
        {
          page: null,
          posts: [],
          availablePlatforms,
          error: `No stored token found for this ${platform} asset. Please reconnect Facebook.`,
        },
        { status: 400 }
      );
    }

    if (platform === "instagram") {
      const page = await getInstagramBasicInfo(asset.assetId, accessToken);
      const postsData = await getInstagramPosts(asset.assetId, accessToken);

      return Response.json({
        page: page?.error ? null : page,
        posts: Array.isArray(postsData?.data) ? postsData.data : [],
        availablePlatforms,
        error: page?.error?.message || postsData?.error?.message || null,
      });
    }

    const page = await getPageBasicInfo(asset.assetId, accessToken);
    const postsData = await getPagePosts(asset.assetId, accessToken);

    return Response.json({
      page: page?.error ? null : page,
      posts: Array.isArray(postsData?.data) ? postsData.data : [],
      availablePlatforms,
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