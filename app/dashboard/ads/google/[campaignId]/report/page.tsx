"use client";

export const dynamic = "force-dynamic";

import { downloadReportPdf } from "@/lib/report-pdf";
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
  | "clicks"
  | "conversions"
  | "conversionValue"
  | "ctr"
  | "cpc"
  | "costPerConversion";
type Values = Record<Metric, number>;
type Campaign = {
  campaignId: string;
  campaignName: string;
  status?: string | null;
  channelType?: string | null;
};
type Daily = Values & { date: string };
type AdGroup = Values & {
  adGroupId: string;
  adGroupName: string;
  status?: string | null;
};

const METRICS: {
  id: Metric;
  label: string;
  kind?: "currency" | "percent";
}[] = [
  { id: "spend", label: "Spend", kind: "currency" },
  { id: "impressions", label: "Impressions" },
  { id: "clicks", label: "Clicks" },
  { id: "conversions", label: "Conversions" },
  { id: "conversionValue", label: "Conversion Value", kind: "currency" },
  { id: "ctr", label: "CTR", kind: "percent" },
  { id: "cpc", label: "CPC", kind: "currency" },
  {
    id: "costPerConversion",
    label: "Cost / Conversion",
    kind: "currency",
  },
];
const ALL_METRICS = METRICS.map((item) => item.id);
const DEFAULT_KPIS: Metric[] = [
  "spend",
  "impressions",
  "clicks",
  "conversions",
];
const DEFAULT_COLUMNS: Metric[] = [
  "spend",
  "impressions",
  "clicks",
  "conversions",
];
const EMPTY = Object.fromEntries(
  ALL_METRICS.map((metric) => [metric, 0]),
) as Values;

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

