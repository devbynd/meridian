import ExcelJS from "exceljs";
import { Readable } from "node:stream";
import { Prisma, PrismaClient } from "@prisma/client";
import { canAccessClient, getCurrentUser } from "@/lib/auth/permissions";
import { generateKeywordHistoricalMetrics } from "@/lib/google-keyword-metrics";
import { normalizeKeywordSettings } from "@/lib/keyword-settings";

const prisma = new PrismaClient();

const unwrapExcelValue = (value: unknown): unknown => {
  if (value === null || value === undefined) return "";
  if (typeof value !== "object") return value;
  const excelValue = value as {
    result?: unknown;
    text?: unknown;
    richText?: Array<{ text?: string }>;
  };
  if ("result" in excelValue) return unwrapExcelValue(excelValue.result);
  if (Array.isArray(excelValue.richText)) {
    return excelValue.richText.map((part) => part.text || "").join("");
  }
  if ("text" in excelValue) return unwrapExcelValue(excelValue.text);
  return "";
};

const clean = (value: unknown) => String(unwrapExcelValue(value) ?? "").trim();

const numeric = (value: unknown) => {
  const normalized = unwrapExcelValue(value);
  if (normalized === "" || normalized === null || normalized === undefined) {
    return null;
  }
  const parsed = Number(String(normalized).replace(/[^0-9.-]/g, ""));
  return Number.isFinite(parsed) ? parsed : null;
};

const enabled = (value: unknown) => {
  const normalized = unwrapExcelValue(value);
  if (typeof normalized === "boolean") return normalized;
  return ["true", "yes", "1", "x"].includes(
    String(normalized ?? "")
      .trim()
      .toLowerCase(),
  );
};

type ImportRecord = {
  property: string;
  country: string;
  keywordType: string;
  keyword: string;
};

const headerKey = (value: unknown) => clean(value).toLowerCase();

function parseUniversalSheet(
  sheet: ExcelJS.Worksheet,
  settings: ReturnType<typeof normalizeKeywordSettings>,
) {
  const columns = new Map<string, number>();
  sheet.getRow(1).eachCell((cell, column) => {
    columns.set(headerKey(cell.value), column);
  });
  const findColumn = (...names: string[]) =>
    names.map((name) => columns.get(name.toLowerCase())).find(Boolean) || 0;
  const keywordColumn = findColumn("keyword", "keywords");
  const primaryColumn = findColumn(settings.primaryFieldLabel, "property");
  const locationColumn = findColumn(
    settings.locationFieldLabel,
    "country",
    "city",
    "location",
  );
  const categoryColumn = findColumn(
    settings.categoryFieldLabel,
    "type",
    "category",
    "intent",
  );
  if (!keywordColumn) {
    throw new Error('The import sheet must include a "Keyword" column.');
  }

  const records: ImportRecord[] = [];
  for (let rowNumber = 2; rowNumber <= sheet.rowCount; rowNumber += 1) {
    const row = sheet.getRow(rowNumber);
    const keyword = clean(row.getCell(keywordColumn).value);
    if (!keyword) continue;
    records.push({
      keyword,
      property: settings.primaryFieldEnabled
        ? clean(row.getCell(primaryColumn).value) ||
          settings.primaryFieldOptions[0] ||
          ""
        : "",
      country:
        clean(row.getCell(locationColumn).value) ||
        settings.locationOptions[0]?.label ||
        "",
      keywordType: settings.categoryFieldEnabled
        ? clean(row.getCell(categoryColumn).value) ||
          settings.categoryFieldOptions[0] ||
          ""
        : "",
    });
  }
  return records;
}

