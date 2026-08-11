import {
  createReportPdfArrayBuffer,
  type PdfReport,
} from "@/lib/report-pdf";
import { canAccessClient, getCurrentUser } from "@/lib/auth/permissions";

export const runtime = "nodejs";

const text = (value: unknown, maximum = 500) =>
  String(value ?? "").slice(0, maximum);

const finite = (value: unknown) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
};

function color(value: unknown): [number, number, number] | undefined {
  if (!Array.isArray(value) || value.length !== 3) return undefined;
  return value.map((channel) =>
    Math.max(0, Math.min(255, Math.round(finite(channel)))),
  ) as [number, number, number];
}

function sanitizeReport(value: unknown): PdfReport {
  if (!value || typeof value !== "object") {
    throw new Error("The report data is missing.");
  }
  const report = value as Record<string, unknown>;
  const kpis = Array.isArray(report.kpis) ? report.kpis.slice(0, 50) : [];
  const charts = Array.isArray(report.charts) ? report.charts.slice(0, 30) : [];
  const tables = Array.isArray(report.tables) ? report.tables.slice(0, 50) : [];

  return {
    brand: text(report.brand, 100) || "MERIDIAN | TIKTOK ADS",
    brandColor: color(report.brandColor),
    title: text(report.title) || "TikTok Campaign Report",
    meta: Array.isArray(report.meta)
      ? report.meta.slice(0, 20).map((item) => text(item))
      : [],
    kpis: kpis.map((item) => {
      const row = item && typeof item === "object" ? item : {};
      return {
        label: text((row as Record<string, unknown>).label, 200),
        value: text((row as Record<string, unknown>).value, 200),
      };
    }),
    charts: charts.map((item) => {
      const row = item && typeof item === "object" ? item : {};
      const chart = row as Record<string, unknown>;
      return {
        title: text(chart.title, 200),
        subtitle: text(chart.subtitle, 300),
        labels: Array.isArray(chart.labels)
          ? chart.labels.slice(0, 2_000).map((label) => text(label, 100))
          : [],
        values: Array.isArray(chart.values)
          ? chart.values.slice(0, 2_000).map(finite)
          : [],
        color: color(chart.color),
      };
    }),
    tables: tables.map((item) => {
      const row = item && typeof item === "object" ? item : {};
      const table = row as Record<string, unknown>;
      const columns = Array.isArray(table.columns)
        ? table.columns.slice(0, 30).map((column) => text(column, 200))
        : [];
      return {
        title: text(table.title, 200),
        subtitle: text(table.subtitle, 300),
        columns,
        rows: Array.isArray(table.rows)
          ? table.rows.slice(0, 10_000).map((rawRow) =>
              Array.isArray(rawRow)
                ? columns.map((_, index) => text(rawRow[index], 1_000))
                : columns.map(() => ""),
            )
          : [],
      };
    }),
  };
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

    const body = (await request.json()) as {
      clientId?: unknown;
      report?: unknown;
    };
    const clientId = text(body.clientId, 200);
    if (!clientId) {
      return Response.json({ error: "Client ID is required." }, { status: 400 });
    }
    if (!(await canAccessClient(clientId))) {
      return Response.json({ error: "Forbidden" }, { status: 403 });
    }

    const report = sanitizeReport(body.report);
    const bytes = await createReportPdfArrayBuffer(report);
    if (!bytes.byteLength) throw new Error("The generated PDF is empty.");

    return new Response(new Uint8Array(bytes), {
      headers: {
        "Cache-Control": "no-store",
        "Content-Disposition": "attachment; filename=tiktok-campaign-report.pdf",
        "Content-Type": "application/pdf",
      },
    });
  } catch (error) {
    console.error("TikTok PDF service failed:", error);
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to create the TikTok PDF.",
      },
      { status: 500 },
    );
  }
}
