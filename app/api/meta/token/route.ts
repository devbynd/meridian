import { storePageToken, refreshPageToken, getPageToken } from "@/lib/meta/tokenManager";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const PAGE_ID = "384749345696454";

export async function GET() {
  const stored = await prisma.metaToken.findUnique({
    where: { assetId: PAGE_ID },
  });

  const hasToken = !!stored?.pageToken || !!process.env.META_PAGE_ACCESS_TOKEN;
  const isExpired = stored?.expiresAt ? stored.expiresAt < new Date() : false;
  const expiresAt = stored?.expiresAt || null;
  const lastRefreshed = stored?.lastRefreshed || null;

  // Auto refresh if expiring within 7 days
  if (stored?.expiresAt) {
    const sevenDaysFromNow = new Date();
    sevenDaysFromNow.setDate(sevenDaysFromNow.getDate() + 7);

    if (stored.expiresAt < sevenDaysFromNow && stored.userToken) {
      console.log("Token expiring soon, auto-refreshing...");
      await refreshPageToken(PAGE_ID);
    }
  }

  return Response.json({
    hasToken,
    isExpired,
    expiresAt,
    lastRefreshed,
  });
}

export async function POST(request: Request) {
  const body = await request.json();
  const { pageToken, userToken, expiresIn } = body;

  if (!pageToken) {
    return Response.json({ error: "Page token is required" }, { status: 400 });
  }

  await storePageToken(PAGE_ID, pageToken, userToken, expiresIn);

  return Response.json({ success: true, message: "Token stored successfully" });
}

export async function PUT() {
  const token = await refreshPageToken(PAGE_ID);

  if (!token) {
    return Response.json({ error: "Failed to refresh token" }, { status: 500 });
  }

  return Response.json({ success: true, message: "Token refreshed successfully" });
}