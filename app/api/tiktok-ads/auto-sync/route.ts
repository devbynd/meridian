import { timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { autoSyncTikTokAccount } from "@/lib/tiktok-ads-auto-sync";

export const maxDuration = 60;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const provided = request.headers.get("authorization") || "";
  const expected = secret ? `Bearer ${secret}` : "";
  if (!expected || Buffer.byteLength(provided) !== Buffer.byteLength(expected) || !timingSafeEqual(Buffer.from(provided), Buffer.from(expected))) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const accounts = await prisma.tikTokAdsAccount.findMany({ where: { status: "active", connectionMode: "api", encryptedToken: { not: null }, client: { status: "active" } }, select: { id: true } });
  const results = await Promise.allSettled(accounts.map((account) => autoSyncTikTokAccount(account.id)));
  const failed = results.filter((result) => result.status === "rejected").length;
  return Response.json({ accounts: accounts.length, failed }, { status: failed ? 500 : 200 });
}
