"use client";

import { fetchAnalytics } from "@/lib/analytics-request-cache";

export const dynamic = "force-dynamic";

import { useSession } from "next-auth/react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

type Metric =
  | "spend"
  | "impressions"
  | "cpm"
  | "reach"
  | "costPer1000Reached"
  | "frequency"
  | "destinationClicks"
  | "destinationCpc"
  | "destinationCtr"
  | "videoViews2s"
  | "videoViews6s"
  | "videoViews25"
  | "videoViews50"
  | "videoViews75"
  | "videoViews100"
  | "averagePlayTimePerUser"
  | "averagePlayTimePerVideoView"
  | "clicksAll"
  | "conversions";
type Values = Record<Metric, number>;
type Campaign = {
  campaignId: string;
  campaignName: string;
  status?: string | null;
  objective?: string | null;
  budget?: number | null;
  budgetMode?: string | null;
};
type Daily = Values & { date: string };
type Breakdown = Values & {
  id: string;
  name: string;
  secondary: string;
  status?: string | null;
};

const METRICS: {
  id: Metric;
  label: string;
  kind?: "currency" | "percent" | "decimal" | "seconds";
}[] = [
  { id: "spend", label: "Spend", kind: "currency" },
  { id: "impressions", label: "Impressions" },
  { id: "cpm", label: "CPM", kind: "currency" },
  { id: "reach", label: "Reach" },
  {
    id: "costPer1000Reached",
    label: "Cost per 1,000 People Reached",
    kind: "currency",
  },
  { id: "frequency", label: "Frequency", kind: "decimal" },
  { id: "destinationClicks", label: "Clicks (Destination)" },
  { id: "destinationCpc", label: "CPC (Destination)", kind: "currency" },
  { id: "destinationCtr", label: "CTR (Destination)", kind: "percent" },
  { id: "videoViews2s", label: "2-Second Video Views" },
  { id: "videoViews6s", label: "6-Second Video Views" },
  { id: "videoViews25", label: "Video Views at 25%" },
  { id: "videoViews50", label: "Video Views at 50%" },
  { id: "videoViews75", label: "Video Views at 75%" },
  { id: "videoViews100", label: "Video Views at 100%" },
  {
    id: "averagePlayTimePerUser",
    label: "Average Play Time per User",
    kind: "seconds",
  },
  {
    id: "averagePlayTimePerVideoView",
    label: "Average Play Time per Video View",
    kind: "seconds",
  },
  { id: "clicksAll", label: "Clicks (All)" },
  { id: "conversions", label: "Conversions" },
];
const ALL_METRICS = METRICS.map((item) => item.id);
const DEFAULT_KPIS: Metric[] = [
  "spend",
  "impressions",
  "reach",
  "destinationClicks",
  "conversions",
];
const DEFAULT_COLUMNS: Metric[] = [
  "spend",
  "impressions",
  "reach",
  "frequency",
  "destinationClicks",
  "conversions",
];
const EMPTY = Object.fromEntries(
  ALL_METRICS.map((metric) => [metric, 0]),
) as Values;

function finiteNumber(value: unknown) {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  const normalized = String(value ?? "")
    .trim()
    .replace(/[,%$€£₱\s]/g, "")
    .replace(/^\((.*)\)$/, "-$1");
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
}

function normalizeValues(source: unknown): Values {
  const row = source && typeof source === "object" ? source : {};
  return Object.fromEntries(
    ALL_METRICS.map((metric) => [
      metric,
      finiteNumber((row as Record<string, unknown>)[metric]),
    ]),
  ) as Values;
}

function formatDate(value: string, includeYear = true) {
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  const date = new Date(year, month - 1, day);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    ...(includeYear ? { year: "numeric" as const } : {}),
  });
}

function title(value?: string | null) {
  return value
    ? value
        .toLowerCase()
        .split("_")
        .map((word) => word[0].toUpperCase() + word.slice(1))
        .join(" ")
    : "—";
}

function parseMetricList(raw: string | null, fallback: Metric[]) {
  if (raw === null) return fallback;
  return raw
    .split(",")
    .filter((item): item is Metric => ALL_METRICS.includes(item as Metric));
}

function normalizeBreakdown(row: any, kind: "adGroup" | "ad"): Breakdown {
  const id = kind === "adGroup" ? row.adGroupId || row.id : row.adId || row.id;
  const name =
    kind === "adGroup" ? row.adGroupName || row.name : row.adName || row.name;
  const secondary =
    kind === "adGroup"
      ? row.secondary || row.adGroupId || row.id
      : row.secondary ||
        `${row.adGroupName || "Ad"}${row.adFormat || row.assetType ? ` · ${row.adFormat || row.assetType}` : ""}`;
  return {
    ...row,
    ...normalizeValues(row),
    id: String(id || ""),
    name: String(name || "Unnamed"),
    secondary: String(secondary || ""),
    status: row.status,
  };
}

