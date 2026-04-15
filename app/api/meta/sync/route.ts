import { syncPageData } from "@/lib/sync/syncPage";
import { getPageToken } from "@/lib/meta/tokenManager";

const PAGE_ID = "384749345696454";

export async function POST() {
  console.log("=== SYNC TRIGGERED ===");

  // Try to get token from database first, then fall back to env
  const accessToken = await getPageToken(PAGE_ID) || process.env.META_PAGE_ACCESS_TOKEN;

  if (!accessToken) {
    return Response.json({ error: "No access token configured" }, { status: 400 });
  }

  try {
    const result = await syncPageData(PAGE_ID, accessToken);
    console.log("Sync result:", result);
    return Response.json(result);
  } catch (err: any) {
    console.error("Sync route error:", err);
    return Response.json({ error: err.message }, { status: 500 });
  }
}