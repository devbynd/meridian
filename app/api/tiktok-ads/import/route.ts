import ExcelJS from "exceljs";
import { Prisma, PrismaClient } from "@prisma/client";
import { canAccessClient, getCurrentUser } from "@/lib/auth/permissions";

const prisma = new PrismaClient();
const MAX_FILE_BYTES = 15 * 1024 * 1024;

type MetricValues = {
  spend: number;
  impressions: number;
  reach: number;
  destinationClicks: number;
  clicksAll: number;
  conversions: number;
  videoViews2s: number;
  videoViews6s: number;
  videoViews25: number;
  videoViews50: number;
  videoViews75: number;
  videoViews100: number;
  averagePlayTimePerUser: number;
  averagePlayTimePerVideoView: number;
};

type Rollup = MetricValues & {
  date: Date;
  campaignId: string;
  campaignName: string;
  status: string | null;
  objective: string | null;
  budget: number | null;
  budgetMode: string | null;
  adGroupId: string;
  adGroupName: string;
  adId: string;
  adName: string;
  adFormat: string | null;
  playTimeUserWeight: number;
  playTimeViewWeight: number;
};

const aliases: Record<string, string[]> = {
  date: ["date", "by day", "day", "report date", "stat time day"],
  advertiserId: ["advertiser id", "account id"],
  campaignId: ["campaign id"],
  campaignName: ["campaign name", "campaign"],
  campaignStatus: ["campaign status", "status"],
  objective: ["objective", "campaign objective"],
  budget: ["campaign budget", "budget"],
  budgetMode: ["campaign budget type", "budget mode", "budget type"],
  adGroupId: ["ad group id", "adgroup id"],
  adGroupName: ["ad group name", "adgroup name"],
  adGroupStatus: ["ad group status", "adgroup status"],
  adId: ["ad id"],
  adName: ["ad name", "ad"],
  adStatus: ["ad status"],
  adFormat: ["ad format", "creative type", "ad type"],
  spend: ["cost", "spend", "total cost"],
  impressions: ["impressions"],
  reach: ["reach"],
  destinationClicks: [
    "clicks destination",
    "destination clicks",
    "click destination",
  ],
  clicksAll: ["clicks all", "clicks"],
  conversions: ["conversions", "conversion"],
  videoViews2s: ["2 second video views", "2s video views", "video views 2s"],
  videoViews6s: [
    "6 second video views",
    "6s video views",
    "video views 6s",
    "6 second focused views",
  ],
  videoViews25: ["video views at 25", "video views 25", "video views p25"],
  videoViews50: ["video views at 50", "video views 50", "video views p50"],
  videoViews75: ["video views at 75", "video views 75", "video views p75"],
  videoViews100: [
    "video views at 100",
    "video views 100",
    "video views p100",
    "video completions",
  ],
  averagePlayTimePerUser: [
    "average play time per user",
    "average video play per user",
  ],
  averagePlayTimePerVideoView: [
    "average play time per video view",
    "average video play",
  ],
};

const metricColumns = [
  { key: "spend", label: "Spend" },
  { key: "impressions", label: "Impressions" },
  { key: "reach", label: "Reach" },
  { key: "destinationClicks", label: "Destination Clicks" },
  { key: "clicksAll", label: "Clicks (All)" },
  { key: "conversions", label: "Conversions" },
  { key: "videoViews2s", label: "2-Second Video Views" },
  { key: "videoViews6s", label: "6-Second Video Views" },
  { key: "videoViews25", label: "Video Views at 25%" },
  { key: "videoViews50", label: "Video Views at 50%" },
  { key: "videoViews75", label: "Video Views at 75%" },
  { key: "videoViews100", label: "Video Views at 100%" },
  { key: "averagePlayTimePerUser", label: "Average Play Time per User" },
  {
    key: "averagePlayTimePerVideoView",
    label: "Average Play Time per Video View",
  },
] as const;

