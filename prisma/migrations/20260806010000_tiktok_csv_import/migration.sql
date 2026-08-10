-- AlterTable
ALTER TABLE "TikTokAdsAccount" ADD COLUMN     "connectionMode" TEXT NOT NULL DEFAULT 'api',
ALTER COLUMN "encryptedToken" DROP NOT NULL;

-- AlterTable
ALTER TABLE "TikTokCampaignMetric" ADD COLUMN     "averagePlayTimePerUser" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "averagePlayTimePerVideoView" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "clicksAll" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "destinationClicks" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "videoViews100" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "videoViews25" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "videoViews2s" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "videoViews50" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "videoViews6s" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "videoViews75" DOUBLE PRECISION NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "TikTokAdGroupMetric" (
    "id" TEXT NOT NULL,
    "tiktokAdsAccountId" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "campaignId" TEXT NOT NULL,
    "adGroupId" TEXT NOT NULL,
    "adGroupName" TEXT NOT NULL,
    "status" TEXT,
    "spend" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "impressions" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "reach" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "destinationClicks" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "clicksAll" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "conversions" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "videoViews2s" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "videoViews6s" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "videoViews25" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "videoViews50" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "videoViews75" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "videoViews100" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "averagePlayTimePerUser" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "averagePlayTimePerVideoView" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TikTokAdGroupMetric_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TikTokAdMetric" (
    "id" TEXT NOT NULL,
    "tiktokAdsAccountId" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "campaignId" TEXT NOT NULL,
    "adGroupId" TEXT NOT NULL,
    "adGroupName" TEXT NOT NULL,
    "adId" TEXT NOT NULL,
    "adName" TEXT NOT NULL,
    "status" TEXT,
    "adFormat" TEXT,
    "spend" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "impressions" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "reach" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "destinationClicks" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "clicksAll" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "conversions" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "videoViews2s" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "videoViews6s" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "videoViews25" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "videoViews50" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "videoViews75" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "videoViews100" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "averagePlayTimePerUser" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "averagePlayTimePerVideoView" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TikTokAdMetric_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TikTokReportImport" (
    "id" TEXT NOT NULL,
    "tiktokAdsAccountId" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "rowsRead" INTEGER NOT NULL DEFAULT 0,
    "rowsImported" INTEGER NOT NULL DEFAULT 0,
    "rowsSkipped" INTEGER NOT NULL DEFAULT 0,
    "message" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TikTokReportImport_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TikTokAdGroupMetric_tiktokAdsAccountId_campaignId_date_idx" ON "TikTokAdGroupMetric"("tiktokAdsAccountId", "campaignId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "TikTokAdGroupMetric_tiktokAdsAccountId_date_adGroupId_key" ON "TikTokAdGroupMetric"("tiktokAdsAccountId", "date", "adGroupId");

-- CreateIndex
CREATE INDEX "TikTokAdMetric_tiktokAdsAccountId_campaignId_date_idx" ON "TikTokAdMetric"("tiktokAdsAccountId", "campaignId", "date");

-- CreateIndex
CREATE INDEX "TikTokAdMetric_adGroupId_idx" ON "TikTokAdMetric"("adGroupId");

-- CreateIndex
CREATE UNIQUE INDEX "TikTokAdMetric_tiktokAdsAccountId_date_adId_key" ON "TikTokAdMetric"("tiktokAdsAccountId", "date", "adId");

-- CreateIndex
CREATE INDEX "TikTokReportImport_tiktokAdsAccountId_createdAt_idx" ON "TikTokReportImport"("tiktokAdsAccountId", "createdAt");

-- AddForeignKey
ALTER TABLE "TikTokAdGroupMetric" ADD CONSTRAINT "TikTokAdGroupMetric_tiktokAdsAccountId_fkey" FOREIGN KEY ("tiktokAdsAccountId") REFERENCES "TikTokAdsAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TikTokAdMetric" ADD CONSTRAINT "TikTokAdMetric_tiktokAdsAccountId_fkey" FOREIGN KEY ("tiktokAdsAccountId") REFERENCES "TikTokAdsAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TikTokReportImport" ADD CONSTRAINT "TikTokReportImport_tiktokAdsAccountId_fkey" FOREIGN KEY ("tiktokAdsAccountId") REFERENCES "TikTokAdsAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;
