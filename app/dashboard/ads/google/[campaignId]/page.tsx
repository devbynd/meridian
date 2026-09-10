"use client";

export const dynamic = "force-dynamic";

import Sidebar from "@/components/sidebar";
import AudienceSkeleton from "@/components/skeletons/AudienceSkeleton";
import { useSession } from "next-auth/react";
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

type Values = {
  spend: number;
  impressions: number;
  clicks: number;
  conversions: number;
  conversionValue: number;
  ctr: number;
  cpc: number;
  costPerConversion: number;
};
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
type Column = keyof Values;
type MetricReportFormat = "kpi" | "chart" | "table";
type DatePreset = "last7" | "last30" | "thisMonth" | "custom";
type MetricSection = "summary" | "chart" | "performanceTable" | "adGroups";
type MetricSettings = Record<MetricSection, Column[]>;

const EMPTY: Values = {
  spend: 0,
  impressions: 0,
  clicks: 0,
  conversions: 0,
  conversionValue: 0,
  ctr: 0,
  cpc: 0,
  costPerConversion: 0,
};
const COLUMNS: { id: Column; label: string }[] = [
  { id: "spend", label: "Spend" },
  { id: "impressions", label: "Impressions" },
  { id: "clicks", label: "Clicks" },
  { id: "conversions", label: "Conversions" },
  { id: "conversionValue", label: "Conversion Value" },
  { id: "ctr", label: "CTR" },
  { id: "cpc", label: "CPC" },
  { id: "costPerConversion", label: "Cost / Conversion" },
];
const DEFAULT_COLUMNS: Column[] = [
  "spend",
  "impressions",
  "clicks",
  "conversions",
];
const DEFAULT_METRIC_SETTINGS: MetricSettings = {
  summary: DEFAULT_COLUMNS,
  chart: [...COLUMNS.map((column) => column.id)],
  performanceTable: [...COLUMNS.map((column) => column.id)],
  adGroups: DEFAULT_COLUMNS,
};
const RECOMMENDED_KPIS: Column[] = [
  "spend",
  "impressions",
  "clicks",
  "conversions",
];
const MAX_CHART_METRICS = 3;
const CHART_COLORS: Record<Column, string> = {
  spend: "#7C3AED",
  impressions: "#2563EB",
  clicks: "#F97316",
  conversions: "#16A34A",
  conversionValue: "#DB2777",
  ctr: "#0891B2",
  cpc: "#CA8A04",
  costPerConversion: "#DC2626",
};
const CURRENCY_METRICS: Column[] = [
  "spend",
  "conversionValue",
  "cpc",
  "costPerConversion",
];

