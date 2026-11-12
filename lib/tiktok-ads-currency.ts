import type { TikTokAdsAccount } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { decryptTikTokToken, tikTokRequest } from "@/lib/tiktok-ads";

export async function refreshTikTokCurrency(account: TikTokAdsAccount) {
  if (!account.encryptedToken || account.connectionMode !== "api") return account.currencyCode;

  try {
    const data = await tikTokRequest<{ list?: Array<{ advertiser_id?: string; currency?: string }> }>(
      "/advertiser/info/",
      decryptTikTokToken(account.encryptedToken),
      { advertiser_ids: JSON.stringify([account.advertiserId]) },
    );
    const advertiser = data.list?.find((item) => String(item.advertiser_id) === account.advertiserId);
    const currency = advertiser?.currency?.trim().toUpperCase();
    if (!currency || !/^[A-Z]{3}$/.test(currency)) throw new Error("TikTok did not return an account currency.");
    if (currency !== account.currencyCode) {
      await prisma.tikTokAdsAccount.update({ where: { id: account.id }, data: { currencyCode: currency } });
    }
    return currency;
  } catch (error) {
    console.error("Unable to retrieve TikTok advertiser currency:", error instanceof Error ? error.message : "Unknown error");
    return account.currencyCode;
  }
}
