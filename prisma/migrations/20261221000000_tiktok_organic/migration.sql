CREATE TABLE "TikTokOrganicAccount" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "openId" TEXT NOT NULL,
    "accessToken" TEXT NOT NULL,
    "refreshToken" TEXT NOT NULL,
    "accessExpiresAt" TIMESTAMP(3) NOT NULL,
    "refreshExpiresAt" TIMESTAMP(3) NOT NULL,
    "scope" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "TikTokOrganicAccount_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "TikTokOrganicAccount_clientId_key" ON "TikTokOrganicAccount"("clientId");
ALTER TABLE "TikTokOrganicAccount" ADD CONSTRAINT "TikTokOrganicAccount_clientId_fkey"
  FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "TikTokOrganicAccount" ENABLE ROW LEVEL SECURITY;
