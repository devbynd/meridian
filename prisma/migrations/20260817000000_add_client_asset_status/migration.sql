ALTER TABLE "ClientAsset" ADD COLUMN "status" TEXT NOT NULL DEFAULT 'active';

CREATE INDEX "ClientAsset_clientId_platform_status_idx" ON "ClientAsset"("clientId", "platform", "status");
