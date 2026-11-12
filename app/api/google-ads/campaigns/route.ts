import { prisma } from "@/lib/prisma";
import { canAccessClient, getCurrentUser } from "@/lib/auth/permissions";



type Totals = {
  spend: number;
  impressions: number;
  clicks: number;
  conversions: number;
  conversionValue: number;
};

type CampaignTotals = Totals & {
  campaignId: string;
  campaignName: string;
  status: string | null;
  channelType: string | null;
  dailyBudget: number | null;
};

function emptyTotals(): Totals {
  return {
    spend: 0,
    impressions: 0,
    clicks: 0,
    conversions: 0,
    conversionValue: 0,
  };
}

function addTotals(target: Totals, source: Totals) {
  target.spend += Number(source.spend || 0);
  target.impressions += Number(source.impressions || 0);
  target.clicks += Number(source.clicks || 0);
  target.conversions += Number(source.conversions || 0);
  target.conversionValue += Number(source.conversionValue || 0);
}

function withDerived<T extends Totals>(row: T) {
  return {
    ...row,
    ctr: row.impressions > 0 ? (row.clicks / row.impressions) * 100 : 0,
    cpc: row.clicks > 0 ? row.spend / row.clicks : 0,
    costPerConversion:
      row.conversions > 0 ? row.spend / row.conversions : 0,
  };
}

function parseDateRange(start: string | null, end: string | null) {
  const date: { gte?: Date; lte?: Date } = {};

  if (start) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(start)) {
      throw new Error("Invalid start date");
    }
    date.gte = new Date(`${start}T00:00:00.000Z`);
  }

  if (end) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(end)) {
      throw new Error("Invalid end date");
    }
    date.lte = new Date(`${end}T23:59:59.999Z`);
  }

  if (
    date.gte &&
    date.lte &&
    date.gte.getTime() > date.lte.getTime()
  ) {
    throw new Error("The start date must be before the end date");
  }

  return Object.keys(date).length ? date : undefined;
}

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const clientId = searchParams.get("clientId");
    const start = searchParams.get("start");
    const end = searchParams.get("end");

    if (!clientId) {
      return Response.json({ error: "clientId is required" }, { status: 400 });
    }

    if (!(await canAccessClient(clientId))) {
      return Response.json({ error: "Forbidden" }, { status: 403 });
    }

    const account = await prisma.googleAdsAccount.findFirst({
      where: { clientId, status: "active" },
      orderBy: { updatedAt: "desc" },
    });

    if (!account) {
      return Response.json({
        connected: false,
        account: null,
        campaigns: [],
        summary: withDerived(emptyTotals()),
        currency: "USD",
        lastSyncedAt: null,
      });
    }

    const date = parseDateRange(start, end);
    const bounds = await prisma.googleAdsCampaignMetric.aggregate({
      where: { googleAdsAccountId: account.id },
      _min: { date: true },
      _max: { date: true },
    });
    const rows = await prisma.googleAdsCampaignMetric.findMany({
      where: {
        googleAdsAccountId: account.id,
        ...(date ? { date } : {}),
      },
      orderBy: { date: "asc" },
    });

    const campaignMap = new Map<string, CampaignTotals>();
    const summary = emptyTotals();

    for (const row of rows) {
      const campaign = campaignMap.get(row.campaignId) || {
        campaignId: row.campaignId,
        campaignName: row.campaignName,
        status: row.status,
        channelType: row.channelType,
        dailyBudget: row.dailyBudget,
        ...emptyTotals(),
      };

      campaign.campaignName = row.campaignName;
      campaign.status = row.status;
      campaign.channelType = row.channelType;
      campaign.dailyBudget = row.dailyBudget;
      addTotals(campaign, row);
      addTotals(summary, row);
      campaignMap.set(row.campaignId, campaign);
    }

    const campaigns = Array.from(campaignMap.values())
      .map(withDerived)
      .sort((left, right) => right.spend - left.spend);

    return Response.json({
      connected: Boolean(account.googleAdsCredentialId),
      requiresReconnect: !account.googleAdsCredentialId,
      account: {
        id: account.id,
        customerId: account.customerId,
        accountName: account.accountName,
        managerCustomerId: account.managerCustomerId,
      },
      campaigns,
      summary: withDerived(summary),
      currency: account.currencyCode || "USD",
      timeZone: account.timeZone,
      lastSyncedAt: account.lastSyncedAt,
      availableStart: bounds._min.date?.toISOString().slice(0, 10) || null,
      availableEnd: bounds._max.date?.toISOString().slice(0, 10) || null,
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Failed to load Google Ads campaigns";
    const status = message.startsWith("Invalid") ? 400 : 500;
    return Response.json({ error: message }, { status });
  }
}
