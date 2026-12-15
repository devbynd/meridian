import { prisma } from "@/lib/prisma";
import { decryptTikTokToken, tikTokRequest } from "@/lib/tiktok-ads";
import { syncTikTokRange } from "@/lib/tiktok-ads-sync";

const DAY = 86_400_000;
const BACKFILL = "TikTok history:";
const day = (value: Date) => value.toISOString().slice(0, 10);
const date = (value: string) => new Date(`${value}T00:00:00.000Z`);

async function earliestCampaign(advertiserId: string, token: string) {
  let page = 1;
  let total = 1;
  let earliest: string | undefined;
  do {
    const response = await tikTokRequest<{ list?: Array<{ create_time?: string }>; page_info?: { total_page?: number } }>("/campaign/get/", token, {
      advertiser_id: advertiserId, fields: JSON.stringify(["campaign_id", "create_time"]), page: String(page), page_size: "1000",
    });
    if (!Array.isArray(response.list)) throw new Error("TikTok did not return the campaign history.");
    for (const campaign of response.list) {
      const created = campaign.create_time?.slice(0, 10);
      if (!created || !/^\d{4}-\d{2}-\d{2}$/.test(created)) throw new Error("TikTok did not return a campaign creation date.");
      if (!earliest || created < earliest) earliest = created;
    }
    total = Number(response.page_info?.total_page || 1);
    page++;
  } while (page <= total);
  return earliest;
}

async function syncAccount(accountId: string) {
  const account = await prisma.tikTokAdsAccount.findFirst({ where: { id: accountId, status: "active", client: { status: "active" }, connectionMode: "api" } });
  if (!account?.encryptedToken) return;
  const end = day(new Date(Date.now() - DAY));
  const recentStart = day(new Date(date(end).getTime() - 29 * DAY));
  await syncTikTokRange(account, recentStart, end);
  const earliest = await earliestCampaign(account.advertiserId, decryptTikTokToken(account.encryptedToken));
  if (!earliest || earliest >= recentStart) return;

  const previous = await prisma.tikTokAdsSyncLog.findFirst({
    where: { tiktokAdsAccountId: account.id, status: "success", message: { startsWith: BACKFILL } },
    orderBy: { finishedAt: "desc" }, select: { message: true },
  });
  const previousStart = previous?.message?.slice(BACKFILL.length, BACKFILL.length + 10);
  let cursor = previousStart && /^\d{4}-\d{2}-\d{2}$/.test(previousStart) ? day(new Date(date(previousStart).getTime() - DAY)) : day(new Date(date(recentStart).getTime() - DAY));
  const deadline = Date.now() + 35_000;
  for (let batch = 0; batch < 4 && cursor >= earliest && Date.now() < deadline; batch++) {
    const active = await prisma.tikTokAdsAccount.findFirst({ where: { id: account.id, status: "active", client: { status: "active" }, connectionMode: "api" }, select: { id: true } });
    if (!active) return;
    const start = day(new Date(Math.max(date(earliest).getTime(), date(cursor).getTime() - 29 * DAY)));
    await syncTikTokRange(account, start, cursor, `${BACKFILL}${start}:${cursor}`);
    cursor = day(new Date(date(start).getTime() - DAY));
  }
}

export async function autoSyncTikTokAccount(accountId: string) {
  const active = await prisma.tikTokAdsAccount.findFirst({ where: { id: accountId, status: "active", client: { status: "active" }, connectionMode: "api", encryptedToken: { not: null } }, select: { id: true } });
  if (!active) return;
  const running = await prisma.tikTokAdsSyncLog.findFirst({ where: { tiktokAdsAccountId: accountId, status: "running", message: "Automatic TikTok sync in progress", startedAt: { gte: new Date(Date.now() - 10 * 60_000) } }, select: { id: true } });
  if (running) return;
  const log = await prisma.tikTokAdsSyncLog.create({ data: { tiktokAdsAccountId: accountId, status: "running", message: "Automatic TikTok sync in progress", startedAt: new Date() } });
  try {
    await syncAccount(accountId);
    await prisma.tikTokAdsSyncLog.update({ where: { id: log.id }, data: { status: "success", message: "Automatic TikTok sync completed; older history may continue in the next scheduled sync.", finishedAt: new Date() } });
  } catch (error) {
    await prisma.tikTokAdsSyncLog.update({ where: { id: log.id }, data: { status: "failed", message: error instanceof Error ? error.message : "Automatic TikTok sync failed", finishedAt: new Date() } }).catch(() => undefined);
    throw error;
  }
}
