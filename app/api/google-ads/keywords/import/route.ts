import ExcelJS from "exceljs";
import { PrismaClient } from "@prisma/client";
import { canAccessClient, getCurrentUser } from "@/lib/auth/permissions";

const prisma = new PrismaClient();

const unwrapExcelValue = (value: unknown): unknown => {
  if (value === null || value === undefined) return "";
  if (typeof value !== "object") return value;

  const excelValue = value as {
    result?: unknown;
    text?: unknown;
    richText?: Array<{ text?: string }>;
  };

  if ("result" in excelValue) {
    return unwrapExcelValue(excelValue.result);
  }

  if (Array.isArray(excelValue.richText)) {
    return excelValue.richText
      .map((part) => part.text || "")
      .join("");
  }

  if ("text" in excelValue) {
    return unwrapExcelValue(excelValue.text);
  }

  return "";
};

const clean = (value: unknown) =>
  String(unwrapExcelValue(value) ?? "").trim();

const numeric = (value: unknown) => {
  const normalized = unwrapExcelValue(value);

  if (
    normalized === "" ||
    normalized === null ||
    normalized === undefined
  ) {
    return null;
  }

  const parsed = Number(
    String(normalized).replace(/[^0-9.-]/g, ""),
  );

  return Number.isFinite(parsed) ? parsed : null;
};

const enabled = (value: unknown) => {
  const normalized = unwrapExcelValue(value);

  if (typeof normalized === "boolean") {
    return normalized;
  }

  const textValue = String(normalized ?? "")
    .trim()
    .toLowerCase();

  return (
    textValue === "true" ||
    textValue === "yes" ||
    textValue === "1"
  );
};

