import crypto from "node:crypto";

export const TIKTOK_API_BASE =
  process.env.TIKTOK_ADS_API_BASE || "https://business-api.tiktok.com/open_api/v1.3";

function encryptionKey() {
  const secret = process.env.TIKTOK_TOKEN_ENCRYPTION_KEY;
  if (!secret) {
    throw new Error("Add TIKTOK_TOKEN_ENCRYPTION_KEY to the environment.");
  }
  return crypto.createHash("sha256").update(secret).digest();
}

export function encryptTikTokToken(token: string) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const encrypted = Buffer.concat([
    cipher.update(token, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return [iv, tag, encrypted].map((value) => value.toString("base64url")).join(".");
}

export function decryptTikTokToken(payload: string) {
  const [ivValue, tagValue, encryptedValue] = payload.split(".");
  if (!ivValue || !tagValue || !encryptedValue) {
    throw new Error("The saved TikTok access token is invalid.");
  }
  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    encryptionKey(),
    Buffer.from(ivValue, "base64url"),
  );
  decipher.setAuthTag(Buffer.from(tagValue, "base64url"));
  return Buffer.concat([
    decipher.update(Buffer.from(encryptedValue, "base64url")),
    decipher.final(),
  ]).toString("utf8");
}

export async function tikTokRequest<T>(
  path: string,
  accessToken: string,
  parameters: Record<string, string>,
) {
  const query = new URLSearchParams(parameters);
  let response: Response;
  try {
    response = await fetch(`${TIKTOK_API_BASE}${path}?${query}`, {
      headers: { "Access-Token": accessToken },
      cache: "no-store",
    });
  } catch (error) {
    const cause = error instanceof Error && error.cause instanceof Error ? error.cause.message : "Network request failed";
    console.error(`TikTok request ${path} failed: ${cause}`);
    throw new Error(`Could not reach TikTok while requesting ${path}. Check the server connection and try again.`);
  }
  const payload = await response.json();

  if (!response.ok || payload.code !== 0) {
    throw new Error(
      payload.message || payload.data?.message || "TikTok Ads API request failed.",
    );
  }
  return payload.data as T;
}
