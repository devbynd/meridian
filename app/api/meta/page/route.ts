import {
  getPageBasicInfo,
  getPagePosts,
  getInstagramBasicInfo,
  getInstagramPosts,
} from "@/lib/meta/facebook";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const platform = searchParams.get("platform") || "facebook";

    if (platform === "instagram") {
      const page = await getInstagramBasicInfo();
      const postsData = await getInstagramPosts();

      return Response.json({
        page,
        posts: Array.isArray(postsData?.data) ? postsData.data : [],
        error: postsData?.error || null,
      });
    }

    const page = await getPageBasicInfo();
    const postsData = await getPagePosts();

    return Response.json({
      page,
      posts: Array.isArray(postsData?.data) ? postsData.data : [],
      error: postsData?.error || null,
    });
  } catch (error: any) {
    return Response.json(
      {
        page: null,
        posts: [],
        error: error?.message || "Failed to load page data",
      },
      { status: 500 }
    );
  }
}