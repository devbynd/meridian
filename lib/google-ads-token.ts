import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
} from "node:crypto";

const ALGORITHM = "aes-256-gcm";

function encryptionKey() {
  const rawKey = process.env.GOOGLE_ADS_TOKEN_ENCRYPTION_KEY;

  if (!rawKey) {
    throw new Error(
      "GOOGLE_ADS_TOKEN_ENCRYPTION_KEY is missing from the server environment.",
    );
  }

  const key = Buffer.from(rawKey, "base64");

  if (key.length !== 32) {
    throw new Error(
      "GOOGLE_ADS_TOKEN_ENCRYPTION_KEY must be a base64-encoded 32-byte key.",
    );
  }

  return key;
}

export function encryptGoogleAdsRefreshToken(refreshToken: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv(ALGORITHM, encryptionKey(), iv);
  const ciphertext = Buffer.concat([
    cipher.update(refreshToken, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return [
    iv.toString("base64url"),
    authTag.toString("base64url"),
    ciphertext.toString("base64url"),
  ].join(".");
}

export function decryptGoogleAdsRefreshToken(payload: string) {
  const [ivPart, authTagPart, ciphertextPart] = payload.split(".");

  if (!ivPart || !authTagPart || !ciphertextPart) {
    throw new Error("The stored Google Ads authorization is invalid.");
  }

  const decipher = createDecipheriv(
    ALGORITHM,
    encryptionKey(),
    Buffer.from(ivPart, "base64url"),
  );
  decipher.setAuthTag(Buffer.from(authTagPart, "base64url"));

  return Buffer.concat([
    decipher.update(Buffer.from(ciphertextPart, "base64url")),
    decipher.final(),
  ]).toString("utf8");
}