type KeywordMetrics = {
  volume12m: number | null;
  volume3m: number | null;
  competition: string | null;
  competitionIndex: number | null;
  lowBid: number | null;
  highBid: number | null;
};

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    const form = await request.formData();

    const clientId = clean(form.get("clientId"));
    const file = form.get("file");

    if (!user || !clientId || !(await canAccessClient(clientId))) {
      return Response.json(
        { error: "Unauthorized" },
        { status: 401 },
      );
    }

    if (!(file instanceof File)) {
      return Response.json(
        { error: "Excel file is required" },
        { status: 400 },
      );
    }

    const workbook = new ExcelJS.Workbook();

    await workbook.xlsx.load(
      Buffer.from(await file.arrayBuffer()),
    );

    const dashboardSheet =
      workbook.getWorksheet("Keyword Dashboard");

    const sortingSheet =
      workbook.getWorksheet("Sorting");

    const dataSheet =
      workbook.getWorksheet("AU Data");

    if (!sortingSheet) {
      return Response.json(
        { error: 'The workbook is missing the "Sorting" sheet.' },
        { status: 400 },
      );
    }

    if (!dataSheet) {
      return Response.json(
        { error: 'The workbook is missing the "AU Data" sheet.' },
        { status: 400 },
      );
    }

    const dailyBudget =
      numeric(dashboardSheet?.getCell("D2").value) || 0;

    /*
     * Build the metrics lookup from AU Data.
     *
     * A = Keyword
     * B = 12M volume
     * C = 3M volume
     * D = Competition
     * E = Competition Index
     * F = Low Bid
     * G = High Bid
     */
    const metricsByKeyword = new Map<
      string,
      KeywordMetrics
    >();

    const sourceRecords: Array<{
  clientId: string;
  country: string;
  keyword: string;
  volume12m: number | null;
  volume3m: number | null;
  competition: string | null;
  competitionIndex: number | null;
  lowBid: number | null;
  highBid: number | null;
}> = [];

    for (
      let rowNumber = 2;
      rowNumber <= dataSheet.rowCount;
      rowNumber += 1
    ) {
      const row = dataSheet.getRow(rowNumber);
      const keyword = clean(row.getCell(1).value);

      if (!keyword) continue;

      const metrics: KeywordMetrics = {
  volume12m: numeric(row.getCell(2).value),
  volume3m: numeric(row.getCell(3).value),
  competition: clean(row.getCell(4).value) || null,
  competitionIndex: numeric(row.getCell(5).value),
  lowBid: numeric(row.getCell(6).value),
  highBid: numeric(row.getCell(7).value),
};

metricsByKeyword.set(keyword.toLowerCase(), metrics);

sourceRecords.push({
  clientId,
  country: "Australia",
  keyword,
  volume12m:
    metrics.volume12m === null
      ? null
      : Math.round(metrics.volume12m),
  volume3m:
    metrics.volume3m === null
      ? null
      : Math.round(metrics.volume3m),
  competition: metrics.competition,
  competitionIndex:
    metrics.competitionIndex === null
      ? null
      : Math.round(metrics.competitionIndex),
  lowBid: metrics.lowBid,
  highBid: metrics.highBid,
});
    }


    /*
     * Sorting sheet structure:
     *
     * A = Keyword
     * B = Legian
     * C = Seminyak
     * D = Kuta
     * E = Amenities
     * F = Generic
     * G = Brand
     * H = Competition
     * I = Not Applicable
     */
    const propertyColumns = [
      { column: 2, name: "Legian" },
      { column: 3, name: "Seminyak" },
      { column: 4, name: "Kuta" },
    ];

    const typeColumns = [
      { column: 5, name: "Amenities" },
      { column: 6, name: "Generic" },
      { column: 7, name: "Brand" },
      { column: 8, name: "Competition" },
      { column: 9, name: "Not Applicable" },
    ];

    const records: Array<{
      clientId: string;
      property: string;
      country: string;
      keywordType: string;
      keyword: string;
      volume12m: number | null;
      volume3m: number | null;
      competition: string | null;
      competitionIndex: number | null;
      lowBid: number | null;
      highBid: number | null;
    }> = [];

    for (
      let rowNumber = 2;
      rowNumber <= sortingSheet.rowCount;
      rowNumber += 1
    ) {
      const row = sortingSheet.getRow(rowNumber);
      const keyword = clean(row.getCell(1).value);

      if (!keyword) continue;

      const properties = propertyColumns
        .filter(({ column }) =>
          enabled(row.getCell(column).value),
        )
        .map(({ name }) => name);

      const keywordTypes = typeColumns
        .filter(({ column }) =>
          enabled(row.getCell(column).value),
        )
        .map(({ name }) => name);

      /*
       * Blank means the keyword is not assigned to a particular
       * property or type. It will still appear when the filter is All.
       */
      const resolvedProperties =
        properties.length > 0 ? properties : [""];

      const resolvedTypes =
        keywordTypes.length > 0 ? keywordTypes : [""];

      const metrics =
        metricsByKeyword.get(keyword.toLowerCase()) || {
          volume12m: null,
          volume3m: null,
          competition: null,
          competitionIndex: null,
          lowBid: null,
          highBid: null,
        };

      for (const property of resolvedProperties) {
        for (const keywordType of resolvedTypes) {
          records.push({
            clientId,
            property,
            country: "Australia",
            keywordType,
            keyword,
            volume12m:
              metrics.volume12m === null
                ? null
                : Math.round(metrics.volume12m),
            volume3m:
              metrics.volume3m === null
                ? null
                : Math.round(metrics.volume3m),
            competition: metrics.competition,
            competitionIndex:
              metrics.competitionIndex === null
                ? null
                : Math.round(metrics.competitionIndex),
            lowBid: metrics.lowBid,
            highBid: metrics.highBid,
          });
        }
      }
    }

    if (records.length === 0) {
      return Response.json(
        { error: "No classified keywords were found." },
        { status: 400 },
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.googleKeywordSettings.upsert({
        where: { clientId },
        update: { dailyBudget },
        create: { clientId, dailyBudget },
      });

      // Replace the client's Keyword Planner source data.
await tx.googleKeywordSource.deleteMany({
  where: { clientId },
});

await tx.googleKeywordSource.createMany({
  data: sourceRecords,
  skipDuplicates: true,
});

      // The uploaded workbook replaces this client's current list.
      await tx.googleKeyword.deleteMany({
        where: { clientId },
      });

      await tx.googleKeyword.createMany({
        data: records,
        skipDuplicates: true,
      });
    });

    return Response.json({
  imported: records.length,
  sourceImported: sourceRecords.length,
  dailyBudget,
});
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Import failed",
      },
      { status: 500 },
    );
  }
}