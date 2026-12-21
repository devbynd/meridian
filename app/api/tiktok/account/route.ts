import { canAccessClient, getCurrentUser } from "@/lib/auth/permissions";
import { prisma } from "@/lib/prisma";
import { tiktokOrganicConfig } from "@/lib/tiktok-organic";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  const clientId = new URL(request.url).searchParams.get("clientId");
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
  if (!clientId || !(await canAccessClient(clientId))) {
    return Response.json({ error: "Access denied" }, { status: 403 });
  }
  const configured = tiktokOrganicConfig()?.origin === new URL(request.url).origin;
  if (!configured) return Response.json({ configured, connected: false, reconnect: false });
  const account = await prisma.tikTokOrganicAccount.findUnique({
    where: { clientId },
    select: { refreshExpiresAt: true, updatedAt: true },
  });
  return Response.json({
    configured,
    connected: !!account && account.refreshExpiresAt > new Date(),
    reconnect: !!account && account.refreshExpiresAt <= new Date(),
  });
}
