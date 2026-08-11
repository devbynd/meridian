type JsPdf = InstanceType<typeof import("jspdf").jsPDF>;

export type PdfKpi = {
  label: string;
  value: string;
};

export type PdfChart = {
  title: string;
  subtitle?: string;
  labels: string[];
  values: number[];
  color?: [number, number, number];
  formatValue?: (value: number) => string;
};

export type PdfTable = {
  title: string;
  subtitle?: string;
  columns: string[];
  rows: string[][];
};

export type PdfReport = {
  brand: string;
  brandColor?: [number, number, number];
  title: string;
  meta?: string[];
  kpis?: PdfKpi[];
  charts?: PdfChart[];
  tables?: PdfTable[];
};

const PAGE = {
  margin: 14,
  width: 210,
  height: 297,
  footerTop: 286,
};

function safeFilename(filename: string) {
  const cleaned = filename
    .replace(/[\\/:*?"<>|]+/g, "-")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return "campaign-report.pdf";
  return cleaned.toLowerCase().endsWith(".pdf")
    ? cleaned
    : `${cleaned}.pdf`;
}

function safeText(value: unknown) {
  return String(value ?? "")
    .replace(/₱/g, "PHP ")
    .replace(/[–—]/g, "-")
    .replace(/·/g, " | ")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/…/g, "...");
}

function shortNumber(value: number) {
  const absolute = Math.abs(value);
  if (absolute >= 1_000_000_000)
    return `${(value / 1_000_000_000).toFixed(1)}B`;
  if (absolute >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (absolute >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
  if (absolute >= 100) return Math.round(value).toLocaleString("en-US");
  return value.toFixed(2).replace(/\.00$/, "");
}

function addPage(pdf: JsPdf) {
  pdf.addPage();
  return PAGE.margin;
}

function ensureSpace(pdf: JsPdf, y: number, required: number) {
  return y + required > PAGE.footerTop ? addPage(pdf) : y;
}

function drawSectionTitle(
  pdf: JsPdf,
  title: string,
  subtitle: string | undefined,
  y: number,
) {
  pdf.setTextColor(15, 23, 42);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(13);
  pdf.text(safeText(title), PAGE.margin, y);
  y += 5;
  if (subtitle) {
    pdf.setTextColor(100, 116, 139);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8);
    pdf.text(safeText(subtitle), PAGE.margin, y);
    y += 4;
  }
  return y;
}

function drawKpis(pdf: JsPdf, kpis: PdfKpi[], y: number) {
  if (!kpis.length) return y;
  y = ensureSpace(pdf, y, 16);
  y = drawSectionTitle(pdf, "Campaign Summary", undefined, y);
  y += 2;

  const gap = 4;
  const boxWidth = (PAGE.width - PAGE.margin * 2 - gap) / 2;
  const boxHeight = 23;
  for (let index = 0; index < kpis.length; index += 2) {
    y = ensureSpace(pdf, y, boxHeight + 4);
    for (let offset = 0; offset < 2; offset += 1) {
      const item = kpis[index + offset];
      if (!item) continue;
      const x = PAGE.margin + offset * (boxWidth + gap);
      pdf.setDrawColor(226, 232, 240);
      pdf.setFillColor(255, 255, 255);
      pdf.roundedRect(x, y, boxWidth, boxHeight, 2, 2, "FD");
      pdf.setTextColor(100, 116, 139);
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(7.5);
      const label = pdf.splitTextToSize(safeText(item.label), boxWidth - 8);
      pdf.text(label.slice(0, 2), x + 4, y + 6);
      pdf.setTextColor(15, 23, 42);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(15);
      const value = pdf.splitTextToSize(safeText(item.value), boxWidth - 8);
      pdf.text(value.slice(0, 1), x + 4, y + 17);
    }
    y += boxHeight + 4;
  }
  return y + 3;
}

function drawChart(pdf: JsPdf, chart: PdfChart, y: number) {
  const blockHeight = 84;
  y = ensureSpace(pdf, y, blockHeight);
  y = drawSectionTitle(pdf, chart.title, chart.subtitle, y);
  y += 2;

  const plotX = PAGE.margin + 18;
  const plotY = y;
  const plotWidth = PAGE.width - PAGE.margin * 2 - 22;
  const plotHeight = 55;
  const values = chart.values.map((value) => Number(value || 0));
  const maximum = Math.max(0, ...values);
  const minimum = Math.min(0, ...values);
  const range = maximum - minimum || 1;
  const formatValue = chart.formatValue || shortNumber;

  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(6.5);
  for (let tick = 0; tick <= 4; tick += 1) {
    const ratio = tick / 4;
    const gridY = plotY + plotHeight - ratio * plotHeight;
    const tickValue = minimum + ratio * range;
    pdf.setDrawColor(226, 232, 240);
    pdf.setLineWidth(0.2);
    pdf.line(plotX, gridY, plotX + plotWidth, gridY);
    pdf.setTextColor(100, 116, 139);
    pdf.text(
      safeText(formatValue(tickValue)),
      plotX - 2,
      gridY + 1.8,
      { align: "right" },
    );
  }

  pdf.setDrawColor(148, 163, 184);
  pdf.line(plotX, plotY, plotX, plotY + plotHeight);
  pdf.line(plotX, plotY + plotHeight, plotX + plotWidth, plotY + plotHeight);

  if (values.length > 0) {
    const [red, green, blue] = chart.color || [255, 88, 81];
    pdf.setDrawColor(red, green, blue);
    pdf.setFillColor(red, green, blue);
    pdf.setLineWidth(0.8);
    const denominator = Math.max(1, values.length - 1);
    const points = values.map((value, index) => ({
      x: plotX + (index / denominator) * plotWidth,
      y: plotY + plotHeight - ((value - minimum) / range) * plotHeight,
    }));
    for (let index = 1; index < points.length; index += 1) {
      pdf.line(
        points[index - 1].x,
        points[index - 1].y,
        points[index].x,
        points[index].y,
      );
    }
    if (points.length === 1) pdf.circle(points[0].x, points[0].y, 1, "F");

    const labelIndexes = Array.from(
      new Set(
        [0, 0.25, 0.5, 0.75, 1].map((ratio) =>
          Math.round(ratio * (chart.labels.length - 1)),
        ),
      ),
    ).filter((index) => index >= 0 && index < chart.labels.length);
    pdf.setTextColor(100, 116, 139);
    pdf.setFontSize(6.5);
    labelIndexes.forEach((index) => {
      const x = plotX + (index / denominator) * plotWidth;
      pdf.text(safeText(chart.labels[index]), x, plotY + plotHeight + 5, {
        align:
          index === 0
            ? "left"
            : index === chart.labels.length - 1
              ? "right"
              : "center",
      });
    });
  } else {
    pdf.setTextColor(148, 163, 184);
    pdf.setFontSize(9);
    pdf.text(
      "No performance data for this date range.",
      plotX + plotWidth / 2,
      plotY + plotHeight / 2,
      { align: "center" },
    );
  }

  return plotY + plotHeight + 13;
}

function tableWidths(columns: string[]) {
  const available = PAGE.width - PAGE.margin * 2;
  if (columns.length === 1) return [available];
  if (/^(name|date)$/i.test(columns[0])) {
    const first = columns.length > 5 ? available * 0.25 : available * 0.3;
    const rest = (available - first) / (columns.length - 1);
    return [first, ...Array(columns.length - 1).fill(rest)];
  }
  return Array(columns.length).fill(available / columns.length);
}

function drawTableHeader(
  pdf: JsPdf,
  columns: string[],
  widths: number[],
  y: number,
) {
  const height = 9;
  pdf.setFillColor(248, 250, 252);
  pdf.setDrawColor(226, 232, 240);
  pdf.rect(PAGE.margin, y, widths.reduce((sum, width) => sum + width, 0), height, "FD");
  pdf.setTextColor(71, 85, 105);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(columns.length > 6 ? 5.5 : 6.5);
  let x = PAGE.margin;
  columns.forEach((column, index) => {
    const lines = pdf.splitTextToSize(safeText(column), widths[index] - 3);
    pdf.text(lines.slice(0, 2), x + 1.5, y + 3.5);
    x += widths[index];
  });
  return y + height;
}

function drawTable(pdf: JsPdf, table: PdfTable, y: number) {
  y = ensureSpace(pdf, y, 24);
  y = drawSectionTitle(pdf, table.title, table.subtitle, y);
  y += 2;
  const widths = tableWidths(table.columns);
  y = drawTableHeader(pdf, table.columns, widths, y);

  pdf.setFont("helvetica", "normal");
  pdf.setTextColor(15, 23, 42);
  pdf.setFontSize(table.columns.length > 6 ? 5.2 : 6.4);

  for (const rawRow of table.rows) {
    const row = table.columns.map((_, index) => safeText(rawRow[index] ?? ""));
    const lines = row.map((cell, index) =>
      pdf.splitTextToSize(cell, Math.max(4, widths[index] - 3)).slice(0, 3),
    );
    const lineCount = Math.max(1, ...lines.map((cellLines) => cellLines.length));
    const rowHeight = Math.max(7, lineCount * 3 + 2.5);
    if (y + rowHeight > PAGE.footerTop) {
      y = addPage(pdf);
      y = drawTableHeader(pdf, table.columns, widths, y);
      pdf.setFont("helvetica", "normal");
      pdf.setTextColor(15, 23, 42);
      pdf.setFontSize(table.columns.length > 6 ? 5.2 : 6.4);
    }
    pdf.setDrawColor(226, 232, 240);
    pdf.line(PAGE.margin, y, PAGE.width - PAGE.margin, y);
    let x = PAGE.margin;
    lines.forEach((cellLines, index) => {
      pdf.text(cellLines, x + 1.5, y + 3.5);
      x += widths[index];
    });
    y += rowHeight;
  }
  return y + 8;
}

function addFooters(pdf: JsPdf) {
  const pageCount = pdf.getNumberOfPages();
  for (let page = 1; page <= pageCount; page += 1) {
    pdf.setPage(page);
    pdf.setDrawColor(226, 232, 240);
    pdf.line(PAGE.margin, PAGE.footerTop, PAGE.width - PAGE.margin, PAGE.footerTop);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(7);
    pdf.setTextColor(100, 116, 139);
    pdf.text("Meridian Analytics", PAGE.margin, PAGE.footerTop + 4);
    pdf.text(`Page ${page} of ${pageCount}`, PAGE.width - PAGE.margin, PAGE.footerTop + 4, {
      align: "right",
    });
  }
}

export async function createReportPdfArrayBuffer(report: PdfReport) {
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const accent: [number, number, number] = report.brandColor ?? [255, 88, 81];
  let y = PAGE.margin;

  pdf.setTextColor(...accent);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(10);
  pdf.text(safeText(report.brand).toUpperCase(), PAGE.margin, y);
  y += 8;

  pdf.setTextColor(15, 23, 42);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(22);
  const titleLines = pdf.splitTextToSize(safeText(report.title), PAGE.width - PAGE.margin * 2);
  pdf.text(titleLines, PAGE.margin, y);
  y += titleLines.length * 8 + 2;

  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(8);
  pdf.setTextColor(100, 116, 139);
  for (const line of report.meta || []) {
    pdf.text(safeText(line), PAGE.margin, y);
    y += 4;
  }
  y += 3;
  pdf.setDrawColor(226, 232, 240);
  pdf.line(PAGE.margin, y, PAGE.width - PAGE.margin, y);
  y += 9;

  y = drawKpis(pdf, report.kpis || [], y);
  for (const chart of report.charts || []) y = drawChart(pdf, chart, y);
  for (const table of report.tables || []) y = drawTable(pdf, table, y);

  addFooters(pdf);
  return pdf.output("arraybuffer");
}

export async function downloadReportPdf(
  report: PdfReport,
  filename = "campaign-report.pdf",
) {
  if (typeof window === "undefined") {
    throw new Error("PDF export is only available in the browser.");
  }

  const bytes = await createReportPdfArrayBuffer(report);
  const blob = new Blob([bytes], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = safeFilename(filename);
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
}
