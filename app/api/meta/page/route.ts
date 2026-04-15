import { getPageBasicInfo, getPagePosts } from "@/lib/meta/facebook";

export async function GET() {
  try {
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