function normalized(value: unknown) {
  return String(value ?? "")
    .replace(/^\uFEFF/, "")
    .toLowerCase()
    .replace(/[%()_\-]+/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function clean(value: unknown) {
  return String(value ?? "").trim();
}

function identifier(value: unknown) {
  const result = clean(value).replace(/^'/, "").replace(/^id:/i, "");
  if (/e\+/i.test(result))
    throw new Error(
      "An ID column was converted to scientific notation. Export the report again with ID columns stored as text.",
    );
  return result;
}

function numeric(value: unknown) {
  const text = clean(value);
  if (!text || text === "—" || text === "-") return 0;
  const negative = /^\(.*\)$/.test(text);
  const parsed = Number(text.replace(/[,%₱$€£\s]/g, "").replace(/[()]/g, ""));
  return Number.isFinite(parsed) ? (negative ? -parsed : parsed) : 0;
}

function nullableNumeric(value: unknown) {
  const text = clean(value);
  return text ? numeric(text) : null;
}

function parseDate(value: unknown) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return new Date(
      Date.UTC(value.getFullYear(), value.getMonth(), value.getDate()),
    );
  }
  const text = clean(value);
  const iso = text.match(/^(\d{4})[-/]([01]?\d)[-/]([0-3]?\d)/);
  if (iso)
    return new Date(
      Date.UTC(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3])),
    );
  const local = text.match(/^([01]?\d)[-/]([0-3]?\d)[-/](\d{4})$/);
  if (local)
    return new Date(
      Date.UTC(Number(local[3]), Number(local[1]) - 1, Number(local[2])),
    );
  const parsed = new Date(text);
  return Number.isNaN(parsed.getTime())
    ? null
    : new Date(
        Date.UTC(
          parsed.getUTCFullYear(),
          parsed.getUTCMonth(),
          parsed.getUTCDate(),
        ),
      );
}

function parseCsv(input: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let index = 0; index < input.length; index += 1) {
    const character = input[index];
    if (quoted && character === '"' && input[index + 1] === '"') {
      field += '"';
      index += 1;
    } else if (character === '"') quoted = !quoted;
    else if (character === "," && !quoted) {
      row.push(field);
      field = "";
    } else if ((character === "\n" || character === "\r") && !quoted) {
      if (character === "\r" && input[index + 1] === "\n") index += 1;
      row.push(field);
      if (row.some((cell) => cell.trim())) rows.push(row);
      row = [];
      field = "";
    } else field += character;
  }
  row.push(field);
  if (row.some((cell) => cell.trim())) rows.push(row);
  return rows;
}

async function fileRows(file: File) {
  const extension = file.name.toLowerCase().split(".").pop();
  if (extension === "csv") return parseCsv(await file.text());
  if (extension !== "xlsx")
    throw new Error("Upload a TikTok report in CSV or XLSX format.");
  const workbook = new ExcelJS.Workbook();
  // ExcelJS uses an older Buffer type definition.
await workbook.xlsx.load(
  Buffer.from(await file.arrayBuffer()) as any,
);
  const sheet = workbook.worksheets[0];
  if (!sheet) throw new Error("The workbook does not contain a worksheet.");
  const rows: unknown[][] = [];
  sheet.eachRow({ includeEmpty: false }, (row) => {
    const values: unknown[] = [];
    for (let column = 1; column <= row.cellCount; column += 1) {
      const cell = row.getCell(column);
      values.push(cell.value instanceof Date ? cell.value : cell.text);
    }
    rows.push(values);
  });
  return rows;
}

function columnMap(rows: unknown[][]) {
  const required = [
    { key: "date", label: "Date or By Day" },
    { key: "campaignId", label: "Campaign ID" },
    { key: "campaignName", label: "Campaign Name" },
  ];
  const headerIndex = rows.slice(0, 15).findIndex((row) => {
    const names = row.map(normalized);
    return required.every(({ key }) =>
      names.some((name) => aliases[key].includes(name)),
    );
  });
  if (headerIndex < 0) {
    const candidateHeaders =
      rows
        .slice(0, 15)
        .map((row) => row.map(normalized).filter(Boolean))
        .sort((left, right) => right.length - left.length)[0] || [];
    const missing = required
      .filter(
        ({ key }) =>
          !candidateHeaders.some((header) => aliases[key].includes(header)),
      )
      .map(({ label }) => label);
    throw new Error(
      missing.length
        ? `The report is missing required column${missing.length === 1 ? "" : "s"}: ${missing.join(", ")}. Export a TikTok Ads report with daily campaign dimensions.`
        : "The report header could not be detected. Export a TikTok Ads report with Date (or By Day), Campaign ID, and Campaign Name columns.",
    );
  }
  const headers = rows[headerIndex].map(normalized);
  const indexes = Object.fromEntries(
    Object.entries(aliases).map(([key, options]) => [
      key,
      headers.findIndex((header) => options.includes(header)),
    ]),
  ) as Record<string, number>;
  if (!metricColumns.some(({ key }) => indexes[key] >= 0))
    throw new Error(
      "The report does not include any supported TikTok performance metrics.",
    );
  return { headerIndex, indexes };
}

function value(row: unknown[], indexes: Record<string, number>, key: string) {
  return indexes[key] >= 0 ? row[indexes[key]] : "";
}