function parseLegacySortingSheet(
  sheet: ExcelJS.Worksheet,
  settings: ReturnType<typeof normalizeKeywordSettings>,
) {
  const primaryColumns: Array<{ column: number; name: string }> = [];
  const categoryColumns: Array<{ column: number; name: string }> = [];
  sheet.getRow(1).eachCell((cell, column) => {
    const header = clean(cell.value);
    if (
      settings.primaryFieldOptions.some(
        (option) => option.toLowerCase() === header.toLowerCase(),
      )
    ) {
      primaryColumns.push({ column, name: header });
    }
    if (
      settings.categoryFieldOptions.some(
        (option) => option.toLowerCase() === header.toLowerCase(),
      )
    ) {
      categoryColumns.push({ column, name: header });
    }
  });

  const records: ImportRecord[] = [];
  for (let rowNumber = 2; rowNumber <= sheet.rowCount; rowNumber += 1) {
    const row = sheet.getRow(rowNumber);
    const keyword = clean(row.getCell(1).value);
    if (!keyword) continue;
    const selectedPrimary = settings.primaryFieldEnabled
      ? primaryColumns
          .filter(({ column }) => enabled(row.getCell(column).value))
          .map(({ name }) => name)
      : [""];
    const selectedCategories = settings.categoryFieldEnabled
      ? categoryColumns
          .filter(({ column }) => enabled(row.getCell(column).value))
          .map(({ name }) => name)
      : [""];
    const primaryValues = selectedPrimary.length
      ? selectedPrimary
      : [settings.primaryFieldOptions[0] || ""];
    const categoryValues = selectedCategories.length
      ? selectedCategories
      : [settings.categoryFieldOptions[0] || ""];
    const country = settings.locationOptions[0]?.label || "";

    for (const property of primaryValues) {
      for (const keywordType of categoryValues) {
        records.push({ property, country, keywordType, keyword });
      }
    }
  }
  return records;
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    const form = await request.formData();
    const clientId = clean(form.get("clientId"));
    const file = form.get("file");

    if (!user || !clientId || !(await canAccessClient(clientId))) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (!(file instanceof File)) {
      return Response.json(
        { error: "Excel file is required" },
        { status: 400 },
      );
    }

    const rawSettings = await prisma.googleKeywordSettings.findUnique({
      where: { clientId },
    });
    const settings = normalizeKeywordSettings(rawSettings);
    if (!settings.locationOptions.length) {
      return Response.json(
        {
          error:
            "Open Keyword Settings and add a Google search location before importing.",
        },
        { status: 400 },
      );
    }

    const workbook = new ExcelJS.Workbook();
const fileBuffer = Buffer.from(await file.arrayBuffer());
const fileName = file.name.toLowerCase();

const isCsv = fileName.endsWith(".csv");
const isXlsx = fileName.endsWith(".xlsx");

if (!isCsv && !isXlsx) {
  return Response.json(
    { error: "Only XLSX and CSV keyword files are supported." },
    { status: 400 },
  );
}

let dashboardSheet: ExcelJS.Worksheet | undefined;
let universalSheet: ExcelJS.Worksheet | undefined;
let sortingSheet: ExcelJS.Worksheet | undefined;

if (isCsv) {
  universalSheet = await workbook.csv.read(
    Readable.from([fileBuffer]),
  );
} else {
  // ExcelJS still exposes the pre-generic Node Buffer type in this version.
  await workbook.xlsx.load(fileBuffer as any);
  dashboardSheet = workbook.getWorksheet("Keyword Dashboard");
  universalSheet = workbook.getWorksheet("Keywords");
  sortingSheet = workbook.getWorksheet("Sorting");
}
    const records = universalSheet
      ? parseUniversalSheet(universalSheet, settings)
      : sortingSheet
        ? parseLegacySortingSheet(sortingSheet, settings)
        : parseUniversalSheet(workbook.worksheets[0], settings);

    if (!records.length) {
      return Response.json(
        { error: "No keywords were found in the file." },
        { status: 400 },
      );
    }

    const invalidRecord = records.find((record) => {
      const location = settings.locationOptions.find(
        (option) => option.label.toLowerCase() === record.country.toLowerCase(),
      );
      return !location?.geoTargetConstantId;
    });
    if (invalidRecord) {
      return Response.json(
        {
          error: `${invalidRecord.country || "A location"} is not configured with a Google Geo Target ID. Update Keyword Settings first.`,
        },
        { status: 400 },
      );
    }

    const groups = new Map<string, ImportRecord[]>();
    for (const record of records) {
      const location = settings.locationOptions.find(
        (option) => option.label.toLowerCase() === record.country.toLowerCase(),
      )!;
      groups.set(location.geoTargetConstantId, [
        ...(groups.get(location.geoTargetConstantId) || []),
        record,
      ]);
    }

    const importedRows: Prisma.GoogleKeywordCreateManyInput[] = [];
    for (const [locationId, groupedRecords] of groups) {
      for (let index = 0; index < groupedRecords.length; index += 700) {
        const batch = groupedRecords.slice(index, index + 700);
        const metricsByKeyword = await generateKeywordHistoricalMetrics({
          clientId,
          keywords: batch.map((record) => record.keyword),
          geoTargetConstantId: locationId,
          languageConstantId: settings.languageConstantId,
          keywordPlanNetwork: settings.keywordPlanNetwork,
        });
        for (const record of batch) {
          const metrics = metricsByKeyword.get(record.keyword.toLowerCase());
          importedRows.push({
            clientId,
            ...record,
            locationId,
            avgMonthlySearches: metrics?.avgMonthlySearches ?? null,
            volume12m: metrics?.volume12m ?? null,
            volume3m: metrics?.volume3m ?? null,
            competition: metrics?.competition ?? null,
            competitionIndex: metrics?.competitionIndex ?? null,
            lowBid: metrics?.lowBid ?? null,
            highBid: metrics?.highBid ?? null,
            monthlyVolumes: metrics?.monthlyVolumes || [],
            metricsStatus: metrics?.status || "insufficient_data",
            metricsError: null,
            lastSyncedAt: metrics?.syncedAt || new Date(),
          });
        }
      }
    }

    const dashboardBudget = numeric(dashboardSheet?.getCell("D2").value);
    await prisma.$transaction(async (tx) => {
      if (dashboardBudget !== null && dashboardBudget >= 0) {
        await tx.googleKeywordSettings.upsert({
          where: { clientId },
          update: { dailyBudget: dashboardBudget },
          create: { clientId, dailyBudget: dashboardBudget },
        });
      }
      await tx.googleKeyword.deleteMany({ where: { clientId } });
      await tx.googleKeyword.createMany({
        data: importedRows,
        skipDuplicates: true,
      });
    });

    return Response.json({
      imported: importedRows.length,
      metricsSource: "google_ads_api",
      dailyBudget: dashboardBudget ?? settings.dailyBudget,
      message: `Imported ${importedRows.length} keywords with Google Ads metrics.`,
    });
  } catch (error) {
    return Response.json(
      {
        error: error instanceof Error ? error.message : "Import failed",
      },
      { status: 500 },
    );
  }
}
