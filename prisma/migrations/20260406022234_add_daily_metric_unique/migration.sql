/*
  Warnings:

  - A unique constraint covering the columns `[assetId,date,metricName]` on the table `DailyMetric` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateIndex
CREATE UNIQUE INDEX "DailyMetric_assetId_date_metricName_key" ON "DailyMetric"("assetId", "date", "metricName");
