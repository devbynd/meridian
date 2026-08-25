import { PrismaClient } from "@prisma/client";
import {
  GOOGLE_ADS_API_VERSION,
  getGoogleAdsAccessToken,
  googleAdsErrorMessage,
  normalizeGoogleAdsCustomerId,
} from "@/lib/google-ads-oauth";

const prisma = new PrismaClient();

export type KeywordLocationOption = {
  label: string;
  geoTargetConstantId: string;
};

export type GoogleKeywordMetrics = {
  avgMonthlySearches: number | null;
  volume12m: number | null;
  volume3m: number | null;
  competition: string | null;
  competitionIndex: number | null;
  lowBid: number | null;
  highBid: number | null;
  monthlyVolumes: Array<{
    year: number;
    month: string;
    monthlySearches: number;
  }>;
  status: "synced" | "insufficient_data";
  syncedAt: Date;
};

type HistoricalMetricResult = {
  text?: string;
  closeVariants?: string[];
  keywordMetrics?: {
    avgMonthlySearches?: string | number;
    competition?: string;
    competitionIndex?: string | number;
    lowTopOfPageBidMicros?: string | number;
    highTopOfPageBidMicros?: string | number;
    monthlySearchVolumes?: Array<{
      year?: string | number;
      month?: string;
      monthlySearches?: string | number;
    }>;
  };
};

const asNumber = (value: unknown) => {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const resourceId = (value: string) => value.replace(/\D/g, "");

const titleCaseCompetition = (value: unknown) => {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toUpperCase();
  if (
    !normalized ||
    normalized.endsWith("UNSPECIFIED") ||
    normalized.endsWith("UNKNOWN")
  ) {
    return null;
  }
  const name = normalized.split("_").at(-1) || normalized;
  return name.charAt(0) + name.slice(1).toLowerCase();
};

function normalizeMetrics(
  result: HistoricalMetricResult,
): GoogleKeywordMetrics {
  const source = result.keywordMetrics || {};
  const monthlyVolumes = (source.monthlySearchVolumes || [])
    .map((item) => ({
      year: Math.round(asNumber(item.year) || 0),
      month: String(item.month || ""),
      monthlySearches: Math.round(asNumber(item.monthlySearches) || 0),
    }))
    .filter((item) => item.year > 0 && item.month)
    .sort((a, b) => {
      if (a.year !== b.year) return b.year - a.year;
      return monthNumber(b.month) - monthNumber(a.month);
    });

  const recentThree = monthlyVolumes.slice(0, 3);
  const volume3m = recentThree.length
    ? Math.round(
        recentThree.reduce((sum, item) => sum + item.monthlySearches, 0) /
          recentThree.length,
      )
    : null;
const avgMonthlySearches = asNumber(source.avgMonthlySearches);
const volume12m = avgMonthlySearches;
  const competitionIndex = asNumber(source.competitionIndex);
  const lowBidMicros = asNumber(source.lowTopOfPageBidMicros);
  const highBidMicros = asNumber(source.highTopOfPageBidMicros);
  const competition = titleCaseCompetition(source.competition);
  const hasData =
    volume12m !== null ||
    volume3m !== null ||
    competition !== null ||
    competitionIndex !== null ||
    lowBidMicros !== null ||
    highBidMicros !== null;

return {
  avgMonthlySearches:
    avgMonthlySearches === null
      ? null
      : Math.round(avgMonthlySearches),
  volume12m: volume12m === null ? null : Math.round(volume12m),
    volume3m,
    competition,
    competitionIndex:
      competitionIndex === null ? null : Math.round(competitionIndex),
    lowBid: lowBidMicros === null ? null : lowBidMicros / 1_000_000,
    highBid: highBidMicros === null ? null : highBidMicros / 1_000_000,
    monthlyVolumes,
    status: hasData ? "synced" : "insufficient_data",
    syncedAt: new Date(),
  };
}

function monthNumber(month: string) {
  const names = [
    "JANUARY",
    "FEBRUARY",
    "MARCH",
    "APRIL",
    "MAY",
    "JUNE",
    "JULY",
    "AUGUST",
    "SEPTEMBER",
    "OCTOBER",
    "NOVEMBER",
    "DECEMBER",
  ];
  const index = names.indexOf(month.toUpperCase().split("_").at(-1) || month);
  return index + 1;
}

export async function generateKeywordHistoricalMetrics(options: {
  clientId: string;
  keywords: string[];
  geoTargetConstantId: string;
  languageConstantId?: string;
  keywordPlanNetwork?: string;
}) {
  const keywords = Array.from(
    new Set(options.keywords.map((keyword) => keyword.trim()).filter(Boolean)),
  );

  if (!keywords.length) return new Map<string, GoogleKeywordMetrics>();

  const geoTargetConstantId = resourceId(options.geoTargetConstantId);
  if (!geoTargetConstantId) {
    throw new Error(
      "The selected search location is missing its Google Geo Target ID. Update it in Keyword Settings.",
    );
  }

  const account = await prisma.googleAdsAccount.findFirst({
    where: { clientId: options.clientId, status: "active" },
    include: { googleAdsCredential: true },
    orderBy: { updatedAt: "desc" },
  });

  if (!account) {
    throw new Error(
      "No active Google Ads account is connected for this client.",
    );
  }
  if (!account.googleAdsCredential) {
    throw new Error(
      "Google Ads authorization is missing. Reconnect Google Ads from Connections.",
    );
  }

  const developerToken = process.env.GOOGLE_ADS_DEVELOPER_TOKEN;
  if (!developerToken) {
    throw new Error(
      "Google Ads API is not configured. Add GOOGLE_ADS_DEVELOPER_TOKEN.",
    );
  }

  const customerId = normalizeGoogleAdsCustomerId(account.customerId);
  const managerCustomerId = normalizeGoogleAdsCustomerId(
    account.managerCustomerId,
  );
  const languageConstantId =
    resourceId(options.languageConstantId || "1000") || "1000";
  const accessToken = await getGoogleAdsAccessToken(
    account.googleAdsCredential.encryptedRefreshToken,
  );
  const headers: Record<string, string> = {
    Authorization: `Bearer ${accessToken}`,
    "Content-Type": "application/json",
    "developer-token": developerToken,
  };
  if (managerCustomerId) headers["login-customer-id"] = managerCustomerId;

  const response = await fetch(
    `https://googleads.googleapis.com/${GOOGLE_ADS_API_VERSION}/customers/${customerId}:generateKeywordHistoricalMetrics`,
    {
      method: "POST",
      headers,
      body: JSON.stringify({
        keywords,
        geoTargetConstants: [`geoTargetConstants/${geoTargetConstantId}`],
        language: `languageConstants/${languageConstantId}`,
        keywordPlanNetwork: options.keywordPlanNetwork || "GOOGLE_SEARCH",
      }),
      cache: "no-store",
    },
  );
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      googleAdsErrorMessage(
        data,
        "Google Ads rejected the keyword historical metrics request.",
      ),
    );
  }

  const byKeyword = new Map<string, GoogleKeywordMetrics>();
  const results: HistoricalMetricResult[] = Array.isArray(data?.results)
    ? data.results
    : [];

  for (const result of results) {
    const metrics = normalizeMetrics(result);
    const variants = [result.text, ...(result.closeVariants || [])]
      .filter((value): value is string => typeof value === "string")
      .map((value) => value.trim().toLowerCase());
    for (const variant of variants) byKeyword.set(variant, metrics);
  }

  return byKeyword;
}