function dateLocal(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
function initialDates() {
  const end = new Date();
  const start = new Date(end.getFullYear(), end.getMonth(), 1);
  return { start: dateLocal(start), end: dateLocal(end) };
}
function displayDate(date: string) {
  return new Date(`${date}T00:00:00`).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}
function chartDate(date: string) {
  return new Date(`${date}T00:00:00`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}
function label(value?: string | null) {
  return value
    ? value
        .toLowerCase()
        .split("_")
        .map((word) => word[0].toUpperCase() + word.slice(1))
        .join(" ")
    : "—";
}
function statusStyle(value?: string | null) {
  if (value === "ENABLED")
    return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (value === "PAUSED") return "border-amber-200 bg-amber-50 text-amber-700";
  return "border-slate-200 bg-slate-100 text-slate-600";
}

function PageContent() {
  const { status } = useSession();
  const router = useRouter();
  const route = useParams<{ campaignId: string }>();
  const query = useSearchParams();
  const clientId = query.get("clientId") || "";
  const defaults = useMemo(initialDates, []);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [summary, setSummary] = useState<Values>(EMPTY);
  const [daily, setDaily] = useState<Daily[]>([]);
  const [adGroups, setAdGroups] = useState<AdGroup[]>([]);
  const [currency, setCurrency] = useState("USD");
  const [start, setStart] = useState(query.get("start") || defaults.start);
  const [end, setEnd] = useState(query.get("end") || defaults.end);
  const [appliedStart, setAppliedStart] = useState(start);
  const [appliedEnd, setAppliedEnd] = useState(end);
  const [datePreset, setDatePreset] = useState<DatePreset>("custom");
  const [view, setView] = useState<"chart" | "table">("chart");
  const [metricSettings, setMetricSettings] = useState<MetricSettings>(
    DEFAULT_METRIC_SETTINGS,
  );
  const [chartMetrics, setChartMetrics] = useState<Column[]>(["spend"]);
  const [chartSelectionMessage, setChartSelectionMessage] = useState("");
  const [draftMetricSettings, setDraftMetricSettings] =
    useState<MetricSettings>(DEFAULT_METRIC_SETTINGS);
  const [showMetricSettings, setShowMetricSettings] = useState(false);
  const [metricSettingsMessage, setMetricSettingsMessage] = useState("");
  const [showExportModal, setShowExportModal] = useState(false);
  const [reportKpiMetrics, setReportKpiMetrics] =
    useState<Column[]>(RECOMMENDED_KPIS);
  const [reportChartMetrics, setReportChartMetrics] = useState<Column[]>([
    "spend",
  ]);
  const [reportTableMetrics, setReportTableMetrics] = useState<Column[]>([]);
  const [includeAdGroupsTable, setIncludeAdGroupsTable] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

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
        `/api/google-ads/campaigns/${encodeURIComponent(route.campaignId)}?${params}`,
        { cache: "no-store" },
      );
      const data = await response.json();
      if (!response.ok || data.error)
        throw new Error(data.error || "Unable to load campaign.");
      setCampaign(data.campaign);
      setSummary(data.summary || EMPTY);
      setDaily(data.metrics || []);
      setAdGroups(data.adGroupBreakdown || []);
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

  useEffect(() => void load(), [load]);

  const money = (value: number) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(value || 0);
  const value = (column: Column, amount: number) => {
    if (
      ["spend", "conversionValue", "cpc", "costPerConversion"].includes(column)
    )
      return money(amount);
    if (column === "ctr") return `${Number(amount || 0).toFixed(2)}%`;
    return Number(amount || 0).toLocaleString("en-US", {
      maximumFractionDigits: 2,
    });
  };
  const availableChartMetrics = metricSettings.chart;
  const adGroupColumns = metricSettings.adGroups;

  const toggleChartMetric = (column: Column) => {
    setChartSelectionMessage("");
    setChartMetrics((current) => {
      if (current.includes(column)) {
        if (current.length === 1) {
          setChartSelectionMessage("Keep at least one metric selected.");
          return current;
        }
        return current.filter((item) => item !== column);
      }
      if (current.length >= MAX_CHART_METRICS) {
        setChartSelectionMessage("You can compare up to 3 metrics at a time.");
        return current;
      }
      return [...current, column];
    });
  };

  const openMetricSettings = () => {
    setDraftMetricSettings({
      summary: [...metricSettings.summary],
      chart: [...metricSettings.chart],
      performanceTable: [...metricSettings.performanceTable],
      adGroups: [...metricSettings.adGroups],
    });
    setMetricSettingsMessage("");
    setShowMetricSettings(true);
  };

  const toggleDashboardMetric = (section: MetricSection, column: Column) => {
    setMetricSettingsMessage("");
    setDraftMetricSettings((current) => {
      const selected = current[section];
      if (selected.includes(column)) {
        return {
          ...current,
          [section]: selected.filter((item) => item !== column),
        };
      }
      return { ...current, [section]: [...selected, column] };
    });
  };
  const setAllSectionMetrics = (section: MetricSection, columns: Column[]) => {
    setDraftMetricSettings((current) => ({ ...current, [section]: columns }));
    setMetricSettingsMessage("");
  };

  const resetDashboardMetrics = () => {
    setDraftMetricSettings({
      summary: [...DEFAULT_METRIC_SETTINGS.summary],
      chart: [...DEFAULT_METRIC_SETTINGS.chart],
      performanceTable: [...DEFAULT_METRIC_SETTINGS.performanceTable],
      adGroups: [...DEFAULT_METRIC_SETTINGS.adGroups],
    });
    setMetricSettingsMessage("");
  };

  const saveDashboardMetrics = () => {
    setMetricSettings({
      summary: [...draftMetricSettings.summary],
      chart: [...draftMetricSettings.chart],
      performanceTable: [...draftMetricSettings.performanceTable],
      adGroups: [...draftMetricSettings.adGroups],
    });
    setShowMetricSettings(false);
  };

  useEffect(() => {
    setChartMetrics((current) => {
      const supported = current.filter((column) =>
        availableChartMetrics.includes(column),
      );
      return supported.length > 0
        ? supported.slice(0, MAX_CHART_METRICS)
        : availableChartMetrics.length > 0
          ? [availableChartMetrics[0]]
          : [];
    });
  }, [availableChartMetrics]);
  const toggleMetricFormat = (
    column: Column,
    reportFormat: MetricReportFormat,
  ) => {
    const toggle = (current: Column[]) =>
      current.includes(column)
        ? current.filter((item) => item !== column)
        : [...current, column];
    if (reportFormat === "kpi") setReportKpiMetrics(toggle);
    if (reportFormat === "chart") setReportChartMetrics(toggle);
    if (reportFormat === "table") setReportTableMetrics(toggle);
  };
  const selectedReportItems =
    reportKpiMetrics.length +
    reportChartMetrics.length +
    reportTableMetrics.length +
    Number(includeAdGroupsTable);
  const applyRecommendedReportSelection = () => {
    setReportKpiMetrics(RECOMMENDED_KPIS);
    setReportChartMetrics(chartMetrics);
    setReportTableMetrics([]);
    setIncludeAdGroupsTable(true);
  };
  const clearReportSelection = () => {
    setReportKpiMetrics([]);
    setReportChartMetrics([]);
    setReportTableMetrics([]);
    setIncludeAdGroupsTable(false);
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
      sections: includeAdGroupsTable ? "adGroupsTable" : "",
      adGroupColumns: adGroupColumns.join(","),
    });
    window.open(
      `/dashboard/ads/google/${encodeURIComponent(route.campaignId)}/report?${params}`,
      "_blank",
      "noopener,noreferrer",
    );
    setShowExportModal(false);
  };
  const applyPreset = (preset: Exclude<DatePreset, "custom">) => {
    const nextEnd = new Date();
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

    const nextStartValue = dateLocal(nextStart);
    const nextEndValue = dateLocal(nextEnd);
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

  const presetClass = (preset: DatePreset) =>
    `rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
      datePreset === preset
        ? "border-[var(--primary)] bg-[var(--primary)] text-white"
        : "border-[var(--border-soft)] text-[var(--text-muted)] hover:bg-[var(--app-bg)] hover:text-[var(--text-main)]"
    }`;

  const Breakdown = ({
    title,
    rows,
    nameKey,
    idKey,
    selected,
    extra,
    onRowClick,
  }: any) => (
    <section className="min-w-0 rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] p-5 shadow-sm">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-black text-[var(--text-main)]">
            {title}
          </h2>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            {rows.length} {title.toLowerCase().replace(" breakdown", "")}
            {rows.length === 1 ? "" : "s"} in this campaign
          </p>
        </div>
      </div>
      <div className="space-y-3 sm:hidden">
        {rows.length ? (
          rows.map((row: any) => (
            <button
              key={row[idKey]}
              type="button"
              onClick={() => onRowClick?.(row)}
              className="w-full rounded-lg border border-[var(--border-soft)] p-4 text-left transition hover:bg-[var(--app-bg)]"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="flex items-center gap-2 break-words text-sm font-semibold text-[var(--text-main)]">
                    {row[nameKey]}
                    {onRowClick && (
                      <span aria-hidden="true" className="text-[var(--primary)]">
                        -&gt;
                      </span>
                    )}
                  </p>
                  <p className="mt-1 break-all text-[10px] text-[var(--text-muted)]">
                    ID {row[idKey]}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold ${statusStyle(row.status)}`}
                >
                  {label(row.status)}
                </span>
              </div>

              {extra && (
                <div className="mt-3">
                  <p className="text-[10px] uppercase tracking-wide text-[var(--text-muted)]">
                    {extra.label}
                  </p>
                  <p className="mt-1 text-xs text-[var(--text-main)]">
                    {row[extra.key]}
                  </p>
                </div>
              )}

              <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-xs">
                {selected.map((column: Column) => (
                  <div key={column}>
                    <p className="text-[10px] uppercase tracking-wide text-[var(--text-muted)]">
                      {COLUMNS.find((item) => item.id === column)?.label}
                    </p>
                    <p className="mt-1 text-[var(--text-main)]">
                      {value(column, row[column])}
                    </p>
                  </div>
                ))}
              </div>
            </button>
          ))
        ) : (
          <p className="py-10 text-center text-xs text-[var(--text-muted)]">
            No data found for this date range.
          </p>
        )}
      </div>

      <div className="hidden overflow-x-auto sm:block">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead>
            <tr className="border-b border-[var(--border-soft)] text-xs text-[var(--text-muted)]">
              <th className="py-2 pr-4 font-semibold">Name</th>
              <th className="px-3 py-2 font-semibold">Status</th>
              {extra && (
                <th className="px-3 py-2 font-semibold">{extra.label}</th>
              )}
              {selected.map((column: Column) => (
                <th
                  key={column}
                  className="whitespace-nowrap px-3 py-2 text-right font-semibold"
                >
                  {COLUMNS.find((item) => item.id === column)?.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row: any) => (
              <tr
                key={row[idKey]}
                onClick={() => onRowClick?.(row)}
                onKeyDown={(event) => {
                  if (
                    onRowClick &&
                    (event.key === "Enter" || event.key === " ")
                  ) {
                    event.preventDefault();
                    onRowClick(row);
                  }
                }}
                tabIndex={onRowClick ? 0 : undefined}
                role={onRowClick ? "link" : undefined}
                className={`border-b border-[var(--border-soft)] last:border-0 ${onRowClick ? "cursor-pointer transition hover:bg-[var(--app-bg)] focus:bg-[var(--app-bg)] focus:outline-none" : ""}`}
              >
                <td className="max-w-[320px] py-3 pr-4 font-semibold text-[var(--text-main)]">
                  <span className="flex items-center gap-2">
                    <span className="block truncate">{row[nameKey]}</span>
                    {onRowClick && (
                      <span
                        aria-hidden="true"
                        className="text-[var(--primary)]"
                      >
                        →
                      </span>
                    )}
                  </span>
                  <span className="mt-0.5 block truncate text-[10px] font-normal text-[var(--text-muted)]">
                    ID {row[idKey]}
                  </span>
                </td>
                <td className="px-3 py-3">
                  <span
                    className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold ${statusStyle(row.status)}`}
                  >
                    {label(row.status)}
                  </span>
                </td>
                {extra && <td className="px-3 py-3">{row[extra.key]}</td>}
                {selected.map((column: Column) => (
                  <td
                    key={column}
                    className="px-3 py-3 text-right tabular-nums"
                  >
                    {value(column, row[column])}
                  </td>
                ))}
              </tr>
            ))}
            {!rows.length && (
              <tr>
                <td
                  colSpan={selected.length + 3}
                  className="py-10 text-center text-[var(--text-muted)]"
                >
                  No data found for this date range.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );

  if (loading) return <AudienceSkeleton />;

  return (
    <div className="flex min-h-screen overflow-x-hidden bg-[var(--app-bg)]">
      <Sidebar
  collapsed={sidebarCollapsed}
  onToggle={() => setSidebarCollapsed((current) => !current)}
/>
      <main
        className={`ml-0 min-w-0 flex-1 overflow-x-hidden transition-all duration-300 ${sidebarCollapsed ? "min-[1201px]:ml-20" : "min-[1201px]:ml-56"}`}
      >
        <div className="min-w-0 p-4 sm:p-6">
          <header className="mb-6">
            <button
              onClick={() =>
                router.push(
                  `/dashboard/ads/google?clientId=${encodeURIComponent(clientId)}&start=${appliedStart}&end=${appliedEnd}`,
                )
              }
              className="mb-3 text-xs font-semibold text-[var(--primary)] hover:underline"
            >
              ← Back to all campaigns
            </button>
            <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="truncate text-xl font-black text-[var(--text-main)]">
                    {campaign?.campaignName || "Campaign Details"}
                  </h1>
                  {campaign?.status && (
                    <span
                      className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold ${statusStyle(campaign.status)}`}
                    >
                      {label(campaign.status)}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  {label(campaign?.channelType)} · ID{" "}
                  {campaign?.campaignId || route.campaignId}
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
                  onClick={() => applyPreset("last7")}
                  className={presetClass("last7")}
                >
                  Last 7 days
                </button>
                <button
                  onClick={() => applyPreset("last30")}
                  className={presetClass("last30")}
                >
                  Last 30 days
                </button>
                <button
                  onClick={() => applyPreset("thisMonth")}
                  className={presetClass("thisMonth")}
                >
                  This month
                </button>
                <button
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
          <section className="mb-4 grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {metricSettings.summary.map((column) => (
              <article
                key={column}
                className="min-w-0 overflow-hidden rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] p-3.5 shadow-sm sm:p-4"
              >
                <p className="break-words text-[11px] font-semibold leading-4 text-[var(--text-muted)] sm:text-xs">
                  {column === "spend"
                    ? "Total Spend"
                    : COLUMNS.find((item) => item.id === column)?.label}
                </p>
                <p className="mt-1.5 break-words text-xl font-black leading-tight text-[var(--text-main)] sm:text-2xl">
                  {value(column, summary[column])}
                </p>
              </article>
            ))}
          </section>

          <section className="mb-4 min-w-0 rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] p-5 shadow-sm">
            <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-sm font-black text-[var(--text-main)]">
                  Performance Over Time
                </h2>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  CTR {summary.ctr.toFixed(2)}% · CPC {money(summary.cpc)} ·
                  Cost / Conversion {money(summary.costPerConversion)}
                </p>
              </div>
              <div className="inline-flex w-fit rounded-lg border border-[var(--border-soft)] bg-[var(--app-bg)] p-1">
                {(["chart", "table"] as const).map((mode) => (
                  <button
                    key={mode}
                    onClick={() => setView(mode)}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold capitalize transition ${view === mode ? "bg-[var(--card-bg)] text-[var(--text-main)] shadow-sm" : "text-[var(--text-muted)]"}`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>
            {view === "chart" ? (
              <>
                <div className="mb-2 flex flex-wrap gap-2">
                  {availableChartMetrics.map((column) => {
                    const selected = chartMetrics.includes(column);
                    return (
                      <button
                        key={column}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => toggleChartMetric(column)}
                        className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                          selected
                            ? "border-transparent bg-[var(--text-main)] text-[var(--card-bg)]"
                            : "border-[var(--border-soft)] text-[var(--text-muted)] hover:text-[var(--text-main)]"
                        }`}
                      >
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: CHART_COLORS[column] }}
                        />
                        {COLUMNS.find((item) => item.id === column)?.label}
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
                {daily.length ? (
                  <div className="h-64 min-w-0 w-full sm:h-80">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart
                        data={daily}
                        margin={{ top: 8, right: 4, left: 0, bottom: 0 }}
                      >
                        <CartesianGrid
                          strokeDasharray="3 3"
                          stroke="var(--border-soft)"
                        />
                        <XAxis
                          dataKey="date"
                          tickFormatter={chartDate}
                          interval="preserveStartEnd"
                          tick={{ fontSize: 10, fill: "var(--text-muted)" }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          yAxisId="currency"
                          orientation="left"
                          hide={
                            !chartMetrics.some((item) =>
                              CURRENCY_METRICS.includes(item),
                            )
                          }
                          tickFormatter={(amount) => money(Number(amount))}
                          tick={{ fontSize: 11, fill: "var(--text-muted)" }}
                          axisLine={false}
                          tickLine={false}
                          width={72}
                        />
                        <YAxis
                          yAxisId="standard"
                          orientation="right"
                          hide={
                            !chartMetrics.some(
                              (item) => !CURRENCY_METRICS.includes(item),
                            )
                          }
                          tick={{ fontSize: 11, fill: "var(--text-muted)" }}
                          axisLine={false}
                          tickLine={false}
                          width={48}
                        />
                        <Tooltip
                          labelFormatter={(date) => displayDate(String(date))}
                     formatter={(amount, name) => {
  const column = name as Column;
  return [
    value(column, amount as number),
                              COLUMNS.find((item) => item.id === column)
                                ?.label || name,
                            ];
                          }}
                          contentStyle={{
                            borderRadius: "10px",
                            borderColor: "var(--border-soft)",
                            fontSize: "12px",
                          }}
                        />
                        {chartMetrics.map((column) => (
                          <Line
                            key={column}
                            type="monotone"
                            dataKey={column}
                            yAxisId={
                              CURRENCY_METRICS.includes(column)
                                ? "currency"
                                : "standard"
                            }
                            stroke={CHART_COLORS[column]}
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
                <table className="w-full min-w-[980px] text-sm">
                  <thead>
                    <tr className="border-b border-[var(--border-soft)] text-xs text-[var(--text-muted)]">
                      <th className="py-2 text-left font-semibold">Date</th>
                      {metricSettings.performanceTable.map((column) => (
                        <th
                          key={column}
                          className="whitespace-nowrap px-3 py-2 text-right font-semibold"
                        >
                          {COLUMNS.find((item) => item.id === column)?.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {daily.length ? (
                      daily.map((row) => (
                        <tr
                          key={row.date}
                          className="border-b border-[var(--border-soft)] last:border-0"
                        >
                          <td className="py-3 text-[var(--text-main)]">
                            {displayDate(row.date)}
                          </td>
                          {metricSettings.performanceTable.map((column) => (
                            <td
                              key={column}
                              className="whitespace-nowrap px-3 py-3 text-right text-[var(--text-main)]"
                            >
                              {value(column, row[column])}
                            </td>
                          ))}
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td
                          colSpan={metricSettings.performanceTable.length + 1}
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
          <Breakdown
            title="Ad Groups"
            rows={adGroups}
            nameKey="adGroupName"
            idKey="adGroupId"
            selected={adGroupColumns}
            onRowClick={(row: AdGroup) =>
              router.push(
                `/dashboard/ads/google/${encodeURIComponent(route.campaignId)}/ad-groups/${encodeURIComponent(row.adGroupId)}?clientId=${encodeURIComponent(clientId)}&start=${appliedStart}&end=${appliedEnd}`,
              )
            }
          />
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
            aria-labelledby="google-metric-settings-title"
            className="max-h-[92vh] w-full max-w-4xl overflow-hidden rounded-2xl border border-[var(--border-soft)] bg-[var(--card-bg)] shadow-2xl"
          >
            <div className="flex items-start justify-between border-b border-[var(--border-soft)] px-5 py-4 sm:px-6 sm:py-5">
              <div>
                <h2
                  id="google-metric-settings-title"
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
                      "Choose which metrics are available for chart comparison.",
                  },
                  {
                    key: "performanceTable",
                    title: "Performance Table",
                    description:
                      "Choose the daily metric columns shown in Table view.",
                  },
                  {
                    key: "adGroups",
                    title: "Ad Groups",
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
                            COLUMNS.map((column) => column.id),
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
                    {COLUMNS.map((column) => {
                      const selected = draftMetricSettings[
                        section.key
                      ].includes(column.id);
                      return (
                        <label
                          key={column.id}
                          className={`flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 text-xs font-semibold transition ${selected ? "border-[var(--primary)] bg-[var(--app-bg)] text-[var(--text-main)]" : "border-[var(--border-soft)] text-[var(--text-main)] hover:bg-[var(--app-bg)]"}`}
                        >
                          <input
                            type="checkbox"
                            checked={selected}
                            onChange={() =>
                              toggleDashboardMetric(section.key, column.id)
                            }
                            className="h-4 w-4 shrink-0 accent-[var(--primary)]"
                          />
                          <span>{column.label}</span>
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
                onClick={resetDashboardMetrics}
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
                  onClick={saveDashboardMetrics}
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
          selectedReportItems={selectedReportItems}
          onToggleMetricFormat={toggleMetricFormat}
          onIncludeAdGroupsTable={setIncludeAdGroupsTable}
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
  selectedReportItems,
  onToggleMetricFormat,
  onIncludeAdGroupsTable,
  onRecommended,
  onClear,
  onPreview,
  onClose,
}: {
  reportKpiMetrics: Column[];
  reportChartMetrics: Column[];
  reportTableMetrics: Column[];
  includeAdGroupsTable: boolean;
  selectedReportItems: number;
  onToggleMetricFormat: (metric: Column, format: MetricReportFormat) => void;
  onIncludeAdGroupsTable: (value: boolean) => void;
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
        aria-labelledby="google-export-title"
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[var(--border-soft)] bg-[var(--card-bg)] shadow-2xl"
      >
        <div className="flex items-start justify-between border-b border-[var(--border-soft)] px-6 py-5">
          <div>
            <h2
              id="google-export-title"
              className="text-lg font-black text-[var(--text-main)]"
            >
              Customize Campaign Report
            </h2>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Choose the KPIs, performance data, and breakdown table to include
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
                {COLUMNS.map((item) => (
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
              Breakdown Table
            </h3>
            <p className="mb-3 mt-1 text-[11px] text-[var(--text-muted)]">
              This uses the columns currently selected in the campaign table.
            </p>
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

export default function GoogleAdsCampaignPage() {
  return (
    <Suspense fallback={<AudienceSkeleton />}>
      <PageContent />
    </Suspense>
  );
}
