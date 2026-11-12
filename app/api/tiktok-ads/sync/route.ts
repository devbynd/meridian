import { prisma } from "@/lib/prisma";
import { canAccessClient, getCurrentUser } from "@/lib/auth/permissions";
import { syncTikTokRange } from "@/lib/tiktok-ads-sync";

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
    const body = await request.json().catch(() => ({}));
    const clientId = typeof body.clientId === "string" ? body.clientId.trim() : "";
    const yesterday = new Date(Date.now() - 86_400_000);
    const defaultEnd = yesterday.toISOString().slice(0, 10);
    const defaultStart = new Date(Date.parse(`${defaultEnd}T00:00:00.000Z`) - 29 * 86_400_000).toISOString().slice(0, 10);
    const start = body.start ?? defaultStart;
    const end = body.end ?? defaultEnd;
    if (!clientId || typeof start !== "string" || typeof end !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(end) || start > end || Number.isNaN(Date.parse(start)) || Number.isNaN(Date.parse(end))) return Response.json({ error: "A valid client and date range are required." }, { status: 400 });
    if (!(await canAccessClient(clientId))) return Response.json({ error: "Forbidden" }, { status: 403 });
    const account = await prisma.tikTokAdsAccount.findFirst({ where: { clientId, status: "active" }, orderBy: { updatedAt: "desc" } });
    if (!account?.encryptedToken || account.connectionMode !== "api") return Response.json({ error: "Connect a TikTok Ads account first." }, { status: 400 });
    const result = await syncTikTokRange(account, start, end);
    return Response.json({ success: true, ...result });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "TikTok Ads sync failed" }, { status: 500 });
  }
}
