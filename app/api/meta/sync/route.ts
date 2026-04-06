import { syncPageData } from "@/lib/sync/syncPage";

const PAGE_ID = "384749345696454";

export async function POST() {
  const accessToken = process.env.META_PAGE_ACCESS_TOKEN;

  console.log("=== SYNC TRIGGERED ===");
  console.log("Access token exists:", !!accessToken);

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