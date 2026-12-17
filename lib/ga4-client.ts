import { BetaAnalyticsDataClient } from "@google-analytics/data";

// On Vercel there is no service-account key file on disk, so the key's JSON
// can be provided in GOOGLE_SERVICE_ACCOUNT_JSON instead. Locally, the client
// keeps using GOOGLE_APPLICATION_CREDENTIALS (the key file path) as before.
export function createGa4Client() {
  const json = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  if (!json) return new BetaAnalyticsDataClient();

  const credentials = JSON.parse(json);
  return new BetaAnalyticsDataClient({
    credentials: {
      client_email: credentials.client_email,
      private_key: credentials.private_key,
    },
    projectId: credentials.project_id,
  });
}
