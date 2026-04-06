import { getPageBasicInfo, getPagePosts } from "@/lib/meta/facebook";

export async function GET() {
  const page = await getPageBasicInfo();
  const postsData = await getPagePosts();

  return Response.json({
    page,
    posts: postsData.data || [],
  });
}