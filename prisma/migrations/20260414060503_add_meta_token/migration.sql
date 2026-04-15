-- CreateTable
CREATE TABLE "MetaToken" (
    "id" TEXT NOT NULL,
    "assetId" TEXT NOT NULL,
    "pageToken" TEXT NOT NULL,
    "userToken" TEXT,
    "expiresAt" TIMESTAMP(3),
    "lastRefreshed" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MetaToken_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "MetaToken_assetId_key" ON "MetaToken"("assetId");
