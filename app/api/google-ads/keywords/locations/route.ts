import { PrismaClient } from "@prisma/client";
import { canAccessClient, getCurrentUser } from "@/lib/auth/permissions";
import {
  GOOGLE_ADS_API_VERSION,
  getGoogleAdsAccessToken,
  googleAdsErrorMessage,
  normalizeGoogleAdsCustomerId,
} from "@/lib/google-ads-oauth";

const prisma = new PrismaClient();

type GeoTargetSuggestion = {
  geoTargetConstant?: {
    resourceName?: string;
    name?: string;
    canonicalName?: string;
    countryCode?: string;
    targetType?: string;
    status?: string;
  };
  reach?: string | number;
};

const text = (value: unknown) =>
  typeof value === "string" && value.trim() ? value.trim() : "";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const clientId = text(url.searchParams.get("clientId"));
    const query = text(url.searchParams.get("q"));
    const user = await getCurrentUser();

    if (!user || !clientId || !(await canAccessClient(clientId))) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (query.length < 2) {
      return Response.json(
        { error: "Enter at least two characters to search for a location." },
        { status: 400 },
      );
    }

    const account = await prisma.googleAdsAccount.findFirst({
      where: { clientId, status: "active" },
      include: { googleAdsCredential: true },
      orderBy: { updatedAt: "desc" },
    });
    if (!account) {
      return Response.json(
        { error: "Connect this client to Google Ads before searching locations." },
        { status: 400 },
      );
    }
    if (!account.googleAdsCredential) {
      return Response.json(
        { error: "Google Ads authorization is missing. Reconnect Google Ads." },
        { status: 400 },
      );
    }

    const developerToken = process.env.GOOGLE_ADS_DEVELOPER_TOKEN;
    if (!developerToken) {
      return Response.json(
        { error: "Google Ads API is not configured." },
        { status: 500 },
      );
    }

    const accessToken = await getGoogleAdsAccessToken(
      account.googleAdsCredential.encryptedRefreshToken,
    );
    const managerCustomerId = normalizeGoogleAdsCustomerId(
      account.managerCustomerId,
    );
    const headers: Record<string, string> = {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      "developer-token": developerToken,
    };
    if (managerCustomerId) headers["login-customer-id"] = managerCustomerId;

    const response = await fetch(
      `https://googleads.googleapis.com/${GOOGLE_ADS_API_VERSION}/geoTargetConstants:suggest`,
      {
        method: "POST",
        headers,
        body: JSON.stringify({
          locale: "en",
          locationNames: { names: [query] },
        }),
        cache: "no-store",
      },
    );
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(
        googleAdsErrorMessage(data, "Google could not search for that location."),
      );
    }

    const suggestions: GeoTargetSuggestion[] = Array.isArray(
      data?.geoTargetConstantSuggestions,
    )
      ? data.geoTargetConstantSuggestions
      : [];
    const locations = suggestions
      .flatMap((suggestion) => {
        const location = suggestion.geoTargetConstant;
        const geoTargetConstantId = text(location?.resourceName).replace(
          /\D/g,
          "",
        );
        const label = text(location?.canonicalName) || text(location?.name);
        const status = text(location?.status).toUpperCase();
        if (!geoTargetConstantId || !label || status === "REMOVAL_PLANNED") {
          return [];
        }
        return [
          {
            label,
            geoTargetConstantId,
            countryCode: text(location?.countryCode).toUpperCase(),
            targetType: text(location?.targetType),
            reach: Number(suggestion.reach || 0),
          },
        ];
      })
      .sort((a, b) => b.reach - a.reach)
      .slice(0, 12);

    return Response.json({ locations });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to search Google locations.",
      },
      { status: 500 },
    );
  }
}
