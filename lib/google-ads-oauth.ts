import { decryptGoogleAdsRefreshToken } from "@/lib/google-ads-token";

export const GOOGLE_ADS_OAUTH_STATE_COOKIE = "google_ads_oauth_state";
export const GOOGLE_ADS_API_VERSION =
  process.env.GOOGLE_ADS_API_VERSION || "v25";
export const GOOGLE_ADS_SCOPE =
  "https://www.googleapis.com/auth/adwords";

export function normalizeGoogleAdsCustomerId(
  value: string | null | undefined,
) {
  return (value || "").replace(/\D/g, "");
}

export function googleAdsErrorMessage(data: any, fallback: string) {
  return (
    data?.error?.message ||
    data?.error_description ||
    data?.message ||
    fallback
  );
}

export function googleAdsRedirectUri(request: Request) {
  return (
    process.env.GOOGLE_ADS_REDIRECT_URI ||
    new URL("/api/google-ads/oauth/callback", request.url).toString()
  );
}

export function googleAdsOAuthAppCredentials() {
  const clientId = process.env.GOOGLE_ADS_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_ADS_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    throw new Error(
      "Google OAuth is not configured. Add GOOGLE_ADS_CLIENT_ID and GOOGLE_ADS_CLIENT_SECRET.",
    );
  }

  return { clientId, clientSecret };
}

const TRANSIENT_GOOGLE_STATUS_CODES = new Set([429, 500, 502, 503, 504]);

export async function fetchGoogleWithRetry(
  url: string,
  init: RequestInit,
  context: string,
) {
  const maxAttempts = 3;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const response = await fetch(url, init);

      if (
        !TRANSIENT_GOOGLE_STATUS_CODES.has(response.status) ||
        attempt === maxAttempts
      ) {
        return response;
      }
    } catch (error) {
      if (attempt === maxAttempts) {
        throw new Error(
          `${context} could not reach Google. Please try again.`,
          { cause: error },
        );
      }
    }

    await new Promise((resolve) => setTimeout(resolve, attempt * 500));
  }

  throw new Error(`${context} could not reach Google. Please try again.`);
}

export async function getGoogleAdsAccessToken(
  encryptedRefreshToken: string,
) {
  const { clientId, clientSecret } = googleAdsOAuthAppCredentials();
  const refreshToken = decryptGoogleAdsRefreshToken(encryptedRefreshToken);
  const response = await fetchGoogleWithRetry(
    "https://oauth2.googleapis.com/token",
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "refresh_token",
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: refreshToken,
      }),
      cache: "no-store",
    },
    "Google Ads authorization refresh",
  );
  const data = await response.json();

  if (!response.ok || !data.access_token) {
    const message = googleAdsErrorMessage(
      data,
      "Unable to refresh the Google Ads access token.",
    );
    throw new Error(
      /invalid_grant/i.test(String(data?.error || ""))
        ? "Google Ads authorization expired or was revoked. Reconnect Google Ads."
        : message,
    );
  }

  return String(data.access_token);
}

export async function listAccessibleGoogleAdsCustomerIds(
  accessToken: string,
) {
  const developerToken = process.env.GOOGLE_ADS_DEVELOPER_TOKEN;

  if (!developerToken) {
    throw new Error(
      "Google Ads API is not configured. Add GOOGLE_ADS_DEVELOPER_TOKEN.",
    );
  }

  const response = await fetch(
    `https://googleads.googleapis.com/${GOOGLE_ADS_API_VERSION}/customers:listAccessibleCustomers`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "developer-token": developerToken,
      },
      cache: "no-store",
    },
  );
  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      googleAdsErrorMessage(
        data,
        "Unable to list the Google Ads accounts available to this user.",
      ),
    );
  }

  return (Array.isArray(data?.resourceNames) ? data.resourceNames : [])
    .map((resourceName: unknown) =>
      typeof resourceName === "string"
        ? normalizeGoogleAdsCustomerId(resourceName)
        : "",
    )
    .filter((customerId: string) => /^\d{10}$/.test(customerId));
}
