"use client";

export const dynamic = "force-dynamic";

import Sidebar from "@/components/sidebar";
import AudienceSkeleton from "@/components/skeletons/AudienceSkeleton";
import { useSession } from "next-auth/react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { Menu } from "lucide-react";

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
type Column = keyof Values;
type DatePreset = "last7" | "last30" | "thisMonth" | "custom";
type MetricSection = "summary" | "keywords" | "ads";
type MetricSettings = Record<MetricSection, Column[]>;
type Keyword = Values & {
  keywordId: string;
  keywordText: string;
  matchType?: string | null;
  status?: string | null;
};
type Ad = Values & {
  adId: string;
  adName: string;
  adType?: string | null;
  status?: string | null;
};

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
  keywords: DEFAULT_COLUMNS,
  ads: DEFAULT_COLUMNS,
};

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
  const route = useParams<{ campaignId: string; adGroupId: string }>();
  const query = useSearchParams();
  const clientId = query.get("clientId") || "";
  const defaults = useMemo(initialDates, []);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [campaignName, setCampaignName] = useState("");
  const [adGroupName, setAdGroupName] = useState("");
  const [adGroupStatus, setAdGroupStatus] = useState<string | null>(null);
  const [summary, setSummary] = useState<Values>(EMPTY);
  const [keywords, setKeywords] = useState<Keyword[]>([]);
  const [ads, setAds] = useState<Ad[]>([]);
  const [currency, setCurrency] = useState("USD");
  const [start, setStart] = useState(query.get("start") || defaults.start);
  const [end, setEnd] = useState(query.get("end") || defaults.end);
  const [appliedStart, setAppliedStart] = useState(start);
  const [appliedEnd, setAppliedEnd] = useState(end);
  const [datePreset, setDatePreset] = useState<DatePreset>("custom");
  const [metricSettings, setMetricSettings] = useState<MetricSettings>(
    DEFAULT_METRIC_SETTINGS,
  );
  const [draftMetricSettings, setDraftMetricSettings] =
    useState<MetricSettings>(DEFAULT_METRIC_SETTINGS);
  const [showMetricSettings, setShowMetricSettings] = useState(false);
  const [metricSettingsMessage, setMetricSettingsMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (status === "unauthenticated") router.push("/login");
  }, [status, router]);

  const load = useCallback(async () => {
    if (
      status !== "authenticated" ||
      !clientId ||
      !route.campaignId ||
      !route.adGroupId
    )
      return;
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        clientId,
        start: appliedStart,
        end: appliedEnd,
      });
      const response = await fetch(
        `/api/google-ads/campaigns/${encodeURIComponent(route.campaignId)}/ad-groups/${encodeURIComponent(route.adGroupId)}?${params}`,
        { cache: "no-store" },
      );
      const data = await response.json();
      if (!response.ok || data.error)
        throw new Error(data.error || "Unable to load ad group.");
      setCampaignName(data.campaign?.campaignName || "");
      setAdGroupName(data.adGroup?.adGroupName || "Ad Group Details");
      setAdGroupStatus(data.adGroup?.status || null);
      setSummary(data.summary || EMPTY);
      setKeywords(data.keywordBreakdown || []);
      setAds(data.adBreakdown || []);
      setCurrency(data.currency || "USD");
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to load ad group.",
      );
    } finally {
      setLoading(false);
    }
  }, [
    status,
    clientId,
    route.campaignId,
    route.adGroupId,
    appliedStart,
    appliedEnd,
  ]);

  useEffect(() => void load(), [load]);

  const money = (amount: number) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(amount || 0);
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

  const openMetricSettings = () => {
    setDraftMetricSettings({
      summary: [...metricSettings.summary],
      keywords: [...metricSettings.keywords],
      ads: [...metricSettings.ads],
    });
    setMetricSettingsMessage("");
    setShowMetricSettings(true);
  };

  const toggleMetric = (section: MetricSection, column: Column) => {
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

  const resetMetricSettings = () => {
    setDraftMetricSettings({
      summary: [...DEFAULT_METRIC_SETTINGS.summary],
      keywords: [...DEFAULT_METRIC_SETTINGS.keywords],
      ads: [...DEFAULT_METRIC_SETTINGS.ads],
    });
    setMetricSettingsMessage("");
  };

  const saveMetricSettings = () => {
    setMetricSettings({
      summary: [...draftMetricSettings.summary],
      keywords: [...draftMetricSettings.keywords],
      ads: [...draftMetricSettings.ads],
    });
    setShowMetricSettings(false);
  };

  const Breakdown = ({
    title,
    rows,
    selected,
  }: {
    title: "Keywords" | "Ads";
    rows: Array<Keyword | Ad>;
    selected: Column[];
  }) => (
    <section className="min-w-0 rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] p-4 shadow-sm sm:p-5">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-sm font-black text-[var(--text-main)]">
            {title}
          </h2>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            {rows.length} {title.toLowerCase()} in this ad group
          </p>
        </div>
      </div>
      <div className="space-y-3 sm:hidden">
        {rows.length ? (
          rows.map((row) => {
            const keyword = title === "Keywords" ? (row as Keyword) : null;
            const ad = title === "Ads" ? (row as Ad) : null;
            const id = keyword?.keywordId || ad?.adId || "";
            return (
              <article
                key={id}
                className="rounded-lg border border-[var(--border-soft)] p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="break-words text-sm font-semibold text-[var(--text-main)]">
                      {keyword?.keywordText || ad?.adName}
                    </p>
                    <p className="mt-1 break-all text-[10px] text-[var(--text-muted)]">
                      ID {id}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold ${statusStyle(row.status)}`}
                  >
                    {label(row.status)}
                  </span>
                </div>

                <div className="mt-3">
                  <p className="text-[10px] uppercase tracking-wide text-[var(--text-muted)]">
                    {title === "Keywords" ? "Match Type" : "Ad Type"}
                  </p>
                  <p className="mt-1 text-xs text-[var(--text-main)]">
                    {label(keyword?.matchType || ad?.adType)}
                  </p>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-xs">
                  {selected.map((column) => (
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
              </article>
            );
          })
        ) : (
          <p className="py-10 text-center text-xs text-[var(--text-muted)]">
            No {title.toLowerCase()} found for this date range.
          </p>
        )}
      </div>

      <div className="hidden max-w-full overflow-x-auto overscroll-x-contain pb-1 sm:block">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead>
            <tr className="border-b border-[var(--border-soft)] text-xs text-[var(--text-muted)]">
              <th className="py-2 pr-4 font-semibold">Name</th>
              <th className="px-3 py-2 font-semibold">Status</th>
              <th className="px-3 py-2 font-semibold">
                {title === "Keywords" ? "Match Type" : "Ad Type"}
              </th>
              {selected.map((column) => (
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
            {rows.map((row) => {
              const keyword = title === "Keywords" ? (row as Keyword) : null;
              const ad = title === "Ads" ? (row as Ad) : null;
              const id = keyword?.keywordId || ad?.adId || "";
              return (
                <tr
                  key={id}
                  className="border-b border-[var(--border-soft)] last:border-0"
                >
                  <td className="max-w-[320px] py-3 pr-4 font-semibold text-[var(--text-main)]">
                    <span className="block truncate">
                      {keyword?.keywordText || ad?.adName}
                    </span>
                    <span className="mt-0.5 block truncate text-[10px] font-normal text-[var(--text-muted)]">
                      ID {id}
                    </span>
                  </td>
                  <td className="px-3 py-3">
                    <span
                      className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold ${statusStyle(row.status)}`}
                    >
                      {label(row.status)}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-xs text-[var(--text-muted)]">
                    {label(keyword?.matchType || ad?.adType)}
                  </td>
                  {selected.map((column) => (
                    <td
                      key={column}
                      className="whitespace-nowrap px-3 py-3 text-right tabular-nums"
                    >
                      {value(column, row[column])}
                    </td>
                  ))}
                </tr>
              );
            })}
            {!rows.length && (
              <tr>
                <td
                  colSpan={selected.length + 3}
                  className="py-10 text-center text-xs text-[var(--text-muted)]"
                >
                  No {title.toLowerCase()} found for this date range.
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
    <div className="flex min-h-screen min-w-0 overflow-x-hidden bg-[var(--app-bg)]">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed((previous) => !previous)}
        mobileOpen={mobileSidebarOpen}
        onMobileClose={() => setMobileSidebarOpen(false)}
      />
      <main
        className={`ml-0 min-w-0 flex-1 overflow-x-hidden transition-all duration-300 ${
          sidebarCollapsed ? "min-[1201px]:ml-20" : "min-[1201px]:ml-56"
        }`}
      >
        <div className="min-w-0 p-4 sm:p-6">
          <header className="mb-6">
            <div className="mb-3 flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                aria-label="Open navigation"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--border-soft)] bg-[var(--card-bg)] text-[var(--text-main)] shadow-sm transition hover:bg-[var(--nav-hover-bg)] min-[1201px]:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>
              <button
                onClick={() =>
                  router.push(
                    `/dashboard/ads/google/${encodeURIComponent(route.campaignId)}?clientId=${encodeURIComponent(clientId)}&start=${appliedStart}&end=${appliedEnd}`,
                  )
                }
                className="text-left text-xs font-semibold text-[var(--primary)] hover:underline"
              >
                ← Back to {campaignName || "campaign"}
              </button>
            </div>
            <div className="flex flex-col gap-3 min-[1201px]:flex-row min-[1201px]:items-start min-[1201px]:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="truncate text-xl font-black text-[var(--text-main)]">
                    {adGroupName || "Ad Group Details"}
                  </h1>
                  {adGroupStatus && (
                    <span
                      className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold ${statusStyle(adGroupStatus)}`}
                    >
                      {label(adGroupStatus)}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  {campaignName} · ID {route.adGroupId}
                </p>
              </div>
              <div className="flex shrink-0 flex-col items-start gap-2 min-[1201px]:items-end">
                <p className="text-xs text-[var(--text-muted)]">
                  {displayDate(appliedStart)} to {displayDate(appliedEnd)}
                </p>
                <button
                  type="button"
                  onClick={openMetricSettings}
                  className="rounded-full border border-[var(--border-soft)] bg-[var(--card-bg)] px-4 py-1.5 text-xs font-semibold text-[var(--text-main)] transition hover:border-[var(--primary)] hover:text-[var(--primary)]"
                >
                  Customize Metrics
                </button>
              </div>
            </div>
          </header>

          <section className="mb-4 rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] px-4 py-4 shadow-sm sm:px-5">
            <div className="flex flex-col gap-4 xl:flex-row xl:items-center">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <p className="text-xs font-semibold text-[var(--text-main)]">
                  Date Range:
                </p>
                <div className="grid w-full grid-cols-1 items-center gap-2 sm:w-auto sm:grid-cols-[auto_auto_auto]">
                  <input
                    type="date"
                    value={start}
                    max={end}
                    onChange={(event) => {
                      setStart(event.target.value);
                      setDatePreset("custom");
                    }}
                    className="w-full rounded-lg border border-[var(--border-soft)] bg-[var(--app-bg)] px-3 py-2 text-xs text-[var(--text-main)] sm:w-auto sm:py-1.5"
                  />
                  <span className="hidden text-xs text-[var(--text-muted)] sm:inline">
                    to
                  </span>
                  <input
                    type="date"
                    value={end}
                    min={start}
                    onChange={(event) => {
                      setEnd(event.target.value);
                      setDatePreset("custom");
                    }}
                    className="w-full rounded-lg border border-[var(--border-soft)] bg-[var(--app-bg)] px-3 py-2 text-xs text-[var(--text-main)] sm:w-auto sm:py-1.5"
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
                  className="rounded-full bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-white sm:py-1.5"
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

          <Breakdown
            title="Keywords"
            rows={keywords}
            selected={metricSettings.keywords}
          />
          <div className="mt-4">
            <Breakdown title="Ads" rows={ads} selected={metricSettings.ads} />
          </div>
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
            aria-labelledby="ad-group-metric-settings-title"
            className="max-h-[92vh] w-full max-w-4xl overflow-hidden rounded-2xl border border-[var(--border-soft)] bg-[var(--card-bg)] shadow-2xl"
          >
            <div className="flex items-start justify-between border-b border-[var(--border-soft)] px-5 py-4 sm:px-6 sm:py-5">
              <div>
                <h2
                  id="ad-group-metric-settings-title"
                  className="text-lg font-black text-[var(--text-main)]"
                >
                  Customize Metrics
                </h2>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Choose which metrics appear in each ad-group section, then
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
                    description: "Choose the KPI cards shown at the top.",
                  },
                  {
                    key: "keywords",
                    title: "Keywords",
                    description:
                      "Name, Status, and Match Type are always shown.",
                  },
                  {
                    key: "ads",
                    title: "Ads",
                    description: "Name, Status, and Ad Type are always shown.",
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
                              toggleMetric(section.key, column.id)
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
                onClick={resetMetricSettings}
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
                  onClick={saveMetricSettings}
                  className="flex-1 rounded-full bg-[var(--primary)] px-5 py-2 text-xs font-semibold text-white hover:bg-[var(--primary-hover)] sm:flex-none"
                >
                  Save Changes
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function GoogleAdsAdGroupPage() {
  return (
    <Suspense fallback={<AudienceSkeleton />}>
      <PageContent />
    </Suspense>
  );
}
