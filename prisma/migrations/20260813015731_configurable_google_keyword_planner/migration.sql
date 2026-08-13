-- AlterTable
ALTER TABLE "GoogleKeyword" ADD COLUMN     "lastSyncedAt" TIMESTAMP(3),
ADD COLUMN     "locationId" TEXT,
ADD COLUMN     "metricsError" TEXT,
ADD COLUMN     "metricsStatus" TEXT NOT NULL DEFAULT 'pending',
ADD COLUMN     "monthlyVolumes" JSONB;

-- AlterTable
ALTER TABLE "GoogleKeywordSettings" ADD COLUMN     "categoryFieldEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "categoryFieldLabel" TEXT NOT NULL DEFAULT 'Type',
ADD COLUMN     "categoryFieldOptions" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "keywordPlanNetwork" TEXT NOT NULL DEFAULT 'GOOGLE_SEARCH',
ADD COLUMN     "languageConstantId" TEXT NOT NULL DEFAULT '1000',
ADD COLUMN     "locationFieldLabel" TEXT NOT NULL DEFAULT 'Country',
ADD COLUMN     "locationOptions" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "primaryFieldEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "primaryFieldLabel" TEXT NOT NULL DEFAULT 'Property',
ADD COLUMN     "primaryFieldOptions" JSONB NOT NULL DEFAULT '[]';
