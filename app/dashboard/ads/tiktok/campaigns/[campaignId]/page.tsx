"use client";

export const dynamic = "force-dynamic";

import Sidebar from "@/components/sidebar";
import AudienceSkeleton from "@/components/skeletons/AudienceSkeleton";
import { useSession } from "next-auth/react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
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
type MetricReportFormat = "kpi" | "chart" | "table";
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
const EMPTY = Object.fromEntries(METRICS.map(({ id }) => [id, 0])) as Values;
const DEFAULT_BREAKDOWN_COLUMNS: Metric[] = [
  "spend",
  "impressions",
  "reach",
  "frequency",
  "destinationClicks",
  "conversions",
];
const RECOMMENDED_KPIS: Metric[] = [
  "spend",
  "impressions",
  "reach",
  "destinationClicks",
  "conversions",
];

function dateString(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
function initialDates() {
  const end = new Date();
  end.setDate(end.getDate() - 1);
  const start = new Date(end);
  start.setDate(start.getDate() - 29);
  return { start: dateString(start), end: dateString(end) };
}
function chartDate(value: string) {
  return new Date(`${value}T00:00:00`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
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
function statusClass(value?: string | null) {
  return value === "ENABLE"
    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
    : "border-amber-200 bg-amber-50 text-amber-700";
}

function CampaignDetailContent() {
  const { status } = useSession();
  const router = useRouter();
  const route = useParams<{ campaignId: string }>();
  const search = useSearchParams();
  const clientId = search.get("clientId") || "";
  const defaults = useMemo(initialDates, []);
  const [collapsed, setCollapsed] = useState(false);
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [summary, setSummary] = useState<Values>({ ...EMPTY });
  const [daily, setDaily] = useState<Daily[]>([]);
  const [adGroups, setAdGroups] = useState<Breakdown[]>([]);
  const [ads, setAds] = useState<Breakdown[]>([]);
  const [currency, setCurrency] = useState("USD");
  const [start, setStart] = useState(search.get("start") || defaults.start);
  const [end, setEnd] = useState(search.get("end") || defaults.end);
  const [appliedStart, setAppliedStart] = useState(start);
  const [appliedEnd, setAppliedEnd] = useState(end);
  const [metric, setMetric] = useState<Metric>("impressions");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showExportModal, setShowExportModal] = useState(false);
  const [reportKpiMetrics, setReportKpiMetrics] =
    useState<Metric[]>(RECOMMENDED_KPIS);
  const [reportChartMetrics, setReportChartMetrics] = useState<Metric[]>([
    "spend",
  ]);
  const [reportTableMetrics, setReportTableMetrics] = useState<Metric[]>([]);
  const [includeAdGroupsTable, setIncludeAdGroupsTable] = useState(true);
  const [includeAdsTable, setIncludeAdsTable] = useState(true);
  const [adGroupReportColumns, setAdGroupReportColumns] = useState<Metric[]>(
    DEFAULT_BREAKDOWN_COLUMNS,
  );
  const [adReportColumns, setAdReportColumns] = useState<Metric[]>(
    DEFAULT_BREAKDOWN_COLUMNS,
  );

  useEffect(() => {
    if (status === "unauthenticated") router.push("/login");
  }, [status, router]);
  const load = useCallback(async () => {
    if (status !== "authenticated" || !clientId || !route.campaignId) return;
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        clientId,
        start: appliedStart,
        end: appliedEnd,
      });
      const response = await fetch(
        `/api/tiktok-ads/campaigns/${encodeURIComponent(route.campaignId)}?${params}`,
        { cache: "no-store" },
      );
      const data = await response.json();
      if (!response.ok || data.error)
        throw new Error(data.error || "Unable to load campaign.");
      setCampaign(data.campaign);
      setSummary(data.summary || EMPTY);
      setDaily(data.daily || []);
      setAdGroups(
        (data.adGroups || []).map((row: any) => ({
          ...EMPTY,
          ...row,
          id: row.adGroupId || row.id,
          name: row.adGroupName || row.name,
          secondary: row.secondary || row.adGroupId || row.id,
        })),
      );
      setAds(
        (data.ads || []).map((row: any) => ({
          ...EMPTY,
          ...row,
          id: row.adId || row.id,
          name: row.adName || row.name,
          secondary:
            row.secondary ||
            `${row.adGroupName || "Ad"} · ${row.adFormat || row.assetType || "Asset"}`,
        })),
      );
      setCurrency(data.currency || "USD");
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to load campaign.",
      );
    } finally {
      setLoading(false);
    }
  }, [status, clientId, route.campaignId, appliedStart, appliedEnd]);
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
    (key: Metric, amount: number) => {
      const kind = METRICS.find((item) => item.id === key)?.kind;
      if (kind === "currency") return money(amount);
      if (kind === "percent") return `${Number(amount || 0).toFixed(2)}%`;
      if (kind === "decimal") return Number(amount || 0).toFixed(2);
      if (kind === "seconds") return `${Number(amount || 0).toFixed(2)}s`;
      return Math.round(amount || 0).toLocaleString();
    },
    [money],
  );
  const toggleMetricFormat = (
    selectedMetric: Metric,
    reportFormat: MetricReportFormat,
  ) => {
    const toggle = (current: Metric[]) =>
      current.includes(selectedMetric)
        ? current.filter((item) => item !== selectedMetric)
        : [...current, selectedMetric];
    if (reportFormat === "kpi") setReportKpiMetrics(toggle);
    if (reportFormat === "chart") setReportChartMetrics(toggle);
    if (reportFormat === "table") setReportTableMetrics(toggle);
  };
  const selectedReportItems =
    reportKpiMetrics.length +
    reportChartMetrics.length +
    reportTableMetrics.length +
    Number(includeAdGroupsTable) +
    Number(includeAdsTable);
  const applyRecommendedReportSelection = () => {
    setReportKpiMetrics(RECOMMENDED_KPIS);
    setReportChartMetrics([metric]);
    setReportTableMetrics([]);
    setIncludeAdGroupsTable(true);
    setIncludeAdsTable(true);
  };
  const clearReportSelection = () => {
    setReportKpiMetrics([]);
    setReportChartMetrics([]);
    setReportTableMetrics([]);
    setIncludeAdGroupsTable(false);
    setIncludeAdsTable(false);
  };
  const openReportPreview = () => {
    if (!clientId || !route.campaignId || selectedReportItems === 0) return;
    const params = new URLSearchParams({
      clientId,
      start: appliedStart,
      end: appliedEnd,
      kpis: reportKpiMetrics.join(","),
      charts: reportChartMetrics.join(","),
      tables: reportTableMetrics.join(","),
      sections: [
        ...(includeAdGroupsTable ? ["adGroupsTable"] : []),
        ...(includeAdsTable ? ["adsTable"] : []),
      ].join(","),
      adGroupColumns: adGroupReportColumns.join(","),
      adColumns: adReportColumns.join(","),
    });
    window.open(
      `/dashboard/ads/tiktok/campaigns/${encodeURIComponent(route.campaignId)}/report?${params}`,
      "_blank",
      "noopener,noreferrer",
    );
    setShowExportModal(false);
  };
  const back = `/dashboard/ads/tiktok?${new URLSearchParams({ clientId })}`;
  if (status === "loading") return <AudienceSkeleton />;

  return (
    <div className="flex min-h-screen bg-[var(--app-bg)]">
      <Sidebar
        collapsed={collapsed}
        onToggle={() => setCollapsed((value) => !value)}
      />
      <main
        className={`ml-0 min-w-0 w-full transition-all duration-300 ${collapsed ? "lg:ml-20 lg:w-[calc(100%-5rem)]" : "lg:ml-56 lg:w-[calc(100%-14rem)]"}`}
      >
        <div className="p-4 sm:p-6">
          <Link
            href={back}
            className="mb-3 inline-flex text-xs font-semibold text-[#FE2C55] hover:underline"
          >
            ← Back to TikTok campaigns
          </Link>
          <header className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="text-xs text-[var(--text-muted)]">
                TikTok Ads / Campaign Details
              </p>
              <h1 className="mt-1 text-xl font-black text-[var(--text-main)]">
                {campaign?.campaignName || "Campaign details"}
              </h1>
              <p className="mt-1 text-[10px] text-[var(--text-muted)]">
                Campaign ID: {route.campaignId}
              </p>
            </div>
            <div className="flex flex-wrap items-end gap-2">
              <button
                type="button"
                onClick={() => setShowExportModal(true)}
                disabled={loading || !campaign}
                className="rounded-full border border-[var(--border-soft)] bg-[var(--card-bg)] px-4 py-2 text-xs font-semibold text-[var(--text-main)] hover:border-[#FE2C55] hover:text-[#FE2C55] disabled:opacity-50"
              >
                Export Report
              </button>
              <DateField label="Start" value={start} onChange={setStart} />
              <DateField label="End" value={end} onChange={setEnd} />
              <button
                onClick={() =>
                  start <= end
                    ? (setAppliedStart(start), setAppliedEnd(end))
                    : setError("The start date must be before the end date.")
                }
                className="rounded-full bg-[#FE2C55] px-4 py-2 text-xs font-semibold text-white"
              >
                Apply
              </button>
            </div>
          </header>
          {error && (
            <div className="mb-4 rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-xs text-red-700">
              {error}
            </div>
          )}
          {loading ? (
            <AudienceSkeleton />
          ) : (
            campaign && (
              <>
                <section className="mb-4 rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] p-4 shadow-sm">
                  <div className="flex flex-wrap gap-5 text-xs">
                    <Info label="Status" value={title(campaign.status)} />
                    <Info label="Objective" value={title(campaign.objective)} />
                    <Info
                      label="Budget"
                      value={
                        campaign.budget == null ? "—" : money(campaign.budget)
                      }
                    />
                    <Info
                      label="Budget Mode"
                      value={title(campaign.budgetMode)}
                    />
                  </div>
                </section>
                <section className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-4">
                  {METRICS.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] p-4 shadow-sm"
                    >
                      <p className="min-h-8 text-[10px] font-semibold leading-4 text-[var(--text-muted)]">
                        {item.label}
                      </p>
                      <p className="mt-1 truncate text-lg font-black text-[var(--text-main)]">
                        {format(item.id, summary[item.id])}
                      </p>
                    </div>
                  ))}
                </section>
                <section className="mb-4 rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] p-5 shadow-sm">
                  <div className="mb-4">
                    <h2 className="text-sm font-black text-[var(--text-main)]">
                      Campaign Performance Over Time
                    </h2>
                    <p className="mt-1 text-xs text-[var(--text-muted)]">
                      Choose any KPI to chart for this campaign.
                    </p>
                  </div>
                  <div className="mb-4 flex flex-wrap gap-2">
                    {METRICS.map((item) => (
                      <button
                        key={item.id}
                        onClick={() => setMetric(item.id)}
                        className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${metric === item.id ? "border-[#FE2C55] bg-[#FE2C55] text-white" : "border-[var(--border-soft)] text-[var(--text-muted)]"}`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                  <div className="h-80 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={daily}>
                        <CartesianGrid
                          strokeDasharray="3 3"
                          stroke="var(--border-soft)"
                        />
                        <XAxis
                          dataKey="date"
                          tickFormatter={chartDate}
                          tick={{ fontSize: 11, fill: "var(--text-muted)" }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          tick={{ fontSize: 11, fill: "var(--text-muted)" }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip
                          labelFormatter={(value) => chartDate(String(value))}
                          formatter={(value: number) => [
                            format(metric, value),
                            METRICS.find((item) => item.id === metric)?.label,
                          ]}
                        />
                        <Line
                          type="monotone"
                          dataKey={metric}
                          stroke="#FE2C55"
                          strokeWidth={2.5}
                          dot={false}
                          activeDot={{ r: 4 }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </section>
                <BreakdownTable
                  title="Ad Group Breakdown"
                  empty="No ad-group data has been synced for this campaign yet."
                  rows={adGroups}
                  format={format}
                  onColumnsChange={setAdGroupReportColumns}
                />
                <BreakdownTable
                  title="Individual Ads and Assets"
                  empty="No individual ad data has been synced for this campaign yet."
                  rows={ads}
                  format={format}
                  onColumnsChange={setAdReportColumns}
                />
              </>
            )
          )}
        </div>
      </main>
      {showExportModal && (
        <ExportReportModal
          reportKpiMetrics={reportKpiMetrics}
          reportChartMetrics={reportChartMetrics}
          reportTableMetrics={reportTableMetrics}
          includeAdGroupsTable={includeAdGroupsTable}
          includeAdsTable={includeAdsTable}
          selectedReportItems={selectedReportItems}
          onToggleMetricFormat={toggleMetricFormat}
          onIncludeAdGroupsTable={setIncludeAdGroupsTable}
          onIncludeAdsTable={setIncludeAdsTable}
          onRecommended={applyRecommendedReportSelection}
          onClear={clearReportSelection}
          onPreview={openReportPreview}
          onClose={() => setShowExportModal(false)}
        />
      )}
    </div>
  );
}

function DateField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="text-[10px] font-semibold text-[var(--text-muted)]">
      {label}
      <input
        type="date"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1 block rounded-lg border border-[var(--border-soft)] bg-[var(--card-bg)] px-3 py-2 text-xs"
      />
    </label>
  );
}
function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[var(--text-muted)]">{label}</p>
      <p className="mt-1 font-semibold text-[var(--text-main)]">{value}</p>
    </div>
  );
}
function ExportReportModal({
  reportKpiMetrics,
  reportChartMetrics,
  reportTableMetrics,
  includeAdGroupsTable,
  includeAdsTable,
  selectedReportItems,
  onToggleMetricFormat,
  onIncludeAdGroupsTable,
  onIncludeAdsTable,
  onRecommended,
  onClear,
  onPreview,
  onClose,
}: {
  reportKpiMetrics: Metric[];
  reportChartMetrics: Metric[];
  reportTableMetrics: Metric[];
  includeAdGroupsTable: boolean;
  includeAdsTable: boolean;
  selectedReportItems: number;
  onToggleMetricFormat: (metric: Metric, format: MetricReportFormat) => void;
  onIncludeAdGroupsTable: (value: boolean) => void;
  onIncludeAdsTable: (value: boolean) => void;
  onRecommended: () => void;
  onClear: () => void;
  onPreview: () => void;
  onClose: () => void;
}) {
  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/40 p-4"
      onMouseDown={(event) => {
        if (event.currentTarget === event.target) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="tiktok-export-title"
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[var(--border-soft)] bg-[var(--card-bg)] shadow-2xl"
      >
        <div className="flex items-start justify-between border-b border-[var(--border-soft)] px-6 py-5">
          <div>
            <h2
              id="tiktok-export-title"
              className="text-lg font-black text-[var(--text-main)]"
            >
              Customize Campaign Report
            </h2>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Choose the KPIs, performance data, and breakdown tables to include
              in the PDF.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export options"
            className="rounded-lg px-2 py-1 text-xl text-[var(--text-muted)] hover:bg-[var(--app-bg)]"
          >
            ×
          </button>
        </div>
        <div className="space-y-5 px-6 py-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[var(--text-muted)]">
              {selectedReportItems} report item
              {selectedReportItems === 1 ? "" : "s"} selected
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={onRecommended}
                className="text-xs font-semibold text-[#FE2C55]"
              >
                Recommended
              </button>
              <button
                type="button"
                onClick={onClear}
                className="text-xs font-semibold text-[var(--text-muted)]"
              >
                Clear
              </button>
            </div>
          </div>
          <section>
            <h3 className="text-sm font-black text-[var(--text-main)]">
              Metric Format
            </h3>
            <p className="mb-3 mt-1 text-[11px] text-[var(--text-muted)]">
              Choose one or more formats for each metric. Charts are placed one
              per row in the PDF.
            </p>
            <div className="overflow-x-auto rounded-xl border border-[var(--border-soft)]">
              <div className="min-w-[520px]">
                <div className="grid grid-cols-[minmax(0,1fr)_68px_68px_68px] items-center bg-[var(--app-bg)] px-3 py-2 text-[10px] font-bold uppercase tracking-wide text-[var(--text-muted)]">
                  <span>Metric</span>
                  <span className="text-center">KPI</span>
                  <span className="text-center">Chart</span>
                  <span className="text-center">Table</span>
                </div>
                {METRICS.map((item) => (
                  <div
                    key={item.id}
                    className="grid grid-cols-[minmax(0,1fr)_68px_68px_68px] items-center border-t border-[var(--border-soft)] px-3 py-2"
                  >
                    <span className="pr-3 text-xs font-semibold text-[var(--text-main)]">
                      {item.label}
                    </span>
                    {(["kpi", "chart", "table"] as MetricReportFormat[]).map(
                      (reportFormat) => {
                        const selected =
                          reportFormat === "kpi"
                            ? reportKpiMetrics.includes(item.id)
                            : reportFormat === "chart"
                              ? reportChartMetrics.includes(item.id)
                              : reportTableMetrics.includes(item.id);
                        return (
                          <div
                            key={reportFormat}
                            className="flex justify-center"
                          >
                            <button
                              type="button"
                              aria-label={`${item.label} as ${reportFormat}`}
                              aria-pressed={selected}
                              onClick={() =>
                                onToggleMetricFormat(item.id, reportFormat)
                              }
                              className={`flex h-7 w-9 items-center justify-center rounded-md border text-xs font-bold transition ${selected ? "border-[#FE2C55] bg-[#FE2C55] text-white" : "border-[var(--border-soft)] bg-[var(--card-bg)] text-transparent hover:border-[#FE2C55]"}`}
                            >
                              ✓
                            </button>
                          </div>
                        );
                      },
                    )}
                  </div>
                ))}
              </div>
            </div>
          </section>
          <section>
            <h3 className="text-sm font-black text-[var(--text-main)]">
              Breakdown Tables
            </h3>
            <p className="mb-3 mt-1 text-[11px] text-[var(--text-muted)]">
              These use the columns currently selected in each table on the
              campaign page.
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-[var(--border-soft)] px-4 py-3 text-sm text-[var(--text-main)] hover:bg-[var(--app-bg)]">
                <input
                  type="checkbox"
                  checked={includeAdGroupsTable}
                  onChange={(event) =>
                    onIncludeAdGroupsTable(event.target.checked)
                  }
                  className="h-4 w-4 accent-[#FE2C55]"
                />
                Ad Groups Table
              </label>
              <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-[var(--border-soft)] px-4 py-3 text-sm text-[var(--text-main)] hover:bg-[var(--app-bg)]">
                <input
                  type="checkbox"
                  checked={includeAdsTable}
                  onChange={(event) => onIncludeAdsTable(event.target.checked)}
                  className="h-4 w-4 accent-[#FE2C55]"
                />
                Ads Table
              </label>
            </div>
          </section>
        </div>
        <div className="flex justify-end gap-2 border-t border-[var(--border-soft)] px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-[var(--border-soft)] px-4 py-2 text-xs font-semibold text-[var(--text-main)]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onPreview}
            disabled={selectedReportItems === 0}
            className="rounded-full bg-[#FE2C55] px-5 py-2 text-xs font-semibold text-white disabled:opacity-50"
          >
            Preview Report
          </button>
        </div>
      </div>
    </div>
  );
}

function BreakdownTable({
  title: heading,
  empty,
  rows,
  format,
  onColumnsChange,
}: {
  title: string;
  empty: string;
  rows: Breakdown[];
  format: (key: Metric, amount: number) => string;
  onColumnsChange?: (columns: Metric[]) => void;
}) {
  const defaults = DEFAULT_BREAKDOWN_COLUMNS;
  const [selectedColumns, setSelectedColumns] = useState<Metric[]>(defaults);
  const [draftColumns, setDraftColumns] = useState<Metric[]>(defaults);
  const [columnModalOpen, setColumnModalOpen] = useState(false);
  const visibleMetrics = METRICS.filter((item) =>
    selectedColumns.includes(item.id),
  );
  const openColumns = () => {
    setDraftColumns(selectedColumns);
    setColumnModalOpen(true);
  };
  const toggleColumn = (column: Metric) =>
    setDraftColumns((current) =>
      current.includes(column)
        ? current.filter((item) => item !== column)
        : [...current, column],
    );

  useEffect(() => {
    if (!columnModalOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setColumnModalOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [columnModalOpen]);

  useEffect(() => {
    onColumnsChange?.(selectedColumns);
  }, [onColumnsChange, selectedColumns]);

  return (
    <>
      <section className="mb-4 rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-black text-[var(--text-main)]">
            {heading}
          </h2>
          <button
            type="button"
            onClick={openColumns}
            className="rounded-lg border border-[var(--border-soft)] bg-[var(--card-bg)] px-3 py-2 text-xs font-semibold text-[var(--text-main)] hover:bg-[var(--app-bg)]"
          >
            Columns{" "}
            <span className="ml-1 rounded-full bg-[var(--app-bg)] px-1.5 py-0.5 text-[10px] text-[var(--text-muted)]">
              {visibleMetrics.length}
            </span>
          </button>
        </div>
        <div className="overflow-x-auto">
          <table
            className="w-full text-xs"
            style={{
              minWidth: `${Math.max(680, 360 + visibleMetrics.length * 145)}px`,
            }}
          >
            <thead>
              <tr className="border-b border-[var(--border-soft)] text-[var(--text-muted)]">
                <th className="px-3 py-2 text-left">Name</th>
                <th className="px-3 py-2 text-left">Status</th>
                {visibleMetrics.map((column) => (
                  <th key={column.id} className="px-3 py-2 text-right">
                    {column.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.length ? (
                rows.map((row) => (
                  <tr
                    key={row.id}
                    className="border-b border-[var(--border-soft)] last:border-0 hover:bg-[var(--app-bg)]"
                  >
                    <td className="px-3 py-3">
                      <p className="font-semibold text-[var(--text-main)]">
                        {row.name}
                      </p>
                      <p className="mt-0.5 text-[10px] text-[var(--text-muted)]">
                        {row.secondary}
                      </p>
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${statusClass(row.status)}`}
                      >
                        {title(row.status)}
                      </span>
                    </td>
                    {visibleMetrics.map((column) => (
                      <td
                        key={column.id}
                        className="whitespace-nowrap px-3 py-3 text-right text-[var(--text-main)]"
                      >
                        {format(column.id, row[column.id])}
                      </td>
                    ))}
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan={visibleMetrics.length + 2}
                    className="py-12 text-center text-[var(--text-muted)]"
                  >
                    {empty}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
      {columnModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Choose ${heading} columns`}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setColumnModalOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
        >
          <div className="w-full max-w-2xl rounded-2xl border border-[var(--border-soft)] bg-[var(--card-bg)] p-5 shadow-xl">
            <div className="mb-4 flex items-start justify-between gap-4">
              <div>
                <h3 className="text-base font-black text-[var(--text-main)]">
                  Choose {heading} Columns
                </h3>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Select the metrics you want displayed in this table.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close column settings"
                onClick={() => setColumnModalOpen(false)}
                className="rounded-lg px-2 py-1 text-lg text-[var(--text-muted)] hover:bg-[var(--app-bg)]"
              >
                ×
              </button>
            </div>
            <div className="grid max-h-[55vh] grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
              {METRICS.map((column) => (
                <label
                  key={column.id}
                  className="flex cursor-pointer items-center gap-3 rounded-lg border border-[var(--border-soft)] px-3 py-2 text-xs font-medium text-[var(--text-main)] hover:bg-[var(--app-bg)]"
                >
                  <input
                    type="checkbox"
                    checked={draftColumns.includes(column.id)}
                    onChange={() => toggleColumn(column.id)}
                    className="h-4 w-4 accent-[#FE2C55]"
                  />
                  <span>{column.label}</span>
                </label>
              ))}
            </div>
            <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setDraftColumns(defaults)}
                className="rounded-lg border border-[var(--border-soft)] px-3 py-2 text-xs font-semibold text-[var(--text-main)]"
              >
                Reset to Default
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setColumnModalOpen(false)}
                  className="rounded-lg border border-[var(--border-soft)] px-3 py-2 text-xs font-semibold text-[var(--text-main)]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={draftColumns.length === 0}
                  onClick={() => {
                    setSelectedColumns(draftColumns);
                    setColumnModalOpen(false);
                  }}
                  className="rounded-lg bg-[#FE2C55] px-4 py-2 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Apply Columns
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default function TikTokCampaignDetailPage() {
  return (
    <Suspense fallback={<AudienceSkeleton />}>
      <CampaignDetailContent />
    </Suspense>
  );
}