function CampaignReportContent() {
  const { data: session, status } = useSession();
  const userId = (session?.user as { id?: string } | undefined)?.id;
  const router = useRouter();
  const route = useParams<{ campaignId: string }>();
  const search = useSearchParams();
  const campaignId = route.campaignId || "";
  const clientId = search.get("clientId") || "";
  const start = search.get("start") || "";
  const end = search.get("end") || "";
  const kpiMetrics = useMemo(
    () => parseMetricList(search.get("kpis"), DEFAULT_KPIS),
    [search],
  );
  const chartMetrics = useMemo(
    () => parseMetricList(search.get("charts"), ["spend"]),
    [search],
  );
  const tableMetrics = useMemo(
    () => parseMetricList(search.get("tables"), []),
    [search],
  );
  const sections = useMemo(
    () =>
      new Set(
        (search.get("sections") ?? "adGroupsTable,adsTable")
          .split(",")
          .filter(Boolean),
      ),
    [search],
  );
  const adGroupColumns = useMemo(
    () => parseMetricList(search.get("adGroupColumns"), DEFAULT_COLUMNS),
    [search],
  );
  const adColumns = useMemo(
    () => parseMetricList(search.get("adColumns"), DEFAULT_COLUMNS),
    [search],
  );

  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [summary, setSummary] = useState<Values>({ ...EMPTY });
  const [daily, setDaily] = useState<Daily[]>([]);
  const [adGroups, setAdGroups] = useState<Breakdown[]>([]);
  const [ads, setAds] = useState<Breakdown[]>([]);
  const [currency, setCurrency] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");
  const [exportError, setExportError] = useState("");

  useEffect(() => {
    if (status === "unauthenticated") router.push("/login");
  }, [status, router]);
  const load = useCallback(async () => {
    if (
      status !== "authenticated" ||
      !clientId ||
      !campaignId ||
      !start ||
      !end
    )
      return;
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ clientId, start, end });
      const response = await fetchAnalytics(userId, `/api/tiktok-ads/campaigns/${encodeURIComponent(campaignId)}?${params}`);
      const data = await response.json();
      if (!response.ok || data.error)
        throw new Error(data.error || "Unable to load campaign report.");
      setCampaign(data.campaign);
      setSummary(normalizeValues(data.summary));
      setDaily(
        (data.daily || []).map((row: Record<string, unknown>) => ({
          ...normalizeValues(row),
          date: String(row.date || ""),
        })),
      );
      setAdGroups(
        (data.adGroups || []).map((row: any) =>
          normalizeBreakdown(row, "adGroup"),
        ),
      );
      setAds((data.ads || []).map((row: any) => normalizeBreakdown(row, "ad")));
      setCurrency(data.currency || null);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to load campaign report.",
      );
    } finally {
      setLoading(false);
    }
  }, [status, userId, clientId, campaignId, start, end]);
  useEffect(() => {
    void load();
  }, [load]);

  const money = useCallback(
    (amount: number) => {
      const currencyCode = String(currency || "")
        .trim()
        .toUpperCase();
      if (!/^[A-Z]{3}$/.test(currencyCode)) return `${finiteNumber(amount).toLocaleString("en-US", { maximumFractionDigits: 2 })} (currency unavailable)`;
      return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: currencyCode,
        maximumFractionDigits: 2,
      }).format(finiteNumber(amount));
    },
    [currency],
  );
  const format = useCallback(
    (key: Metric, amount: number) => {
      const kind = METRICS.find((item) => item.id === key)?.kind;
      const value = finiteNumber(amount);
      if (kind === "currency") return money(value);
      if (kind === "percent") return `${value.toFixed(2)}%`;
      if (kind === "decimal") return value.toFixed(2);
      if (kind === "seconds") return `${value.toFixed(2)}s`;
      return Math.round(value).toLocaleString();
    },
    [money],
  );
  const label = (metric: Metric) =>
    METRICS.find((item) => item.id === metric)?.label || metric;

  const downloadPdf = async () => {
    if (exporting) return;
    setExporting(true);
    setExportError("");
    try {
      const reportTables = Array.from(
        { length: Math.ceil(tableMetrics.length / 4) },
        (_, index) => tableMetrics.slice(index * 4, index * 4 + 4),
      ).map((metricGroup, index) => ({
        title: `Daily Performance${tableMetrics.length > 4 ? ` ${index + 1}` : ""}`,
        columns: ["Date", ...metricGroup.map(label)],
        rows: daily.map((row) => [
          formatDate(row.date),
          ...metricGroup.map((metric) => format(metric, row[metric])),
        ]),
      }));

      if (sections.has("adGroupsTable")) {
        reportTables.push({
          title: "Ad Groups",
          columns: ["Name", "Status", ...adGroupColumns.map(label)],
          rows: adGroups.map((row) => [
            `${row.name}\n${row.secondary}`,
            title(row.status),
            ...adGroupColumns.map((metric) => format(metric, row[metric])),
          ]),
        });
      }
      if (sections.has("adsTable")) {
        reportTables.push({
          title: "Ads",
          columns: ["Name", "Status", ...adColumns.map(label)],
          rows: ads.map((row) => [
            `${row.name}\n${row.secondary}`,
            title(row.status),
            ...adColumns.map((metric) => format(metric, row[metric])),
          ]),
        });
      }

      const report = {
          brand: "MERIDIAN | TIKTOK ADS",
          brandColor: [254, 44, 85],
          title: campaign?.campaignName || "Campaign Report",
          meta: [
            `${title(campaign?.objective)} | ID ${campaignId}`,
            `${formatDate(start)} to ${formatDate(end)}`,
          ],
          kpis: kpiMetrics.map((metric) => ({
            label: label(metric),
            value: format(metric, summary[metric]),
          })),
          charts: chartMetrics.map((metric) => ({
            title: `${label(metric)} Over Time`,
            subtitle: `Daily ${label(metric).toLowerCase()}`,
            labels: daily.map((row) => formatDate(row.date, false)),
            values: daily.map((row) => finiteNumber(row[metric])),
            color: [254, 44, 85],
          })),
          tables: reportTables,
        };
      const filename = `${(campaign?.campaignName || "TikTok-Campaign").replace(/[^a-z0-9]+/gi, "-")}-${start}-${end}.pdf`;
      const response = await fetch("/api/tiktok-ads/report-pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientId, filename, report }),
      });
      if (!response.ok) {
        const contentType = response.headers.get("content-type") || "";
        const detail = contentType.includes("application/json")
          ? (await response.json()).error
          : await response.text();
        throw new Error(detail || `PDF service returned ${response.status}.`);
      }
      const blob = await response.blob();
      if (!blob.size) throw new Error("The PDF service returned an empty file.");
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
    } catch (downloadError) {
      console.error("TikTok campaign PDF export failed:", downloadError);
      setExportError(
        downloadError instanceof Error && downloadError.message
          ? `Unable to create the PDF: ${downloadError.message}`
          : "Unable to create the PDF. Please try again.",
      );
    } finally {
      setExporting(false);
    }
  };

  if (status === "loading" || loading)
    return (
      <div className="flex min-h-screen items-center justify-center bg-sunken text-sm text-muted">
        Preparing TikTok campaign report...
      </div>
    );

  return (
    <div className="min-h-screen bg-sunken px-4 py-8 text-ink sm:px-8">
      <div className="no-export mx-auto mb-4 flex max-w-6xl items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => window.close()}
          className="rounded-full border border-edge bg-tile px-4 py-2 text-xs font-semibold text-ink"
        >
          Close
        </button>
        <button
          type="button"
          onClick={downloadPdf}
          disabled={exporting || !!error}
          className="rounded-full bg-action px-5 py-2 text-xs font-semibold text-on-action disabled:opacity-50"
        >
          {exporting ? "Creating PDF..." : "Download PDF"}
        </button>
      </div>
      {exportError && (
        <div className="no-export mx-auto mb-4 max-w-6xl rounded-xl border border-edge bg-tile px-4 py-3 text-sm text-accent-ink">
          {exportError}
        </div>
      )}
      {error ? (
        <div className="mx-auto max-w-6xl rounded-xl border border-edge bg-tile p-8 text-sm text-accent-ink">
          {error}
        </div>
      ) : (
        <div className="mx-auto max-w-6xl bg-tile p-8 sm:p-10">
          <header
            className="mb-8 border-b border-edge pb-6"
            data-pdf-section
          >
            <p className="text-sm font-black tracking-[0.18em] text-accent-ink">
              MERIDIAN · TIKTOK ADS
            </p>
            <h1 className="mt-2 text-3xl font-black">
              {campaign?.campaignName || "Campaign Report"}
            </h1>
            <p className="mt-2 text-sm text-muted">
              {title(campaign?.objective)} · ID {campaignId}
            </p>
            <p className="mt-1 text-xs text-muted">
              {formatDate(start)} to {formatDate(end)}
            </p>
          </header>

          {kpiMetrics.length > 0 && (
            <section className="mb-10" data-pdf-section>
              <h2 className="mb-4 text-lg font-black">Campaign Summary</h2>
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                {kpiMetrics.map((selectedMetric) => (
                  <div
                    key={selectedMetric}
                    className="rounded-xl border border-edge p-5"
                  >
                    <p className="text-xs font-semibold text-muted">
                      {label(selectedMetric)}
                    </p>
                    <p className="mt-2 text-2xl font-black">
                      {format(selectedMetric, summary[selectedMetric])}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {chartMetrics.map((selectedMetric) => (
            <section key={selectedMetric} className="mb-10" data-pdf-section>
              <h2 className="text-lg font-black">
                {label(selectedMetric)} Over Time
              </h2>
              <p className="mb-5 mt-1 text-xs text-muted">
                Daily {label(selectedMetric).toLowerCase()}
              </p>
              {daily.length ? (
                <div className="h-[360px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={daily}
                      margin={{ top: 10, right: 24, left: 8, bottom: 5 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--studio-edge)" />
                      <XAxis
                        dataKey="date"
                        tickFormatter={(value) =>
                          formatDate(String(value), false)
                        }
                        tick={{ fontSize: 11 }}
                      />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip
                        labelFormatter={(value) => formatDate(String(value))}
                        formatter={(value) => [
                          format(selectedMetric, Number(value || 0)),
                          label(selectedMetric),
                        ]}
                      />
                      <Line
                        type="monotone"
                        dataKey={selectedMetric}
                        stroke="var(--studio-accent)"
                        strokeWidth={2.5}
                        dot={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="rounded-xl bg-canvas py-16 text-center text-sm text-muted">
                  No performance data for this date range.
                </div>
              )}
            </section>
          ))}

          {Array.from(
            { length: Math.ceil(tableMetrics.length / 4) },
            (_, index) => tableMetrics.slice(index * 4, index * 4 + 4),
          ).map((metricGroup, index) => (
            <section
              key={metricGroup.join("-")}
              className="mb-10"
              data-pdf-section
            >
              <h2 className="mb-4 text-lg font-black">
                Daily Performance
                {tableMetrics.length > 4 ? ` ${index + 1}` : ""}
              </h2>
              <div className="overflow-hidden rounded-xl border border-edge">
                <table className="w-full text-sm">
                  <thead className="bg-canvas text-xs text-muted">
                    <tr>
                      <th className="px-4 py-3 text-left">Date</th>
                      {metricGroup.map((selectedMetric) => (
                        <th
                          key={selectedMetric}
                          className="px-4 py-3 text-right"
                        >
                          {label(selectedMetric)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {daily.map((row) => (
                      <tr key={row.date} className="border-t border-edge">
                        <td className="px-4 py-3">{formatDate(row.date)}</td>
                        {metricGroup.map((selectedMetric) => (
                          <td
                            key={selectedMetric}
                            className="px-4 py-3 text-right"
                          >
                            {format(selectedMetric, row[selectedMetric])}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ))}

          {sections.has("adGroupsTable") && (
            <BreakdownReportTable
              title="Ad Groups"
              rows={adGroups}
              columns={adGroupColumns}
              format={format}
            />
          )}
          {sections.has("adsTable") && (
            <BreakdownReportTable
              title="Ads"
              rows={ads}
              columns={adColumns}
              format={format}
            />
          )}
        </div>
      )}
    </div>
  );
}

function BreakdownReportTable({
  title: heading,
  rows,
  columns,
  format,
}: {
  title: string;
  rows: Breakdown[];
  columns: Metric[];
  format: (metric: Metric, value: number) => string;
}) {
  const label = (metric: Metric) =>
    METRICS.find((item) => item.id === metric)?.label || metric;
  return (
    <section className="mb-10" data-pdf-section>
      <h2 className="mb-1 text-lg font-black">{heading}</h2>
      <p className="mb-4 text-xs text-muted">
        {rows.length} {heading.toLowerCase()}
      </p>
      <div className="overflow-hidden rounded-xl border border-edge">
        <table className="w-full text-[10px]">
          <thead className="bg-canvas text-muted">
            <tr>
              <th className="px-3 py-3 text-left">Name</th>
              <th className="px-3 py-3 text-left">Status</th>
              {columns.map((column) => (
                <th key={column} className="px-3 py-3 text-right">
                  {label(column)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length ? (
              rows.map((row) => (
                <tr key={row.id} className="border-t border-edge">
                  <td className="max-w-[240px] px-3 py-3">
                    <p className="font-semibold">{row.name}</p>
                    <p className="mt-0.5 text-[9px] text-muted">
                      {row.secondary}
                    </p>
                  </td>
                  <td className="px-3 py-3">{title(row.status)}</td>
                  {columns.map((column) => (
                    <td key={column} className="px-3 py-3 text-right">
                      {format(column, row[column])}
                    </td>
                  ))}
                </tr>
              ))
            ) : (
              <tr>
                <td
                  colSpan={columns.length + 2}
                  className="px-3 py-10 text-center text-muted"
                >
                  No {heading.toLowerCase()} available for this report.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default function TikTokCampaignReportPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-sm">Preparing TikTok campaign report...</div>
      }
    >
      <CampaignReportContent />
    </Suspense>
  );
}