function metrics(
  row: unknown[],
  indexes: Record<string, number>,
): MetricValues {
  return {
    spend: numeric(value(row, indexes, "spend")),
    impressions: numeric(value(row, indexes, "impressions")),
    reach: numeric(value(row, indexes, "reach")),
    destinationClicks: numeric(value(row, indexes, "destinationClicks")),
    clicksAll: numeric(value(row, indexes, "clicksAll")),
    conversions: numeric(value(row, indexes, "conversions")),
    videoViews2s: numeric(value(row, indexes, "videoViews2s")),
    videoViews6s: numeric(value(row, indexes, "videoViews6s")),
    videoViews25: numeric(value(row, indexes, "videoViews25")),
    videoViews50: numeric(value(row, indexes, "videoViews50")),
    videoViews75: numeric(value(row, indexes, "videoViews75")),
    videoViews100: numeric(value(row, indexes, "videoViews100")),
    averagePlayTimePerUser: numeric(
      value(row, indexes, "averagePlayTimePerUser"),
    ),
    averagePlayTimePerVideoView: numeric(
      value(row, indexes, "averagePlayTimePerVideoView"),
    ),
  };
}

function metricData(item: MetricValues): MetricValues {
  return {
    spend: item.spend,
    impressions: item.impressions,
    reach: item.reach,
    destinationClicks: item.destinationClicks,
    clicksAll: item.clicksAll,
    conversions: item.conversions,
    videoViews2s: item.videoViews2s,
    videoViews6s: item.videoViews6s,
    videoViews25: item.videoViews25,
    videoViews50: item.videoViews50,
    videoViews75: item.videoViews75,
    videoViews100: item.videoViews100,
    averagePlayTimePerUser: item.averagePlayTimePerUser,
    averagePlayTimePerVideoView: item.averagePlayTimePerVideoView,
  };
}

const additiveKeys: (keyof MetricValues)[] = [
  "spend",
  "impressions",
  "reach",
  "destinationClicks",
  "clicksAll",
  "conversions",
  "videoViews2s",
  "videoViews6s",
  "videoViews25",
  "videoViews50",
  "videoViews75",
  "videoViews100",
];

function addRollup(
  map: Map<string, Rollup>,
  key: string,
  metadata: Omit<
    Rollup,
    keyof MetricValues | "playTimeUserWeight" | "playTimeViewWeight"
  >,
  incoming: MetricValues,
) {
  const current =
    map.get(key) ||
    ({
      ...metadata,
      ...Object.fromEntries(Object.keys(incoming).map((metric) => [metric, 0])),
      playTimeUserWeight: 0,
      playTimeViewWeight: 0,
    } as Rollup);
  additiveKeys.forEach((metric) => {
    current[metric] += incoming[metric];
  });
  current.playTimeUserWeight +=
    incoming.averagePlayTimePerUser * Math.max(incoming.reach, 1);
  current.playTimeViewWeight +=
    incoming.averagePlayTimePerVideoView * Math.max(incoming.videoViews2s, 1);
  current.averagePlayTimePerUser =
    current.playTimeUserWeight / Math.max(current.reach, 1);
  current.averagePlayTimePerVideoView =
    current.playTimeViewWeight / Math.max(current.videoViews2s, 1);
  map.set(key, current);
}

async function runInChunks(operations: Prisma.PrismaPromise<unknown>[]) {
  for (let index = 0; index < operations.length; index += 150)
    await prisma.$transaction(operations.slice(index, index + 150));
}