function GoogleCampaignReportContent() {
  const { status } = useSession();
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
        (search.get("sections") ?? "adGroupsTable").split(",").filter(Boolean),
      ),
    [search],
  );
  const adGroupColumns = useMemo(
    () =>
      parseMetricList(search.get("adGroupColumns"), DEFAULT_COLUMNS).length
        ? parseMetricList(search.get("adGroupColumns"), DEFAULT_COLUMNS)
        : DEFAULT_COLUMNS,
    [search],
  );

  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [summary, setSummary] = useState<Values>({ ...EMPTY });
  const [daily, setDaily] = useState<Daily[]>([]);
  const [adGroups, setAdGroups] = useState<AdGroup[]>([]);
  const [currency, setCurrency] = useState("USD");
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
      const response = await fetch(
        `/api/google-ads/campaigns/${encodeURIComponent(campaignId)}?${params}`,
        { cache: "no-store" },
      );
      const data = await response.json();
      if (!response.ok || data.error)
        throw new Error(data.error || "Unable to load campaign report.");
      setCampaign(data.campaign);
      setSummary({ ...EMPTY, ...(data.summary || {}) });
      setDaily(
        (data.metrics || []).map((row: Daily) => ({ ...EMPTY, ...row })),
      );
      setAdGroups(
        (data.adGroupBreakdown || []).map((row: AdGroup) => ({
          ...EMPTY,
          ...row,
        })),
      );
      setCurrency(data.currency || "USD");
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to load campaign report.",
      );
    } finally {
      setLoading(false);
    }
  }, [status, clientId, campaignId, start, end]);

  useEffect(() => {
    void load();
  }, [load]);

  const money = useCallback(
    (amount: number) =>
      new Intl.NumberFormat("en-US", {
        style: "currency",
        currency,
        maximumFractionDigits: 2,
      }).format(amount || 0),
    [currency],
  );
  const format = useCallback(
    (metric: Metric, amount: number) => {
      const kind = METRICS.find((item) => item.id === metric)?.kind;
      if (kind === "currency") return money(amount);
      if (kind === "percent") return `${Number(amount || 0).toFixed(2)}%`;
      return Number(amount || 0).toLocaleString("en-US", {
        maximumFractionDigits: 2,
      });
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
            `${row.adGroupName}\nID ${row.adGroupId}`,
            title(row.status),
            ...adGroupColumns.map((metric) => format(metric, row[metric])),
          ]),
        });
      }

      await downloadReportPdf(
        {
          brand: "MERIDIAN | GOOGLE ADS",
          brandColor: [255, 88, 81],
          title: campaign?.campaignName || "Campaign Report",
          meta: [
            `${title(campaign?.channelType)} | ID ${campaignId}`,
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
            values: daily.map((row) => Number(row[metric] || 0)),
            color: [255, 88, 81] as [number, number, number],
            formatValue: (value: number) => format(metric, value),
          })),
          tables: reportTables,
        },
        `${(campaign?.campaignName || "Google-Ads-Campaign").replace(/[^a-z0-9]+/gi, "-")}-${start}-${end}.pdf`,
      );
    } catch (downloadError) {
      console.error("Google Ads campaign PDF export failed:", downloadError);
      setExportError("Unable to create the PDF. Please try again.");
    } finally {
      setExporting(false);
    }
  };

  if (status === "loading" || loading)
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100 text-sm text-slate-500">
        Preparing Google Ads campaign report...
      </div>
    );

  return (
    <div className="min-h-screen bg-slate-100 px-4 py-8 text-slate-950 sm:px-8">
      <div className="no-export mx-auto mb-4 flex max-w-6xl items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => window.close()}
          className="rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700"
        >
          Close
        </button>
        <button
          type="button"
          onClick={downloadPdf}
          disabled={exporting || !!error}
          className="rounded-full bg-[#FF5851] px-5 py-2 text-xs font-semibold text-white disabled:opacity-50"
        >
          {exporting ? "Creating PDF..." : "Download PDF"}
        </button>
      </div>
      {exportError && (
        <div className="no-export mx-auto mb-4 max-w-6xl rounded-xl border border-red-200 bg-white px-4 py-3 text-sm text-red-700">
          {exportError}
        </div>
      )}
      {error ? (
        <div className="mx-auto max-w-6xl rounded-xl border border-red-200 bg-white p-8 text-sm text-red-700">
          {error}
        </div>
      ) : (
        <div className="mx-auto max-w-6xl bg-white p-8 sm:p-10">
          <header
            className="mb-8 border-b border-slate-200 pb-6"
            data-pdf-section
          >
            <p className="text-sm font-black tracking-[0.18em] text-[#FF5851]">
              MERIDIAN · GOOGLE ADS
            </p>
            <h1 className="mt-2 text-3xl font-black">
              {campaign?.campaignName || "Campaign Report"}
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              {title(campaign?.channelType)} · ID {campaignId}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {formatDate(start)} to {formatDate(end)}
            </p>
          </header>

          {kpiMetrics.length > 0 && (
            <section className="mb-10" data-pdf-section>
              <h2 className="mb-4 text-lg font-black">Campaign Summary</h2>
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                {kpiMetrics.map((metric) => (
                  <div
                    key={metric}
                    className="rounded-xl border border-slate-200 p-5"
                  >
                    <p className="text-xs font-semibold text-slate-500">
                      {label(metric)}
                    </p>
                    <p className="mt-2 text-2xl font-black">
                      {format(metric, summary[metric])}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {chartMetrics.map((metric) => (
            <section key={metric} className="mb-10" data-pdf-section>
              <h2 className="text-lg font-black">{label(metric)} Over Time</h2>
              <p className="mb-5 mt-1 text-xs text-slate-500">
                Daily {label(metric).toLowerCase()}
              </p>
              {daily.length ? (
                <div className="h-[360px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={daily}
                      margin={{ top: 10, right: 24, left: 8, bottom: 5 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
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
                        formatter={(value: number) => [
                          format(metric, Number(value || 0)),
                          label(metric),
                        ]}
                      />
                      <Line
                        type="monotone"
                        dataKey={metric}
                        stroke="#FF5851"
                        strokeWidth={2.5}
                        dot={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="rounded-xl bg-slate-50 py-16 text-center text-sm text-slate-400">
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
              <div className="overflow-hidden rounded-xl border border-slate-200">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-xs text-slate-500">
                    <tr>
                      <th className="px-4 py-3 text-left">Date</th>
                      {metricGroup.map((metric) => (
                        <th key={metric} className="px-4 py-3 text-right">
                          {label(metric)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {daily.map((row) => (
                      <tr key={row.date} className="border-t border-slate-200">
                        <td className="px-4 py-3">{formatDate(row.date)}</td>
                        {metricGroup.map((metric) => (
                          <td key={metric} className="px-4 py-3 text-right">
                            {format(metric, row[metric])}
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
            <section className="mb-10" data-pdf-section>
              <h2 className="mb-1 text-lg font-black">Ad Groups</h2>
              <p className="mb-4 text-xs text-slate-500">
                {adGroups.length} ad group{adGroups.length === 1 ? "" : "s"}
              </p>
              <div className="overflow-hidden rounded-xl border border-slate-200">
                <table className="w-full text-[10px]">
                  <thead className="bg-slate-50 text-slate-500">
                    <tr>
                      <th className="px-3 py-3 text-left">Name</th>
                      <th className="px-3 py-3 text-left">Status</th>
                      {adGroupColumns.map((metric) => (
                        <th key={metric} className="px-3 py-3 text-right">
                          {label(metric)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {adGroups.length ? (
                      adGroups.map((row) => (
                        <tr
                          key={row.adGroupId}
                          className="border-t border-slate-200"
                        >
                          <td className="max-w-[240px] px-3 py-3">
                            <p className="font-semibold">{row.adGroupName}</p>
                            <p className="mt-0.5 text-[9px] text-slate-400">
                              ID {row.adGroupId}
                            </p>
                          </td>
                          <td className="px-3 py-3">{title(row.status)}</td>
                          {adGroupColumns.map((metric) => (
                            <td key={metric} className="px-3 py-3 text-right">
                              {format(metric, row[metric])}
                            </td>
                          ))}
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td
                          colSpan={adGroupColumns.length + 2}
                          className="px-3 py-10 text-center text-slate-400"
                        >
                          No ad groups available for this report.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}

export default function GoogleCampaignReportPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-sm">
          Preparing Google Ads campaign report...
        </div>
      }
    >
      <GoogleCampaignReportContent />
    </Suspense>
  );
}
