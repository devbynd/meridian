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
type DatePreset = "last7" | "last30" | "thisMonth" | "custom";
type MetricSection =
  | "summary"
  | "chart"
  | "performanceTable"
  | "adGroups"
  | "ads";
type MetricSettings = Record<MetricSection, Metric[]>;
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
const ALL_METRIC_IDS = METRICS.map((metric) => metric.id);
const DEFAULT_METRIC_SETTINGS: MetricSettings = {
  summary: RECOMMENDED_KPIS,
  chart: ALL_METRIC_IDS,
  performanceTable: ALL_METRIC_IDS,
  adGroups: DEFAULT_BREAKDOWN_COLUMNS,
  ads: DEFAULT_BREAKDOWN_COLUMNS,
};
const MAX_CHART_METRICS = 3;
const CHART_COLORS: Record<Metric, string> = {
  spend: "#FE2C55",
  impressions: "#2563EB",
  cpm: "#7C3AED",
  reach: "#16A34A",
  costPer1000Reached: "#DC2626",
  frequency: "#0891B2",
  destinationClicks: "#F97316",
  destinationCpc: "#4F46E5",
  destinationCtr: "#CA8A04",
  videoViews2s: "#DB2777",
  videoViews6s: "#0D9488",
  videoViews25: "#9333EA",
  videoViews50: "#0284C7",
  videoViews75: "#65A30D",
  videoViews100: "#EA580C",
  averagePlayTimePerUser: "#C026D3",
  averagePlayTimePerVideoView: "#0F766E",
  clicksAll: "#D97706",
  conversions: "#059669",
};
const CURRENCY_METRICS: Metric[] = [
  "spend",
  "cpm",
  "costPer1000Reached",
  "destinationCpc",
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
function displayDate(value: string) {
  return new Date(`${value}T00:00:00`).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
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
  return value === "ENABLE" || value === "ENABLED"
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
  const [currency, setCurrency] = useState<string | null>(null);
  const [start, setStart] = useState(search.get("start") || defaults.start);
  const [end, setEnd] = useState(search.get("end") || defaults.end);
  const [appliedStart, setAppliedStart] = useState(start);
  const [appliedEnd, setAppliedEnd] = useState(end);
  const [datePreset, setDatePreset] = useState<DatePreset>("custom");
  const [viewMode, setViewMode] = useState<"chart" | "table">("chart");
  const [trendMetrics, setTrendMetrics] = useState<Metric[]>(["impressions"]);
  const [chartSelectionMessage, setChartSelectionMessage] = useState("");
  const [metricSettings, setMetricSettings] = useState<MetricSettings>(
    DEFAULT_METRIC_SETTINGS,
  );
  const [draftMetricSettings, setDraftMetricSettings] =
    useState<MetricSettings>(DEFAULT_METRIC_SETTINGS);
  const [showMetricSettings, setShowMetricSettings] = useState(false);
  const [metricSettingsMessage, setMetricSettingsMessage] = useState("");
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
      setCurrency(data.currency || null);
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
      currency ? new Intl.NumberFormat("en-US", {
        style: "currency",
        currency,
        maximumFractionDigits: 2,
      }).format(amount || 0) : `${Number(amount || 0).toLocaleString("en-US", { maximumFractionDigits: 2 })} (currency unavailable)`,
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
  const availableTrendMetrics = useMemo(
    () => METRICS.filter((item) => metricSettings.chart.includes(item.id)),
    [metricSettings.chart],
  );
  const openMetricSettings = () => {
    setDraftMetricSettings({
      summary: [...metricSettings.summary],
      chart: [...metricSettings.chart],
      performanceTable: [...metricSettings.performanceTable],
      adGroups: [...metricSettings.adGroups],
      ads: [...metricSettings.ads],
    });
    setMetricSettingsMessage("");
    setShowMetricSettings(true);
  };
  const toggleDashboardMetric = (
    section: MetricSection,
    selectedMetric: Metric,
  ) => {
    setMetricSettingsMessage("");
    setDraftMetricSettings((current) => {
      const selected = current[section];
      if (selected.includes(selectedMetric)) {
        return {
          ...current,
          [section]: selected.filter((item) => item !== selectedMetric),
        };
      }
      return { ...current, [section]: [...selected, selectedMetric] };
    });
  };
  const setAllSectionMetrics = (section: MetricSection, metrics: Metric[]) => {
    setDraftMetricSettings((current) => ({ ...current, [section]: metrics }));
    setMetricSettingsMessage("");
  };
  const resetDashboardMetricSettings = () => {
    setDraftMetricSettings({
      summary: [...DEFAULT_METRIC_SETTINGS.summary],
      chart: [...DEFAULT_METRIC_SETTINGS.chart],
      performanceTable: [...DEFAULT_METRIC_SETTINGS.performanceTable],
      adGroups: [...DEFAULT_METRIC_SETTINGS.adGroups],
      ads: [...DEFAULT_METRIC_SETTINGS.ads],
    });
    setMetricSettingsMessage("");
  };
  const saveDashboardMetricSettings = () => {
    setMetricSettings({
      summary: [...draftMetricSettings.summary],
      chart: [...draftMetricSettings.chart],
      performanceTable: [...draftMetricSettings.performanceTable],
      adGroups: [...draftMetricSettings.adGroups],
      ads: [...draftMetricSettings.ads],
    });
    setShowMetricSettings(false);
  };
  const selectedReportItems =
    reportKpiMetrics.length +
    reportChartMetrics.length +
    reportTableMetrics.length +
    Number(includeAdGroupsTable) +
    Number(includeAdsTable);
  const applyRecommendedReportSelection = () => {
    setReportKpiMetrics(RECOMMENDED_KPIS);
    setReportChartMetrics(trendMetrics);
    setReportTableMetrics([]);
    setIncludeAdGroupsTable(true);
    setIncludeAdsTable(true);
  };
  const toggleTrendMetric = (selectedMetric: Metric) => {
    setChartSelectionMessage("");
    setTrendMetrics((current) => {
      if (current.includes(selectedMetric)) {
        if (current.length === 1) {
          setChartSelectionMessage("Keep at least one metric selected.");
          return current;
        }

        return current.filter((item) => item !== selectedMetric);
      }

      if (current.length >= MAX_CHART_METRICS) {
        setChartSelectionMessage("You can compare up to 3 metrics at a time.");
        return current;
      }

      return [...current, selectedMetric];
    });
  };
  useEffect(() => {
    setTrendMetrics((current) => {
      const availableIds = availableTrendMetrics.map((item) => item.id);
      const supported = current.filter((metric) =>
        availableIds.includes(metric),
      );
      return supported.length > 0
        ? supported.slice(0, MAX_CHART_METRICS)
        : availableIds.length > 0
          ? [availableIds[0]]
          : [];
    });
  }, [availableTrendMetrics]);
  const applyPreset = (preset: Exclude<DatePreset, "custom">) => {
    const nextEnd = new Date();
    nextEnd.setDate(nextEnd.getDate() - 1);
    let nextStart: Date;

    if (preset === "last7") {
      nextStart = new Date(nextEnd);
      nextStart.setDate(nextStart.getDate() - 6);
    } else if (preset === "last30") {
      nextStart = new Date(nextEnd);
      nextStart.setDate(nextStart.getDate() - 29);
    } else {
      nextStart = new Date(nextEnd.getFullYear(), nextEnd.getMonth(), 1);
    }

    const nextStartValue = dateString(nextStart);
    const nextEndValue = dateString(nextEnd);
    setStart(nextStartValue);
    setEnd(nextEndValue);
    setAppliedStart(nextStartValue);
    setAppliedEnd(nextEndValue);
    setDatePreset(preset);
  };
  const applyCustomRange = () => {
    if (start > end) {
      setError("The start date must be before the end date.");
      return;
    }
    setError("");
    setAppliedStart(start);
    setAppliedEnd(end);
    setDatePreset("custom");
  };
  const presetButtonClass = (preset: DatePreset) =>
    `rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
      datePreset === preset
        ? "border-[var(--primary)] bg-[var(--primary)] text-white"
        : "border-[var(--border-soft)] text-[var(--text-muted)] hover:bg-[var(--app-bg)] hover:text-[var(--text-main)]"
    }`;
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
      adGroupColumns: metricSettings.adGroups.join(","),
      adColumns: metricSettings.ads.join(","),
    });
    const reportUrl = `/dashboard/ads/tiktok/campaigns/${encodeURIComponent(
      route.campaignId,
    )}/report?${params.toString()}`;
    window.open(reportUrl, "_blank", "noopener,noreferrer");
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
        className={`ml-0 min-w-0 w-full transition-all duration-300 ${collapsed ? "min-[1201px]:ml-20 min-[1201px]:w-[calc(100%-5rem)]" : "min-[1201px]:ml-56 min-[1201px]:w-[calc(100%-14rem)]"}`}
      >
        <div className="p-4 sm:p-6">
          <Link
            href={back}
            className="mb-3 inline-flex text-xs font-semibold text-[var(--primary)] hover:underline"
          >
            ← Back to all campaigns
          </Link>
          <header className="mb-6">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="truncate text-xl font-black text-[var(--text-main)]">
                    {campaign?.campaignName || "Campaign Details"}
                  </h1>
                  {campaign?.status && (
                    <span
                      className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold ${statusClass(campaign.status)}`}
                    >
                      {title(campaign.status)}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  {title(campaign?.objective) || "Campaign performance"} · ID{" "}
                  {route.campaignId}
                </p>
              </div>
              <div className="flex shrink-0 flex-col items-start gap-2 lg:items-end">
                <p className="text-xs text-[var(--text-muted)]">
                  {displayDate(appliedStart)} to {displayDate(appliedEnd)}
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={openMetricSettings}
                    disabled={loading || !campaign}
                    className="rounded-full border border-[var(--border-soft)] bg-[var(--card-bg)] px-4 py-1.5 text-xs font-semibold text-[var(--text-main)] transition hover:border-[var(--primary)] hover:text-[var(--primary)] disabled:opacity-50"
                  >
                    Customize Metrics
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowExportModal(true)}
                    disabled={loading || !campaign}
                    className="rounded-full border border-[var(--border-soft)] bg-[var(--card-bg)] px-4 py-1.5 text-xs font-semibold text-[var(--text-main)] transition hover:border-[var(--primary)] hover:text-[var(--primary)] disabled:opacity-50"
                  >
                    Export Report
                  </button>
                </div>
              </div>
            </div>
          </header>
          <section className="mb-4 rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] px-5 py-4 shadow-sm">
            <div className="flex flex-col gap-4 xl:flex-row xl:items-center">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <p className="text-xs font-semibold text-[var(--text-main)]">
                  Date Range:
                </p>
                <div className="flex items-center gap-2">
                  <input
                    type="date"
                    value={start}
                    max={end}
                    onChange={(event) => {
                      setStart(event.target.value);
                      setDatePreset("custom");
                    }}
                    className="rounded-lg border border-[var(--border-soft)] bg-[var(--app-bg)] px-3 py-1.5 text-xs text-[var(--text-main)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                  />
                  <span className="text-xs text-[var(--text-muted)]">to</span>
                  <input
                    type="date"
                    value={end}
                    min={start}
                    onChange={(event) => {
                      setEnd(event.target.value);
                      setDatePreset("custom");
                    }}
                    className="rounded-lg border border-[var(--border-soft)] bg-[var(--app-bg)] px-3 py-1.5 text-xs text-[var(--text-main)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                  />
                </div>
              </div>
              <div className="flex flex-wrap gap-2 xl:ml-auto">
                <button
                  type="button"
                  onClick={() => applyPreset("last7")}
                  className={presetButtonClass("last7")}
                >
                  Last 7 days
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset("last30")}
                  className={presetButtonClass("last30")}
                >
                  Last 30 days
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset("thisMonth")}
                  className={presetButtonClass("thisMonth")}
                >
                  This month
                </button>
                <button
                  type="button"
                  onClick={applyCustomRange}
                  className="rounded-full bg-[var(--primary)] px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-[var(--primary-hover)]"
                >
                  Apply
                </button>
              </div>
            </div>
          </section>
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
                <section className="mb-4 grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  {METRICS.filter((item) =>
                    metricSettings.summary.includes(item.id),
                  ).map((item) => (
                    <article
                      key={item.id}
                      className="min-w-0 overflow-hidden rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] p-3.5 shadow-sm sm:p-4"
                    >
                      <p className="break-words text-[11px] font-semibold leading-4 text-[var(--text-muted)] sm:text-xs">
                        {item.label}
                      </p>
                      <p className="mt-1.5 break-words text-xl font-black leading-tight text-[var(--text-main)] sm:text-2xl">
                        {format(item.id, summary[item.id])}
                      </p>
                    </article>
                  ))}
                </section>
                <section className="mb-4 rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] p-5 shadow-sm">
                  <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <h2 className="text-sm font-black text-[var(--text-main)]">
                        Performance Over Time
                      </h2>
                      <p className="mt-1 text-xs text-[var(--text-muted)]">
                        CPM {format("cpm", summary.cpm)} · Frequency{" "}
                        {format("frequency", summary.frequency)} · CTR{" "}
                        {format("destinationCtr", summary.destinationCtr)}
                      </p>
                    </div>
                    <div className="inline-flex w-fit rounded-lg border border-[var(--border-soft)] bg-[var(--app-bg)] p-1">
                      {(["chart", "table"] as const).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setViewMode(mode)}
                          className={`rounded-md px-3 py-1.5 text-xs font-semibold capitalize transition ${viewMode === mode ? "bg-[var(--card-bg)] text-[var(--text-main)] shadow-sm" : "text-[var(--text-muted)]"}`}
                        >
                          {mode}
                        </button>
                      ))}
                    </div>
                  </div>
                  {viewMode === "chart" ? (
                    <>
                      <div className="mb-2 flex flex-wrap gap-2">
                        {availableTrendMetrics.map((item) => {
                          const selected = trendMetrics.includes(item.id);

                          return (
                            <button
                              key={item.id}
                              type="button"
                              aria-pressed={selected}
                              onClick={() => toggleTrendMetric(item.id)}
                              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${selected ? "border-transparent bg-[var(--text-main)] text-[var(--card-bg)]" : "border-[var(--border-soft)] text-[var(--text-muted)] hover:text-[var(--text-main)]"}`}
                            >
                              <span
                                className="h-2 w-2 rounded-full"
                                style={{
                                  backgroundColor: CHART_COLORS[item.id],
                                }}
                              />
                              {item.label}
                            </button>
                          );
                        })}
                      </div>
                      <div className="mb-4 flex min-h-5 items-center justify-between gap-3">
                        <p className="text-[10px] text-[var(--text-muted)]">
                          Select up to 3 metrics to compare.
                        </p>
                        {chartSelectionMessage && (
                          <p
                            role="status"
                            className="text-[10px] font-semibold text-amber-600"
                          >
                            {chartSelectionMessage}
                          </p>
                        )}
                      </div>
                      {daily.length > 0 ? (
                        <div className="h-80 w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <LineChart
                              data={daily}
                              margin={{
                                top: 8,
                                right: 16,
                                left: 0,
                                bottom: 0,
                              }}
                            >
                              <CartesianGrid
                                strokeDasharray="3 3"
                                stroke="var(--border-soft)"
                              />
                              <XAxis
                                dataKey="date"
                                tickFormatter={chartDate}
                                tick={{
                                  fontSize: 11,
                                  fill: "var(--text-muted)",
                                }}
                                axisLine={false}
                                tickLine={false}
                              />
                              <YAxis
                                yAxisId="currency"
                                orientation="left"
                                hide={
                                  !trendMetrics.some((selectedMetric) =>
                                    CURRENCY_METRICS.includes(selectedMetric),
                                  )
                                }
                                tickFormatter={(value: number) => money(value)}
                                tick={{
                                  fontSize: 11,
                                  fill: "var(--text-muted)",
                                }}
                                axisLine={false}
                                tickLine={false}
                                width={72}
                              />
                              <YAxis
                                yAxisId="standard"
                                orientation="right"
                                hide={
                                  !trendMetrics.some(
                                    (selectedMetric) =>
                                      !CURRENCY_METRICS.includes(
                                        selectedMetric,
                                      ),
                                  )
                                }
                                tick={{
                                  fontSize: 11,
                                  fill: "var(--text-muted)",
                                }}
                                axisLine={false}
                                tickLine={false}
                                width={48}
                              />
                              <Tooltip
                                labelFormatter={(value) =>
                                  displayDate(String(value))
                                }
                                formatter={(value, name) => {
                                  const selectedMetric = name as Metric;
                                  return [
                                    format(selectedMetric, Number(value)),
                                    METRICS.find(
                                      (item) => item.id === selectedMetric,
                                    )?.label || name,
                                  ];
                                }}
                                contentStyle={{
                                  borderRadius: "10px",
                                  borderColor: "var(--border-soft)",
                                  fontSize: "12px",
                                }}
                              />
                              {trendMetrics.map((selectedMetric) => (
                                <Line
                                  key={selectedMetric}
                                  type="monotone"
                                  dataKey={selectedMetric}
                                  yAxisId={
                                    CURRENCY_METRICS.includes(selectedMetric)
                                      ? "currency"
                                      : "standard"
                                  }
                                  stroke={CHART_COLORS[selectedMetric]}
                                  strokeWidth={3}
                                  dot={false}
                                  activeDot={{ r: 5 }}
                                />
                              ))}
                            </LineChart>
                          </ResponsiveContainer>
                        </div>
                      ) : (
                        <div className="py-16 text-center text-xs text-[var(--text-muted)]">
                          No daily performance data for this date range.
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="max-w-full overflow-x-auto">
                      <table className="w-full min-w-[2200px] text-sm">
                        <thead>
                          <tr className="border-b border-[var(--border-soft)] text-xs text-[var(--text-muted)]">
                            <th className="py-2 text-left font-semibold">
                              Date
                            </th>
                            {METRICS.filter((item) =>
                              metricSettings.performanceTable.includes(item.id),
                            ).map((item) => (
                              <th
                                key={item.id}
                                className="whitespace-nowrap px-3 py-2 text-right font-semibold"
                              >
                                {item.label}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {daily.length > 0 ? (
                            daily.map((row) => (
                              <tr
                                key={row.date}
                                className="border-b border-[var(--border-soft)] last:border-0"
                              >
                                <td className="py-3 text-[var(--text-main)]">
                                  {displayDate(row.date)}
                                </td>
                                {METRICS.filter((item) =>
                                  metricSettings.performanceTable.includes(
                                    item.id,
                                  ),
                                ).map((item) => (
                                  <td
                                    key={item.id}
                                    className="whitespace-nowrap px-3 py-3 text-right text-[var(--text-main)]"
                                  >
                                    {format(item.id, row[item.id])}
                                  </td>
                                ))}
                              </tr>
                            ))
                          ) : (
                            <tr>
                              <td
                                colSpan={
                                  metricSettings.performanceTable.length + 1
                                }
                                className="py-12 text-center text-xs text-[var(--text-muted)]"
                              >
                                No daily performance data for this date range.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
                <BreakdownTable
                  title="Ad Group Breakdown"
                  empty="No ad-group data has been synced for this campaign yet."
                  rows={adGroups}
                  format={format}
                  selectedColumns={metricSettings.adGroups}
                />
                <BreakdownTable
                  title="Individual Ads and Assets"
                  empty="No individual ad data has been synced for this campaign yet."
                  rows={ads}
                  format={format}
                  selectedColumns={metricSettings.ads}
                />
              </>
            )
          )}
        </div>
      </main>
      {showMetricSettings && (
        <div
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget)
              setShowMetricSettings(false);
          }}
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/40 p-4"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="tiktok-metric-settings-title"
            className="max-h-[92vh] w-full max-w-5xl overflow-hidden rounded-2xl border border-[var(--border-soft)] bg-[var(--card-bg)] shadow-2xl"
          >
            <div className="flex items-start justify-between border-b border-[var(--border-soft)] px-5 py-4 sm:px-6 sm:py-5">
              <div>
                <h2
                  id="tiktok-metric-settings-title"
                  className="text-lg font-black text-[var(--text-main)]"
                >
                  Customize Metrics
                </h2>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Choose which metrics appear in each campaign section, then
                  save all changes at once.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close metric settings"
                onClick={() => setShowMetricSettings(false)}
                className="rounded-lg px-2 py-1 text-xl text-[var(--text-muted)] hover:bg-[var(--app-bg)]"
              >
                ×
              </button>
            </div>
            <div className="max-h-[calc(92vh-150px)] space-y-4 overflow-y-auto px-5 py-4 sm:px-6 sm:py-5">
              {(
                [
                  {
                    key: "summary",
                    title: "Summary Cards",
                    description:
                      "Choose the KPI cards shown above performance.",
                  },
                  {
                    key: "chart",
                    title: "Performance Chart",
                    description:
                      "Add as many available metrics as needed. Users can still select up to 3 at a time in the comparison chart.",
                  },
                  {
                    key: "performanceTable",
                    title: "Performance Table",
                    description:
                      "Choose the daily metric columns shown in Table view.",
                  },
                  {
                    key: "adGroups",
                    title: "Ad Group Breakdown",
                    description: "Name and Status will always be shown.",
                  },
                  {
                    key: "ads",
                    title: "Individual Ads and Assets",
                    description: "Name and Status will always be shown.",
                  },
                ] as Array<{
                  key: MetricSection;
                  title: string;
                  description: string;
                }>
              ).map((section) => (
                <section
                  key={section.key}
                  className="rounded-xl border border-[var(--border-soft)] p-4"
                >
                  <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-black text-[var(--text-main)]">
                        {section.title}
                      </h3>
                      <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                        {section.description}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          setAllSectionMetrics(
                            section.key,
                            METRICS.map((metric) => metric.id),
                          )
                        }
                        className="text-[11px] font-semibold text-[var(--primary)]"
                      >
                        Select All
                      </button>
                      <button
                        type="button"
                        onClick={() => setAllSectionMetrics(section.key, [])}
                        className="text-[11px] font-semibold text-[var(--text-muted)]"
                      >
                        Clear All
                      </button>
                      <span className="rounded-full bg-[var(--app-bg)] px-2.5 py-1 text-[10px] font-semibold text-[var(--text-muted)]">
                        {draftMetricSettings[section.key].length} selected
                      </span>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {METRICS.map((metric) => {
                      const selected = draftMetricSettings[
                        section.key
                      ].includes(metric.id);
                      return (
                        <label
                          key={metric.id}
                          className={`flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 text-xs font-semibold transition ${selected ? "border-[var(--primary)] bg-[var(--app-bg)] text-[var(--text-main)]" : "border-[var(--border-soft)] text-[var(--text-main)] hover:bg-[var(--app-bg)]"}`}
                        >
                          <input
                            type="checkbox"
                            checked={selected}
                            onChange={() =>
                              toggleDashboardMetric(section.key, metric.id)
                            }
                            className="h-4 w-4 shrink-0 accent-[var(--primary)]"
                          />
                          <span>{metric.label}</span>
                        </label>
                      );
                    })}
                  </div>
                </section>
              ))}
              <div className="min-h-5" aria-live="polite">
                {metricSettingsMessage && (
                  <p className="text-xs font-semibold text-amber-600">
                    {metricSettingsMessage}
                  </p>
                )}
              </div>
            </div>
            <div className="flex flex-col-reverse gap-2 border-t border-[var(--border-soft)] px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <button
                type="button"
                onClick={resetDashboardMetricSettings}
                className="rounded-full px-4 py-2 text-xs font-semibold text-[var(--text-muted)] hover:bg-[var(--app-bg)]"
              >
                Reset to default
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowMetricSettings(false)}
                  className="flex-1 rounded-full border border-[var(--border-soft)] px-4 py-2 text-xs font-semibold text-[var(--text-main)] sm:flex-none"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={saveDashboardMetricSettings}
                  className="flex-1 rounded-full bg-[var(--primary)] px-5 py-2 text-xs font-semibold text-white hover:bg-[var(--primary-hover)] sm:flex-none"
                >
                  Save Changes
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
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
                className="text-xs font-semibold text-[var(--primary)]"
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
                              className={`flex h-7 w-9 items-center justify-center rounded-md border text-xs font-bold transition ${selected ? "border-[var(--primary)] bg-[var(--primary)] text-white" : "border-[var(--border-soft)] bg-[var(--card-bg)] text-transparent hover:border-[var(--primary)]"}`}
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
                  className="h-4 w-4 accent-[var(--primary)]"
                />
                Ad Groups Table
              </label>
              <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-[var(--border-soft)] px-4 py-3 text-sm text-[var(--text-main)] hover:bg-[var(--app-bg)]">
                <input
                  type="checkbox"
                  checked={includeAdsTable}
                  onChange={(event) => onIncludeAdsTable(event.target.checked)}
                  className="h-4 w-4 accent-[var(--primary)]"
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
            className="rounded-full bg-[var(--primary)] px-5 py-2 text-xs font-semibold text-white transition hover:bg-[var(--primary-hover)] disabled:opacity-50"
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
  selectedColumns,
}: {
  title: string;
  empty: string;
  rows: Breakdown[];
  format: (key: Metric, amount: number) => string;
  selectedColumns: Metric[];
}) {
  const visibleMetrics = METRICS.filter((item) =>
    selectedColumns.includes(item.id),
  );

  return (
    <section className="mb-4 rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] p-5 shadow-sm">
      <div className="mb-4">
        <h2 className="text-sm font-black text-[var(--text-main)]">
          {heading}
        </h2>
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
  );
}

export default function TikTokCampaignDetailPage() {
  return (
    <Suspense fallback={<AudienceSkeleton />}>
      <CampaignDetailContent />
    </Suspense>
  );
}