export async function POST(request: Request) {
  let accountId = "";
  let fileName = "";
  let syncLogId = "";
  try {
    const user = await getCurrentUser();
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
    const form = await request.formData();
    const clientId = clean(form.get("clientId"));
    const file = form.get("file");
    const mode = clean(form.get("mode")) || "preview";
    if (!clientId || !(await canAccessClient(clientId)))
      return Response.json({ error: "Forbidden" }, { status: 403 });
    if (!(file instanceof File))
      return Response.json(
        { error: "Choose a CSV or XLSX TikTok report." },
        { status: 400 },
      );
    if (file.size > MAX_FILE_BYTES)
      return Response.json(
        { error: "The report must be 15 MB or smaller." },
        { status: 400 },
      );
    fileName = file.name;

    const rows = await fileRows(file);
    const { headerIndex, indexes } = columnMap(rows);
    const campaignRows = new Map<string, Rollup>();
    const adGroupRows = new Map<string, Rollup>();
    const adRows = new Map<string, Rollup>();
    let validRows = 0;
    let skippedRows = 0;
    let advertiserId = "";
    let earliestDate: Date | null = null;
    let latestDate: Date | null = null;

    for (const row of rows.slice(headerIndex + 1)) {
      const date = parseDate(value(row, indexes, "date"));
      const campaignId = identifier(value(row, indexes, "campaignId"));
      const campaignName = clean(value(row, indexes, "campaignName"));
      if (!date || !campaignId || !campaignName) {
        skippedRows += 1;
        continue;
      }
      if (!earliestDate || date < earliestDate) earliestDate = date;
      if (!latestDate || date > latestDate) latestDate = date;
      advertiserId ||= identifier(value(row, indexes, "advertiserId"));
      const adGroupId = identifier(value(row, indexes, "adGroupId"));
      const adGroupName = clean(value(row, indexes, "adGroupName"));
      const adId = identifier(value(row, indexes, "adId"));
      const adName = clean(value(row, indexes, "adName"));
      const incoming = metrics(row, indexes);
      const metadata = {
        date,
        campaignId,
        campaignName,
        status: clean(value(row, indexes, "campaignStatus")) || null,
        objective: clean(value(row, indexes, "objective")) || null,
        budget: nullableNumeric(value(row, indexes, "budget")),
        budgetMode: clean(value(row, indexes, "budgetMode")) || null,
        adGroupId,
        adGroupName,
        adId,
        adName,
        adFormat: clean(value(row, indexes, "adFormat")) || null,
      };
      const day = date.toISOString().slice(0, 10);
      addRollup(campaignRows, `${day}:${campaignId}`, metadata, incoming);
      if (adGroupId && adGroupName)
        addRollup(
          adGroupRows,
          `${day}:${adGroupId}`,
          {
            ...metadata,
            status: clean(value(row, indexes, "adGroupStatus")) || null,
          },
          incoming,
        );
      if (adGroupId && adId && adName)
        addRollup(
          adRows,
          `${day}:${adId}`,
          {
            ...metadata,
            status: clean(value(row, indexes, "adStatus")) || null,
          },
          incoming,
        );
      validRows += 1;
    }
    if (!validRows)
      throw new Error(
        "No valid data rows were found. Check the report dimensions and date format.",
      );

    const presentMetrics = metricColumns
      .filter(({ key }) => indexes[key] >= 0)
      .map(({ label }) => label);
    const missingMetrics = metricColumns
      .filter(({ key }) => indexes[key] < 0)
      .map(({ label }) => label);
    const warnings: string[] = [];
    if (skippedRows)
      warnings.push(
        `${skippedRows.toLocaleString()} row${skippedRows === 1 ? " was" : "s were"} skipped because required row values were missing or invalid.`,
      );
    if (!adGroupRows.size)
      warnings.push(
        "Ad group data was not detected, so the Ad Group breakdown will be unavailable.",
      );
    if (!adRows.size)
      warnings.push(
        "Individual ad data was not detected, so the Ad breakdown will be unavailable.",
      );
    if (missingMetrics.length)
      warnings.push(
        `Missing metrics will be saved as 0: ${missingMetrics.join(", ")}.`,
      );

    if (mode === "preview")
      return Response.json({
        preview: true,
        fileName,
        rowsRead: rows.length - headerIndex - 1,
        rowsReady: validRows,
        rowsSkipped: skippedRows,
        campaigns: new Set(
          Array.from(campaignRows.values()).map((row) => row.campaignId),
        ).size,
        adGroups: new Set(
          Array.from(adGroupRows.values()).map((row) => row.adGroupId),
        ).size,
        ads: new Set(Array.from(adRows.values()).map((row) => row.adId)).size,
        dateStart: earliestDate?.toISOString().slice(0, 10) || null,
        dateEnd: latestDate?.toISOString().slice(0, 10) || null,
        levels: {
          campaign: campaignRows.size > 0,
          adGroup: adGroupRows.size > 0,
          ad: adRows.size > 0,
        },
        presentMetrics,
        missingMetrics,
        warnings,
      });

    if (mode !== "import" || clean(form.get("confirmed")) !== "true")
      return Response.json(
        { error: "Review the report and confirm the import first." },
        { status: 400 },
      );

    const activeAccount = await prisma.tikTokAdsAccount.findFirst({
      where: { clientId, status: "active" },
      orderBy: { updatedAt: "desc" },
    });
    const account =
      activeAccount ||
      (await prisma.tikTokAdsAccount.create({
        data: {
          clientId,
          advertiserId: advertiserId || `import-${clientId}`,
          advertiserName: "TikTok report import",
          connectionMode: "import",
          status: "active",
        },
      }));
    accountId = account.id;
    const syncLog = await prisma.tikTokAdsSyncLog.create({
      data: {
        tiktokAdsAccountId: account.id,
        status: "running",
        message: `TikTok report import started: ${fileName}`,
        startedAt: new Date(),
      },
    });
    syncLogId = syncLog.id;

    const operations: Prisma.PrismaPromise<unknown>[] = [];
    for (const item of campaignRows.values())
      operations.push(
        prisma.tikTokCampaignMetric.upsert({
          where: {
            tiktokAdsAccountId_date_campaignId: {
              tiktokAdsAccountId: account.id,
              date: item.date,
              campaignId: item.campaignId,
            },
          },
          update: {
            campaignName: item.campaignName,
            status: item.status,
            objective: item.objective,
            budget: item.budget,
            budgetMode: item.budgetMode,
            ...metricData(item),
          },
          create: {
            tiktokAdsAccountId: account.id,
            date: item.date,
            campaignId: item.campaignId,
            campaignName: item.campaignName,
            status: item.status,
            objective: item.objective,
            budget: item.budget,
            budgetMode: item.budgetMode,
            ...metricData(item),
          },
        }),
      );
    for (const item of adGroupRows.values())
      operations.push(
        prisma.tikTokAdGroupMetric.upsert({
          where: {
            tiktokAdsAccountId_date_adGroupId: {
              tiktokAdsAccountId: account.id,
              date: item.date,
              adGroupId: item.adGroupId,
            },
          },
          update: {
            campaignId: item.campaignId,
            adGroupName: item.adGroupName,
            status: item.status,
            ...metricData(item),
          },
          create: {
            tiktokAdsAccountId: account.id,
            date: item.date,
            campaignId: item.campaignId,
            adGroupId: item.adGroupId,
            adGroupName: item.adGroupName,
            status: item.status,
            ...metricData(item),
          },
        }),
      );
    for (const item of adRows.values())
      operations.push(
        prisma.tikTokAdMetric.upsert({
          where: {
            tiktokAdsAccountId_date_adId: {
              tiktokAdsAccountId: account.id,
              date: item.date,
              adId: item.adId,
            },
          },
          update: {
            campaignId: item.campaignId,
            adGroupId: item.adGroupId,
            adGroupName: item.adGroupName,
            adName: item.adName,
            status: item.status,
            adFormat: item.adFormat,
            ...metricData(item),
          },
          create: {
            tiktokAdsAccountId: account.id,
            date: item.date,
            campaignId: item.campaignId,
            adGroupId: item.adGroupId,
            adGroupName: item.adGroupName,
            adId: item.adId,
            adName: item.adName,
            status: item.status,
            adFormat: item.adFormat,
            ...metricData(item),
          },
        }),
      );
    await runInChunks(operations);
    const finishedAt = new Date();
    const successMessage = `TikTok report import completed: ${fileName}. Imported ${validRows} rows, skipped ${skippedRows}.`;
    await prisma.$transaction(async (tx) => {
      await tx.tikTokAdsAccount.update({
        where: { id: account.id },
        data: { lastSyncedAt: finishedAt },
      });
      await tx.tikTokReportImport.create({
        data: {
          tiktokAdsAccountId: account.id,
          fileName,
          status: "completed",
          rowsRead: rows.length - headerIndex - 1,
          rowsImported: validRows,
          rowsSkipped: skippedRows,
          message: `Imported ${campaignRows.size} campaign-day records.`,
        },
      });
      await tx.tikTokAdsSyncLog.update({
        where: { id: syncLog.id },
        data: {
          status: "success",
          message: successMessage,
          finishedAt,
        },
      });
    });

    return Response.json({
      imported: validRows,
      skipped: skippedRows,
      campaigns: new Set(
        Array.from(campaignRows.values()).map((row) => row.campaignId),
      ).size,
      adGroups: new Set(
        Array.from(adGroupRows.values()).map((row) => row.adGroupId),
      ).size,
      ads: new Set(Array.from(adRows.values()).map((row) => row.adId)).size,
    });
  } catch (error) {
    if (syncLogId)
      await prisma.tikTokAdsSyncLog
        .update({
          where: { id: syncLogId },
          data: {
            status: "failed",
            message:
              error instanceof Error ? error.message : "TikTok report import failed",
            finishedAt: new Date(),
          },
        })
        .catch(() => undefined);
    if (accountId)
      await prisma.tikTokReportImport
        .create({
          data: {
            tiktokAdsAccountId: accountId,
            fileName: fileName || "Unknown report",
            status: "failed",
            message: error instanceof Error ? error.message : "Import failed",
          },
        })
        .catch(() => undefined);
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "TikTok report import failed.",
      },
      { status: 400 },
    );
  }
}
