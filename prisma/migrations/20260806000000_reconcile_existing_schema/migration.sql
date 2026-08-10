-- DropIndex
DROP INDEX "DailyMetric_assetId_date_metricName_key";

-- AlterTable
ALTER TABLE "ClientAsset" ADD COLUMN     "currency" TEXT,
ADD COLUMN     "latestSync" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "User" ALTER COLUMN "role" SET DEFAULT 'user';

-- CreateTable
CREATE TABLE "AdCampaignMetric" (
    "id" TEXT NOT NULL,
    "assetId" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "campaignId" TEXT NOT NULL,
    "campaignName" TEXT NOT NULL,
    "spend" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "impressions" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "clicks" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "reach" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "ctr" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "cpc" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "cpm" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "costPerResult" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "dailyBudget" DOUBLE PRECISION,
    "lifetimeBudget" DOUBLE PRECISION,
    "objective" TEXT,
    "platform" TEXT,
    "resultType" TEXT,
    "results" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "status" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "frequency" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "linkClicks" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "messagingConversationsStarted" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "newMessagingContacts" DOUBLE PRECISION NOT NULL DEFAULT 0,

    CONSTRAINT "AdCampaignMetric_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AdMetric" (
    "id" TEXT NOT NULL,
    "assetId" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "campaignId" TEXT NOT NULL,
    "campaignName" TEXT,
    "adSetId" TEXT NOT NULL,
    "adSetName" TEXT,
    "adId" TEXT NOT NULL,
    "adName" TEXT NOT NULL,
    "status" TEXT,
    "platform" TEXT,
    "spend" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "impressions" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "clicks" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "reach" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "ctr" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "cpc" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "cpm" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "results" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "resultType" TEXT,
    "costPerResult" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "frequency" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "linkClicks" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "messagingConversationsStarted" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "newMessagingContacts" DOUBLE PRECISION NOT NULL DEFAULT 0,

    CONSTRAINT "AdMetric_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AdSetMetric" (
    "id" TEXT NOT NULL,
    "assetId" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "campaignId" TEXT NOT NULL,
    "campaignName" TEXT,
    "adSetId" TEXT NOT NULL,
    "adSetName" TEXT NOT NULL,
    "status" TEXT,
    "platform" TEXT,
    "dailyBudget" DOUBLE PRECISION,
    "lifetimeBudget" DOUBLE PRECISION,
    "spend" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "impressions" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "clicks" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "reach" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "ctr" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "cpc" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "cpm" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "results" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "resultType" TEXT,
    "costPerResult" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "frequency" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "linkClicks" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "messagingConversationsStarted" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "newMessagingContacts" DOUBLE PRECISION NOT NULL DEFAULT 0,

    CONSTRAINT "AdSetMetric_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AudienceBreakdown" (
    "id" TEXT NOT NULL,
    "assetId" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "ageGroup" TEXT NOT NULL,
    "gender" TEXT NOT NULL,
    "value" DOUBLE PRECISION NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AudienceBreakdown_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CityBreakdown" (
    "id" TEXT NOT NULL,
    "assetId" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "city" TEXT NOT NULL,
    "value" DOUBLE PRECISION NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CityBreakdown_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GaDailyMetric" (
    "id" TEXT NOT NULL,
    "gaPropertyId" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "source" TEXT,
    "medium" TEXT,
    "landingPage" TEXT,
    "sessions" INTEGER NOT NULL DEFAULT 0,
    "users" INTEGER NOT NULL DEFAULT 0,
    "conversions" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "engagedSessions" INTEGER NOT NULL DEFAULT 0,
    "engagementRate" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "userEngagementDuration" DOUBLE PRECISION NOT NULL DEFAULT 0,

    CONSTRAINT "GaDailyMetric_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GaProperty" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "propertyId" TEXT NOT NULL,
    "propertyName" TEXT,
    "status" TEXT NOT NULL DEFAULT 'active',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "lastSyncedAt" TIMESTAMP(3),

    CONSTRAINT "GaProperty_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GaSyncLog" (
    "id" TEXT NOT NULL,
    "gaPropertyId" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "message" TEXT,
    "startedAt" TIMESTAMP(3) NOT NULL,
    "finishedAt" TIMESTAMP(3),

    CONSTRAINT "GaSyncLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GoogleAdsAccount" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "accountName" TEXT,
    "managerCustomerId" TEXT,
    "currencyCode" TEXT,
    "timeZone" TEXT,
    "status" TEXT NOT NULL DEFAULT 'active',
    "lastSyncedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "googleAdsCredentialId" TEXT,

    CONSTRAINT "GoogleAdsAccount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GoogleAdsCampaignMetric" (
    "id" TEXT NOT NULL,
    "googleAdsAccountId" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "campaignId" TEXT NOT NULL,
    "campaignName" TEXT NOT NULL,
    "status" TEXT,
    "channelType" TEXT,
    "dailyBudget" DOUBLE PRECISION,
    "spend" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "impressions" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "clicks" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "conversions" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "conversionValue" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GoogleAdsCampaignMetric_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GoogleAdsCredential" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "connectedByUserId" TEXT NOT NULL,
    "googleEmail" TEXT,
    "encryptedRefreshToken" TEXT NOT NULL,
    "scopes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GoogleAdsCredential_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GoogleAdsSyncLog" (
    "id" TEXT NOT NULL,
    "googleAdsAccountId" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "message" TEXT,
    "startedAt" TIMESTAMP(3) NOT NULL,
    "finishedAt" TIMESTAMP(3),

    CONSTRAINT "GoogleAdsSyncLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GoogleKeyword" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "property" TEXT NOT NULL DEFAULT '',
    "country" TEXT NOT NULL DEFAULT '',
    "keywordType" TEXT NOT NULL DEFAULT '',
    "keyword" TEXT NOT NULL,
    "volume12m" INTEGER,
    "volume3m" INTEGER,
    "competition" TEXT,
    "competitionIndex" INTEGER,
    "lowBid" DOUBLE PRECISION,
    "highBid" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GoogleKeyword_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GoogleKeywordSettings" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "dailyBudget" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GoogleKeywordSettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GoogleKeywordSource" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "country" TEXT NOT NULL,
    "keyword" TEXT NOT NULL,
    "volume12m" INTEGER,
    "volume3m" INTEGER,
    "competition" TEXT,
    "competitionIndex" INTEGER,
    "lowBid" DOUBLE PRECISION,
    "highBid" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GoogleKeywordSource_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PendingMetaConnection" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "userToken" TEXT NOT NULL,
    "pagesJson" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PendingMetaConnection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TikTokAdsAccount" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "advertiserId" TEXT NOT NULL,
    "advertiserName" TEXT,
    "currencyCode" TEXT,
    "timeZone" TEXT,
    "encryptedToken" TEXT NOT NULL,
    "tokenExpiresAt" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'active',
    "lastSyncedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TikTokAdsAccount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TikTokAdsSyncLog" (
    "id" TEXT NOT NULL,
    "tiktokAdsAccountId" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "message" TEXT,
    "startedAt" TIMESTAMP(3) NOT NULL,
    "finishedAt" TIMESTAMP(3),

    CONSTRAINT "TikTokAdsSyncLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TikTokCampaignMetric" (
    "id" TEXT NOT NULL,
    "tiktokAdsAccountId" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "campaignId" TEXT NOT NULL,
    "campaignName" TEXT NOT NULL,
    "status" TEXT,
    "objective" TEXT,
    "budget" DOUBLE PRECISION,
    "budgetMode" TEXT,
    "spend" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "impressions" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "reach" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "clicks" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "conversions" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "videoViews" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "likes" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "comments" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "shares" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TikTokCampaignMetric_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserClient" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserClient_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AdCampaignMetric_assetId_date_campaignId_key" ON "AdCampaignMetric"("assetId" ASC, "date" ASC, "campaignId" ASC);

-- CreateIndex
CREATE INDEX "AdCampaignMetric_assetId_date_idx" ON "AdCampaignMetric"("assetId" ASC, "date" ASC);

-- CreateIndex
CREATE INDEX "AdCampaignMetric_campaignId_idx" ON "AdCampaignMetric"("campaignId" ASC);

-- CreateIndex
CREATE INDEX "AdCampaignMetric_status_idx" ON "AdCampaignMetric"("status" ASC);

-- CreateIndex
CREATE INDEX "AdMetric_adId_idx" ON "AdMetric"("adId" ASC);

-- CreateIndex
CREATE INDEX "AdMetric_adSetId_idx" ON "AdMetric"("adSetId" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "AdMetric_assetId_date_adId_key" ON "AdMetric"("assetId" ASC, "date" ASC, "adId" ASC);

-- CreateIndex
CREATE INDEX "AdMetric_assetId_date_idx" ON "AdMetric"("assetId" ASC, "date" ASC);

-- CreateIndex
CREATE INDEX "AdMetric_campaignId_idx" ON "AdMetric"("campaignId" ASC);

-- CreateIndex
CREATE INDEX "AdMetric_status_idx" ON "AdMetric"("status" ASC);

-- CreateIndex
CREATE INDEX "AdSetMetric_adSetId_idx" ON "AdSetMetric"("adSetId" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "AdSetMetric_assetId_date_adSetId_key" ON "AdSetMetric"("assetId" ASC, "date" ASC, "adSetId" ASC);

-- CreateIndex
CREATE INDEX "AdSetMetric_assetId_date_idx" ON "AdSetMetric"("assetId" ASC, "date" ASC);

-- CreateIndex
CREATE INDEX "AdSetMetric_campaignId_idx" ON "AdSetMetric"("campaignId" ASC);

-- CreateIndex
CREATE INDEX "AdSetMetric_status_idx" ON "AdSetMetric"("status" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "AudienceBreakdown_assetId_date_ageGroup_gender_key" ON "AudienceBreakdown"("assetId" ASC, "date" ASC, "ageGroup" ASC, "gender" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "CityBreakdown_assetId_date_city_key" ON "CityBreakdown"("assetId" ASC, "date" ASC, "city" ASC);

-- CreateIndex
CREATE INDEX "GaDailyMetric_gaPropertyId_date_idx" ON "GaDailyMetric"("gaPropertyId" ASC, "date" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "GaDailyMetric_gaPropertyId_date_source_medium_landingPage_key" ON "GaDailyMetric"("gaPropertyId" ASC, "date" ASC, "source" ASC, "medium" ASC, "landingPage" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "GaProperty_clientId_propertyId_key" ON "GaProperty"("clientId" ASC, "propertyId" ASC);

-- CreateIndex
CREATE INDEX "GaSyncLog_gaPropertyId_startedAt_idx" ON "GaSyncLog"("gaPropertyId" ASC, "startedAt" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "GoogleAdsAccount_clientId_customerId_key" ON "GoogleAdsAccount"("clientId" ASC, "customerId" ASC);

-- CreateIndex
CREATE INDEX "GoogleAdsAccount_clientId_status_idx" ON "GoogleAdsAccount"("clientId" ASC, "status" ASC);

-- CreateIndex
CREATE INDEX "GoogleAdsAccount_googleAdsCredentialId_idx" ON "GoogleAdsAccount"("googleAdsCredentialId" ASC);

-- CreateIndex
CREATE INDEX "GoogleAdsCampaignMetric_campaignId_idx" ON "GoogleAdsCampaignMetric"("campaignId" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "GoogleAdsCampaignMetric_googleAdsAccountId_date_campaignId_key" ON "GoogleAdsCampaignMetric"("googleAdsAccountId" ASC, "date" ASC, "campaignId" ASC);

-- CreateIndex
CREATE INDEX "GoogleAdsCampaignMetric_googleAdsAccountId_date_idx" ON "GoogleAdsCampaignMetric"("googleAdsAccountId" ASC, "date" ASC);

-- CreateIndex
CREATE INDEX "GoogleAdsCampaignMetric_status_idx" ON "GoogleAdsCampaignMetric"("status" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "GoogleAdsCredential_clientId_key" ON "GoogleAdsCredential"("clientId" ASC);

-- CreateIndex
CREATE INDEX "GoogleAdsCredential_connectedByUserId_idx" ON "GoogleAdsCredential"("connectedByUserId" ASC);

-- CreateIndex
CREATE INDEX "GoogleAdsSyncLog_googleAdsAccountId_startedAt_idx" ON "GoogleAdsSyncLog"("googleAdsAccountId" ASC, "startedAt" ASC);

-- CreateIndex
CREATE INDEX "GoogleKeyword_clientId_country_idx" ON "GoogleKeyword"("clientId" ASC, "country" ASC);

-- CreateIndex
CREATE INDEX "GoogleKeyword_clientId_idx" ON "GoogleKeyword"("clientId" ASC);

-- CreateIndex
CREATE INDEX "GoogleKeyword_clientId_keywordType_idx" ON "GoogleKeyword"("clientId" ASC, "keywordType" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "GoogleKeyword_clientId_property_country_keywordType_keyword_key" ON "GoogleKeyword"("clientId" ASC, "property" ASC, "country" ASC, "keywordType" ASC, "keyword" ASC);

-- CreateIndex
CREATE INDEX "GoogleKeyword_clientId_property_idx" ON "GoogleKeyword"("clientId" ASC, "property" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "GoogleKeywordSettings_clientId_key" ON "GoogleKeywordSettings"("clientId" ASC);

-- CreateIndex
CREATE INDEX "GoogleKeywordSource_clientId_country_idx" ON "GoogleKeywordSource"("clientId" ASC, "country" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "GoogleKeywordSource_clientId_country_keyword_key" ON "GoogleKeywordSource"("clientId" ASC, "country" ASC, "keyword" ASC);

-- CreateIndex
CREATE INDEX "GoogleKeywordSource_clientId_keyword_idx" ON "GoogleKeywordSource"("clientId" ASC, "keyword" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "TikTokAdsAccount_clientId_advertiserId_key" ON "TikTokAdsAccount"("clientId" ASC, "advertiserId" ASC);

-- CreateIndex
CREATE INDEX "TikTokAdsAccount_clientId_status_idx" ON "TikTokAdsAccount"("clientId" ASC, "status" ASC);

-- CreateIndex
CREATE INDEX "TikTokAdsSyncLog_tiktokAdsAccountId_startedAt_idx" ON "TikTokAdsSyncLog"("tiktokAdsAccountId" ASC, "startedAt" ASC);

-- CreateIndex
CREATE INDEX "TikTokCampaignMetric_campaignId_idx" ON "TikTokCampaignMetric"("campaignId" ASC);

-- CreateIndex
CREATE INDEX "TikTokCampaignMetric_status_idx" ON "TikTokCampaignMetric"("status" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "TikTokCampaignMetric_tiktokAdsAccountId_date_campaignId_key" ON "TikTokCampaignMetric"("tiktokAdsAccountId" ASC, "date" ASC, "campaignId" ASC);

-- CreateIndex
CREATE INDEX "TikTokCampaignMetric_tiktokAdsAccountId_date_idx" ON "TikTokCampaignMetric"("tiktokAdsAccountId" ASC, "date" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "UserClient_userId_clientId_key" ON "UserClient"("userId" ASC, "clientId" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "DailyMetric_assetId_metricName_date_key" ON "DailyMetric"("assetId" ASC, "metricName" ASC, "date" ASC);

-- AddForeignKey
ALTER TABLE "GaDailyMetric" ADD CONSTRAINT "GaDailyMetric_gaPropertyId_fkey" FOREIGN KEY ("gaPropertyId") REFERENCES "GaProperty"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GaProperty" ADD CONSTRAINT "GaProperty_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GaSyncLog" ADD CONSTRAINT "GaSyncLog_gaPropertyId_fkey" FOREIGN KEY ("gaPropertyId") REFERENCES "GaProperty"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GoogleAdsAccount" ADD CONSTRAINT "GoogleAdsAccount_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GoogleAdsAccount" ADD CONSTRAINT "GoogleAdsAccount_googleAdsCredentialId_fkey" FOREIGN KEY ("googleAdsCredentialId") REFERENCES "GoogleAdsCredential"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GoogleAdsCampaignMetric" ADD CONSTRAINT "GoogleAdsCampaignMetric_googleAdsAccountId_fkey" FOREIGN KEY ("googleAdsAccountId") REFERENCES "GoogleAdsAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GoogleAdsCredential" ADD CONSTRAINT "GoogleAdsCredential_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GoogleAdsCredential" ADD CONSTRAINT "GoogleAdsCredential_connectedByUserId_fkey" FOREIGN KEY ("connectedByUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GoogleAdsSyncLog" ADD CONSTRAINT "GoogleAdsSyncLog_googleAdsAccountId_fkey" FOREIGN KEY ("googleAdsAccountId") REFERENCES "GoogleAdsAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GoogleKeyword" ADD CONSTRAINT "GoogleKeyword_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GoogleKeywordSettings" ADD CONSTRAINT "GoogleKeywordSettings_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GoogleKeywordSource" ADD CONSTRAINT "GoogleKeywordSource_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TikTokAdsAccount" ADD CONSTRAINT "TikTokAdsAccount_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TikTokAdsSyncLog" ADD CONSTRAINT "TikTokAdsSyncLog_tiktokAdsAccountId_fkey" FOREIGN KEY ("tiktokAdsAccountId") REFERENCES "TikTokAdsAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TikTokCampaignMetric" ADD CONSTRAINT "TikTokCampaignMetric_tiktokAdsAccountId_fkey" FOREIGN KEY ("tiktokAdsAccountId") REFERENCES "TikTokAdsAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserClient" ADD CONSTRAINT "UserClient_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserClient" ADD CONSTRAINT "UserClient_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
