import { PrismaClient } from "@prisma/client";
import { canAccessClient, getCurrentUser } from "@/lib/auth/permissions";
import {
  GOOGLE_ADS_API_VERSION,
  fetchGoogleWithRetry,
  getGoogleAdsAccessToken,
  googleAdsErrorMessage,
  normalizeGoogleAdsCustomerId,
} from "@/lib/google-ads-oauth";

const prisma = new PrismaClient();

type GoogleAdsRow = {
  customer?: {
    descriptiveName?: string;
    currencyCode?: string;
    timeZone?: string;
  };
  campaign?: {
    id?: string;
    name?: string;
    status?: string;
    advertisingChannelType?: string;
  };
  campaignBudget?: {
    amountMicros?: string;
  };
  metrics?: {
    costMicros?: string;
    impressions?: string;
    clicks?: string;
    conversions?: number | string;
    conversionsValue?: number | string;
  };
  segments?: {
    date?: string;
  };
};

type SearchStreamChunk = {
  results?: GoogleAdsRow[];
};

function isDate(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function parseDate(value: string) {
  return new Date(`${value}T00:00:00.000Z`);
}

function fromMicros(value: unknown) {
  return Number(value || 0) / 1_000_000;
}

async function searchCampaigns(
  customerId: string,
  managerCustomerId: string,
  accessToken: string,
  start: string,
  end: string,
) {
  const developerToken = process.env.GOOGLE_ADS_DEVELOPER_TOKEN;

  if (!developerToken) {
    throw new Error(
      "Google Ads API is not configured. Add GOOGLE_ADS_DEVELOPER_TOKEN.",
    );
  }

  const query = `
    SELECT
      customer.descriptive_name,
      customer.currency_code,
      customer.time_zone,
      segments.date,
      campaign.id,
      campaign.name,
      campaign.status,
      campaign.advertising_channel_type,
      campaign_budget.amount_micros,
      metrics.cost_micros,
      metrics.impressions,
      metrics.clicks,
      metrics.conversions,
      metrics.conversions_value
    FROM campaign
    WHERE segments.date BETWEEN '${start}' AND '${end}'
    ORDER BY segments.date ASC
  `;

  const headers: Record<string, string> = {
    Authorization: `Bearer ${accessToken}`,
    "Content-Type": "application/json",
    "developer-token": developerToken,
  };

  if (managerCustomerId) {
    headers["login-customer-id"] = managerCustomerId;
  }

  const response = await fetchGoogleWithRetry(
    `https://googleads.googleapis.com/${GOOGLE_ADS_API_VERSION}/customers/${customerId}/googleAds:searchStream`,
    {
      method: "POST",
      headers,
      body: JSON.stringify({ query }),
      cache: "no-store",
    },
    "Google Ads campaign data request",
  );
  const data = await response.json();
console.error("GOOGLE ADS RESPONSE:", JSON.stringify(data, null, 2));
  if (!response.ok) {
    throw new Error(
      googleAdsErrorMessage(
        data,
        "Google Ads rejected the campaign report request.",
      ),
    );
  }

  return (Array.isArray(data) ? data : []) as SearchStreamChunk[];
}

export async function POST(request: Request) {
  let syncLogId: string | null = null;

  try {
    const user = await getCurrentUser();

    if (!user) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const clientId =
      typeof body.clientId === "string" ? body.clientId.trim() : "";
    const start = body.start;
    const end = body.end;

    if (!clientId) {
      return Response.json({ error: "clientId is required" }, { status: 400 });
    }

    if (!isDate(start) || !isDate(end) || start > end) {
      return Response.json({ error: "Invalid date range" }, { status: 400 });
    }

    if (!(await canAccessClient(clientId))) {
      return Response.json({ error: "Forbidden" }, { status: 403 });
    }

    const account = await prisma.googleAdsAccount.findFirst({
      where: { clientId, status: "active" },
      include: { googleAdsCredential: true },
      orderBy: { updatedAt: "desc" },
    });

    if (!account) {
      return Response.json(
        { error: "No active Google Ads account connected for this client" },
        { status: 404 },
      );
    }

    if (!account.googleAdsCredential) {
      return Response.json(
        {
          error:
            "Google Ads authorization is missing. Reconnect Google Ads from Connections.",
        },
        { status: 400 },
      );
    }

    const syncLog = await prisma.googleAdsSyncLog.create({
      data: {
        googleAdsAccountId: account.id,
        status: "running",
        message: `Google Ads sync started for ${start} to ${end}`,
        startedAt: new Date(),
      },
    });
    syncLogId = syncLog.id;

    const accessToken = await getGoogleAdsAccessToken(
      account.googleAdsCredential.encryptedRefreshToken,
    );
    const customerId = normalizeGoogleAdsCustomerId(account.customerId);
    const managerCustomerId = normalizeGoogleAdsCustomerId(
      account.managerCustomerId,
    );
    const chunks = await searchCampaigns(
      customerId,
      managerCustomerId,
      accessToken,
      start,
      end,
    );
    const rows = chunks.flatMap((chunk) => chunk.results || []);
    const records = rows.flatMap((row) => {
      const date = row.segments?.date;
      const campaignId = row.campaign?.id;
      const campaignName = row.campaign?.name;

      if (!date || !campaignId || !campaignName) return [];

      return [
        {
          googleAdsAccountId: account.id,
          date: parseDate(date),
          campaignId: String(campaignId),
          campaignName: String(campaignName),
          status: row.campaign?.status || null,
          channelType: row.campaign?.advertisingChannelType || null,
          dailyBudget: row.campaignBudget?.amountMicros
            ? fromMicros(row.campaignBudget.amountMicros)
            : null,
          spend: fromMicros(row.metrics?.costMicros),
          impressions: Number(row.metrics?.impressions || 0),
          clicks: Number(row.metrics?.clicks || 0),
          conversions: Number(row.metrics?.conversions || 0),
          conversionValue: Number(row.metrics?.conversionsValue || 0),
        },
      ];
    });

    const accountDetails = rows.find((row) => row.customer)?.customer;
    const finishedAt = new Date();

    await prisma.$transaction(async (tx) => {
      await tx.googleAdsCampaignMetric.deleteMany({
        where: {
          googleAdsAccountId: account.id,
          date: {
            gte: new Date(`${start}T00:00:00.000Z`),
            lte: new Date(`${end}T23:59:59.999Z`),
          },
        },
      });

      if (records.length) {
        await tx.googleAdsCampaignMetric.createMany({ data: records });
      }

      await tx.googleAdsAccount.update({
        where: { id: account.id },
        data: {
          accountName:
            accountDetails?.descriptiveName || account.accountName,
          currencyCode:
            accountDetails?.currencyCode || account.currencyCode,
          timeZone: accountDetails?.timeZone || account.timeZone,
          lastSyncedAt: finishedAt,
        },
      });

      await tx.googleAdsSyncLog.update({
        where: { id: syncLog.id },
        data: {
          status: "success",
          message: `Google Ads sync completed. Saved ${records.length} campaign rows.`,
          finishedAt,
        },
      });
    });

    return Response.json({
      success: true,
      saved: records.length,
      lastSyncedAt: finishedAt,
      message: `Google Ads sync completed. Saved ${records.length} campaign rows.`,
    });
  } catch (error) {
    if (syncLogId) {
      await prisma.googleAdsSyncLog
        .update({
          where: { id: syncLogId },
          data: {
            status: "failed",
            message:
              error instanceof Error ? error.message : "Google Ads sync failed",
            finishedAt: new Date(),
          },
        })
        .catch(() => undefined);
    }

    console.error("GOOGLE ADS SYNC ERROR:", error);
    return Response.json(
      {
        error:
          error instanceof Error ? error.message : "Google Ads sync failed",
      },
      { status: 500 },
    );
  }
}
