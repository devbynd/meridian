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
  const [keywordColumns, setKeywordColumns] =
    useState<Column[]>(DEFAULT_COLUMNS);
  const [adColumns, setAdColumns] = useState<Column[]>(DEFAULT_COLUMNS);
  const [columnMenu, setColumnMenu] = useState<"Keywords" | "Ads" | null>(null);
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

  const ColumnMenu = ({
    title,
    selected,
    setSelected,
  }: {
    title: "Keywords" | "Ads";
    selected: Column[];
    setSelected: (columns: Column[]) => void;
  }) => {
    const [draftColumns, setDraftColumns] = useState(selected);
    useEffect(() => {
      const closeOnEscape = (event: KeyboardEvent) => {
        if (event.key === "Escape") setColumnMenu(null);
      };
      window.addEventListener("keydown", closeOnEscape);
      return () => window.removeEventListener("keydown", closeOnEscape);
    }, []);

    return (
      <div
        onMouseDown={(event) => {
          if (event.target === event.currentTarget) setColumnMenu(null);
        }}
        className="fixed inset-0 z-[70] flex items-center justify-center bg-black/35 p-4"
      >
        <div
          role="dialog"
          aria-modal="true"
          className="max-h-[calc(100dvh-2rem)] w-full max-w-xl overflow-y-auto rounded-2xl border border-[var(--border-soft)] bg-[var(--card-bg)] p-4 shadow-2xl sm:p-5"
        >
          <div className="mb-5 flex items-start justify-between gap-4">
            <div>
              <h3 className="text-base font-black text-[var(--text-main)]">
                Choose {title} Columns
              </h3>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Name and Status are always shown. Choose at least one metric.
              </p>
            </div>
            <button
              onClick={() => setColumnMenu(null)}
              className="rounded-lg px-2 py-1 text-lg leading-none text-[var(--text-muted)] hover:bg-[var(--app-bg)]"
            >
              ×
            </button>
          </div>
          <div className="grid max-h-[55vh] gap-2 overflow-y-auto sm:grid-cols-2">
            {COLUMNS.map((column) => (
              <label
                key={column.id}
                className="flex cursor-pointer items-center gap-3 rounded-lg border border-[var(--border-soft)] px-3 py-2.5 text-xs font-semibold text-[var(--text-main)] transition hover:bg-[var(--app-bg)]"
              >
                <input
                  type="checkbox"
                  checked={draftColumns.includes(column.id)}
                  onChange={() =>
                    setDraftColumns((current) =>
                      current.includes(column.id)
                        ? current.filter((item) => item !== column.id)
                        : [...current, column.id],
                    )
                  }
                  className="h-4 w-4 accent-[var(--primary)]"
                />
                {column.label}
              </label>
            ))}
          </div>
          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
            <button
              onClick={() => setDraftColumns(DEFAULT_COLUMNS)}
              className="rounded-lg px-3 py-2 text-xs font-semibold text-[var(--text-muted)] hover:bg-[var(--app-bg)]"
            >
              Reset to default
            </button>
            <div className="flex w-full gap-2 sm:w-auto">
              <button
                onClick={() => setColumnMenu(null)}
                className="flex-1 rounded-lg border border-[var(--border-soft)] px-4 py-2 text-xs font-semibold text-[var(--text-main)] sm:flex-none"
              >
                Cancel
              </button>
              <button
                disabled={!draftColumns.length}
                onClick={() => {
                  setSelected(draftColumns);
                  setColumnMenu(null);
                }}
                className="flex-1 rounded-lg bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50 sm:flex-none"
              >
                Apply Columns
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const Breakdown = ({
    title,
    rows,
    selected,
    setSelected,
  }: {
    title: "Keywords" | "Ads";
    rows: Array<Keyword | Ad>;
    selected: Column[];
    setSelected: (columns: Column[]) => void;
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
        <button
          onClick={() => setColumnMenu(title)}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[var(--border-soft)] bg-[var(--app-bg)] px-3 py-2 text-xs font-semibold text-[var(--text-main)] transition hover:border-[var(--primary)] hover:text-[var(--primary)] sm:w-auto"
        >
          Columns
          <span className="rounded-full bg-[var(--card-bg)] px-1.5 py-0.5 text-[10px] text-[var(--text-muted)]">
            {selected.length}
          </span>
        </button>
        {columnMenu === title && (
          <ColumnMenu
            title={title}
            selected={selected}
            setSelected={setSelected}
          />
        )}
      </div>
      <div className="max-w-full overflow-x-auto overscroll-x-contain pb-1">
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
              <p className="shrink-0 text-xs text-[var(--text-muted)]">
                {displayDate(appliedStart)} to {displayDate(appliedEnd)}
              </p>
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
            {[
              ["Total Spend", money(summary.spend)],
              ["Impressions", summary.impressions.toLocaleString()],
              ["Clicks", summary.clicks.toLocaleString()],
              ["Conversions", summary.conversions.toLocaleString()],
              ["CTR", `${summary.ctr.toFixed(2)}%`],
              ["CPC", money(summary.cpc)],
              ["Conversion Value", money(summary.conversionValue)],
              ["Cost / Conversion", money(summary.costPerConversion)],
            ].map(([name, amount]) => (
              <article
                key={name}
                className="min-w-0 overflow-hidden rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] p-3.5 shadow-sm sm:p-4"
              >
                <p className="break-words text-[11px] font-semibold leading-4 text-[var(--text-muted)] sm:text-xs">
                  {name}
                </p>
                <p className="mt-1.5 break-words text-xl font-black leading-tight text-[var(--text-main)] sm:text-2xl">
                  {amount}
                </p>
              </article>
            ))}
          </section>

          <Breakdown
            title="Keywords"
            rows={keywords}
            selected={keywordColumns}
            setSelected={setKeywordColumns}
          />
          <div className="mt-4">
            <Breakdown
              title="Ads"
              rows={ads}
              selected={adColumns}
              setSelected={setAdColumns}
            />
          </div>
        </div>
      </main>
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
