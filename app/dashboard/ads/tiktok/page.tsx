"use client";

export const dynamic = "force-dynamic";

import Sidebar from "@/components/sidebar";
import AdsSkeleton from "@/components/skeletons/AdsSkeleton";
import { useSession } from "next-auth/react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";

type Campaign = {
  campaignId: string;
  campaignName: string;
  status?: string | null;
  objective?: string | null;
  budget?: number | null;
  budgetMode?: string | null;
};
type DatePreset = "last7" | "last30" | "thisMonth" | "allTime" | "custom";

type ImportPreview = {
  fileName: string;
  rowsRead: number;
  rowsReady: number;
  rowsSkipped: number;
  campaigns: number;
  adGroups: number;
  ads: number;
  dateStart: string | null;
  dateEnd: string | null;
  levels: {
    campaign: boolean;
    adGroup: boolean;
    ad: boolean;
  };
  presentMetrics: string[];
  missingMetrics: string[];
  warnings: string[];
};

function dateString(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
function reportRange() {
  const end = new Date();
  end.setDate(end.getDate() - 1);
  const start = new Date(end);
  start.setDate(start.getDate() - 29);
  return { start: dateString(start), end: dateString(end) };
}
function displayDate(value: string) {
  return new Date(`${value}T00:00:00`).toLocaleDateString("en-US", {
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
        .map((part) => part[0].toUpperCase() + part.slice(1))
        .join(" ")
    : "—";
}
function statusClass(value?: string | null) {
  return ["ENABLE", "ACTIVE"].includes(value?.toUpperCase() || "")
    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
    : "border-amber-200 bg-amber-50 text-amber-700";
}

function TikTokCampaignList() {
  const { status } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  const clientId = searchParams.get("clientId") || "";
  const defaults = useMemo(reportRange, []);
  const initialStart = searchParams.get("start") || defaults.start;
  const initialEnd = searchParams.get("end") || defaults.end;
  const [collapsed, setCollapsed] = useState(false);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [connected, setConnected] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [availableStart, setAvailableStart] = useState<string | null>(null);
  const [availableEnd, setAvailableEnd] = useState<string | null>(null);
  const [start, setStart] = useState(initialStart);
  const [end, setEnd] = useState(initialEnd);
  const [appliedStart, setAppliedStart] = useState(initialStart);
  const [appliedEnd, setAppliedEnd] = useState(initialEnd);
  const [datePreset, setDatePreset] = useState<DatePreset>("custom");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [importOpen, setImportOpen] = useState(false);
  const [reportFile, setReportFile] = useState<File | null>(null);
  const [importPreview, setImportPreview] = useState<ImportPreview | null>(
    null,
  );
  const [previewing, setPreviewing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState("");
  const [importMessage, setImportMessage] = useState("");

  useEffect(() => {
    if (status === "unauthenticated") router.push("/login");
  }, [status, router]);
  const load = useCallback(async () => {
    if (status !== "authenticated" || !clientId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        clientId,
        start: appliedStart,
        end: appliedEnd,
      });
      const response = await fetch(`/api/tiktok-ads/campaigns?${params}`, {
        cache: "no-store",
      });
      const data = await response.json();
      if (!response.ok || data.error)
        throw new Error(data.error || "Unable to load TikTok campaigns.");
      setConnected(Boolean(data.connected));
      setCampaigns(data.campaigns || []);
      setLastUpdated(data.lastSyncedAt || null);
      setAvailableStart(data.availableStart || null);
      setAvailableEnd(data.availableEnd || null);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to load TikTok campaigns.",
      );
    } finally {
      setLoading(false);
    }
  }, [status, clientId, appliedStart, appliedEnd]);
  useEffect(() => {
    void load();
  }, [load]);

  const updateUrl = (nextStart: string, nextEnd: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("clientId", clientId);
    params.set("start", nextStart);
    params.set("end", nextEnd);
    router.replace(`/dashboard/ads/tiktok?${params.toString()}`);
  };

  const applyDates = () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(end) || start > end) {
      setError("Please enter a valid date range.");
      return;
    }
    setError("");
    setAppliedStart(start);
    setAppliedEnd(end);
    setDatePreset("custom");
    updateUrl(start, end);
  };

  const applyPreset = (preset: Exclude<DatePreset, "custom">) => {
    if (preset === "allTime") {
      if (!availableStart || !availableEnd) return;
      setStart(availableStart);
      setEnd(availableEnd);
      setAppliedStart(availableStart);
      setAppliedEnd(availableEnd);
      setDatePreset(preset);
      updateUrl(availableStart, availableEnd);
      return;
    }
    const nextEnd = new Date();
    nextEnd.setDate(nextEnd.getDate() - 1);
    const nextStart = new Date(nextEnd);
    if (preset === "last7") nextStart.setDate(nextStart.getDate() - 6);
    if (preset === "last30") nextStart.setDate(nextStart.getDate() - 29);
    if (preset === "thisMonth") nextStart.setDate(1);
    const nextStartValue = dateString(nextStart);
    const nextEndValue = dateString(nextEnd);
    setStart(nextStartValue);
    setEnd(nextEndValue);
    setAppliedStart(nextStartValue);
    setAppliedEnd(nextEndValue);
    setDatePreset(preset);
    updateUrl(nextStartValue, nextEndValue);
  };

  const previewReport = async () => {
    if (!reportFile || !clientId) return;
    setPreviewing(true);
    setImportError("");
    try {
      const form = new FormData();
      form.set("clientId", clientId);
      form.set("file", reportFile);
      form.set("mode", "preview");
      const response = await fetch("/api/tiktok-ads/import", {
        method: "POST",
        body: form,
      });
      const data = await response.json();
      if (!response.ok || data.error)
        throw new Error(data.error || "Unable to review the TikTok report.");
      setImportPreview(data as ImportPreview);
    } catch (requestError) {
      setImportError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to review the TikTok report.",
      );
    } finally {
      setPreviewing(false);
    }
  };

  const importReport = async () => {
    if (!reportFile || !clientId) return;
    setImporting(true);
    setImportError("");
    setImportMessage("");
    try {
      const form = new FormData();
      form.set("clientId", clientId);
      form.set("file", reportFile);
      form.set("mode", "import");
      form.set("confirmed", "true");
      const response = await fetch("/api/tiktok-ads/import", {
        method: "POST",
        body: form,
      });
      const data = await response.json();
      if (!response.ok || data.error)
        throw new Error(data.error || "Unable to import the TikTok report.");
      setImportMessage(
        `Imported ${data.imported.toLocaleString()} rows across ${data.campaigns.toLocaleString()} campaigns, ${data.adGroups.toLocaleString()} ad groups, and ${data.ads.toLocaleString()} ads.`,
      );
      setImportOpen(false);
      setReportFile(null);
      setImportPreview(null);
      setConnected(true);
      if (importPreview?.dateStart && importPreview.dateEnd) {
        setStart(importPreview.dateStart);
        setEnd(importPreview.dateEnd);
        setAppliedStart(importPreview.dateStart);
        setAppliedEnd(importPreview.dateEnd);
        setDatePreset("custom");
        updateUrl(importPreview.dateStart, importPreview.dateEnd);
      }
      await load();
    } catch (requestError) {
      setImportError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to import the TikTok report.",
      );
    } finally {
      setImporting(false);
    }
  };

  const closeImport = () => {
    if (previewing || importing) return;
    setImportOpen(false);
    setReportFile(null);
    setImportPreview(null);
    setImportError("");
  };

  const openImport = () => {
    setImportError("");
    setReportFile(null);
    setImportPreview(null);
    setImportOpen(true);
  };

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return needle
      ? campaigns.filter((campaign) =>
          [
            campaign.campaignName,
            campaign.campaignId,
            campaign.status,
            campaign.objective,
          ].some((value) => value?.toLowerCase().includes(needle)),
        )
      : campaigns;
  }, [campaigns, query]);

  if (status === "loading") return <AdsSkeleton platform="TikTok Ads" />;
  return (
    <div className="flex min-h-screen bg-[var(--app-bg)]">
      <Sidebar
        collapsed={collapsed}
        onToggle={() => setCollapsed((value) => !value)}
      />
      <main
        className={`ml-0 min-w-0 w-full transition-all duration-300 ${collapsed ? "min-[1201px]:ml-20 min-[1201px]:w-[calc(100%-5rem)]" : "min-[1201px]:ml-56 min-[1201px]:w-[calc(100%-14rem)]"}`}
      >
        <div className="p-4 pt-12 sm:p-6 sm:pt-6">
          <header className="mb-6 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-lg font-black text-[var(--text-main)]">
                Dashboard / Ads /{" "}
                <span className="font-normal text-[var(--text-muted)]">
                  TikTok Ads
                </span>
              </h1>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Search campaigns and open one to view its complete performance
                breakdown.
              </p>
            </div>
            {clientId && connected && !loading && (
              <button
                type="button"
                onClick={openImport}
                className="rounded-full bg-[#FE2C55] px-4 py-2 text-xs font-semibold text-white"
              >
                Import Report
              </button>
            )}
          </header>
          {error && (
            <div className="mb-4 rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-xs text-red-700">
              {error}
            </div>
          )}
          {importMessage && (
            <div className="mb-4 rounded-lg border border-emerald-100 bg-emerald-50 px-4 py-3 text-xs text-emerald-700">
              {importMessage}
            </div>
          )}
          {!clientId ? (
            <Empty
              title="No client selected"
              text="Select a client from the sidebar to view TikTok Ads campaigns."
            />
          ) : !connected && !loading ? (
            <div className="rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] p-8 text-center shadow-sm">
              <h2 className="text-lg font-black text-[var(--text-main)]">
                No TikTok Ads data yet
              </h2>
              <p className="mx-auto my-3 max-w-xl text-sm text-[var(--text-muted)]">
                Import a CSV or XLSX report exported from TikTok Ads Manager to
                view campaign performance.
              </p>
              <button
                type="button"
                onClick={openImport}
                className="rounded-full bg-[#FE2C55] px-4 py-2 text-xs font-semibold text-white"
              >
                Import Report
              </button>
            </div>
          ) : (
            <>
              <section className="mb-4 rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] px-5 py-4 shadow-sm">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
                  <span className="text-xs font-semibold text-[var(--text-main)]">Date Range:</span>
                  <div className="flex flex-wrap items-center gap-3">
                    <input type="date" value={start} onChange={(event) => setStart(event.target.value)} className="min-w-0 flex-1 rounded-lg border border-[var(--border-soft)] bg-[var(--app-bg)] px-3 py-2 text-xs sm:flex-none" />
                    <span className="text-xs text-[var(--text-muted)]">to</span>
                    <input type="date" value={end} onChange={(event) => setEnd(event.target.value)} className="min-w-0 flex-1 rounded-lg border border-[var(--border-soft)] bg-[var(--app-bg)] px-3 py-2 text-xs sm:flex-none" />
                  </div>
                  <div className="ml-0 flex flex-wrap gap-2 lg:ml-auto">
                    {([["last7", "Last 7 days"], ["last30", "Last 30 days"], ["thisMonth", "This month"], ["allTime", "All time"]] as const).map(([preset, text]) => (
                      <button key={preset} type="button" disabled={preset === "allTime" && !availableStart} onClick={() => applyPreset(preset)} className={`rounded-full border px-3 py-2 text-xs font-semibold ${datePreset === preset ? "border-[#FE2C55] bg-[#FE2C55] text-white" : "border-[var(--border-soft)] text-[var(--text-muted)]"} disabled:cursor-not-allowed disabled:opacity-50`}>{text}</button>
                    ))}
                    <button type="button" onClick={applyDates} className="rounded-full bg-[#FE2C55] px-4 py-2 text-xs font-semibold text-white">Apply</button>
                  </div>
                </div>
                <p className="mt-3 text-[10px] text-[var(--text-muted)]">
                  Showing imported TikTok data from {displayDate(appliedStart)} to {displayDate(appliedEnd)}.
                  {availableStart && availableEnd && ` Available data: ${displayDate(availableStart)} to ${displayDate(availableEnd)}.`}
                </p>
              </section>
              <section className="mb-4 rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] px-5 py-4 shadow-sm">
                <div className="flex max-w-xl flex-col gap-2 text-xs font-semibold text-[var(--text-main)] sm:flex-row sm:items-center sm:gap-3">
                  <label htmlFor="tiktok-campaign-search" className="shrink-0">
                    Search Campaigns:
                  </label>
                  <input
                    id="tiktok-campaign-search"
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Search by name, ID, status, or objective..."
                    className="w-full rounded-lg border border-[var(--border-soft)] bg-[var(--app-bg)] px-3 py-2 text-xs font-normal outline-none focus:ring-2 focus:ring-[var(--primary)]"
                  />
                </div>
              </section>
              <section className="rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] p-5 shadow-sm">
                <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-black text-[var(--text-main)]">
                      TikTok Campaigns
                    </h2>
                    <p className="mt-1 text-xs text-[var(--text-muted)]">
                      Click a campaign to open its detailed metrics, chart, ad
                      groups, and ads.
                    </p>
                  </div>
                  <div className="text-left text-xs text-[var(--text-muted)] lg:text-right">
                    <p className="font-semibold">{filtered.length} campaigns</p>
                    {lastUpdated && (
                      <p className="mt-1 text-[10px]">
                        Last updated {new Date(lastUpdated).toLocaleString()}
                      </p>
                    )}
                  </div>
                </div>
                {loading ? (
                  <AdsSkeleton platform="TikTok Ads" />
                ) : (
                  <>
                    <div className="space-y-3 lg:hidden">
                      {filtered.length ? (
                        filtered.map((campaign) => {
                          const href = `/dashboard/ads/tiktok/campaigns/${encodeURIComponent(campaign.campaignId)}?${new URLSearchParams({ clientId, start: appliedStart, end: appliedEnd })}`;
                          return (
                            <Link
                              key={campaign.campaignId}
                              href={href}
                              className="block rounded-lg border border-[var(--border-soft)] p-4 transition hover:bg-[var(--app-bg)]"
                            >
                              <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                  <p className="break-words text-sm font-semibold text-[var(--text-main)]">
                                    {campaign.campaignName}
                                  </p>
                                  <p className="mt-1 break-all text-[10px] text-[var(--text-muted)]">
                                    {campaign.campaignId}
                                  </p>
                                </div>
                                <span
                                  className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold ${statusClass(campaign.status)}`}
                                >
                                  {label(campaign.status)}
                                </span>
                              </div>
                              <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
                                <div>
                                  <p className="text-[10px] uppercase tracking-wide text-[var(--text-muted)]">
                                    Objective
                                  </p>
                                  <p className="mt-1 text-[var(--text-main)]">
                                    {label(campaign.objective)}
                                  </p>
                                </div>
                                <div>
                                  <p className="text-[10px] uppercase tracking-wide text-[var(--text-muted)]">
                                    Budget
                                  </p>
                                  <p className="mt-1 text-[var(--text-main)]">
                                    {campaign.budget == null
                                      ? "—"
                                      : campaign.budget.toLocaleString()}
                                  </p>
                                </div>
                              </div>
                            </Link>
                          );
                        })
                      ) : (
                        <p className="py-12 text-center text-xs text-[var(--text-muted)]">
                          No campaigns match your search.
                        </p>
                      )}
                    </div>

                    <div className="hidden overflow-x-auto lg:block">
                    <table className="w-full min-w-[680px] text-xs">
                      <thead>
                        <tr className="border-b border-[var(--border-soft)] text-[var(--text-muted)]">
                          <th className="px-3 py-2 text-left">Campaign</th>
                          <th className="px-3 py-2 text-left">Status</th>
                          <th className="px-3 py-2 text-left">Objective</th>
                          <th className="px-3 py-2 text-right">Budget</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filtered.length ? (
                          filtered.map((campaign) => {
                            const href = `/dashboard/ads/tiktok/campaigns/${encodeURIComponent(campaign.campaignId)}?${new URLSearchParams({ clientId, start: appliedStart, end: appliedEnd })}`;
                            return (
                              <tr
                                key={campaign.campaignId}
                                onClick={() => router.push(href)}
                                className="cursor-pointer border-b border-[var(--border-soft)] last:border-0 hover:bg-[var(--app-bg)]"
                              >
                                <td className="px-3 py-3">
                                  <Link
                                    href={href}
                                    className="font-semibold text-black hover:underline"
                                  >
                                    {campaign.campaignName}
                                  </Link>
                                  <p className="mt-0.5 text-[10px] text-[var(--text-muted)]">
                                    {campaign.campaignId}
                                  </p>
                                </td>
                                <td className="px-3 py-3">
                                  <span
                                    className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${statusClass(campaign.status)}`}
                                  >
                                    {label(campaign.status)}
                                  </span>
                                </td>
                                <td className="px-3 py-3 text-[var(--text-main)]">
                                  {label(campaign.objective)}
                                </td>
                                <td className="px-3 py-3 text-right text-[var(--text-main)]">
                                  {campaign.budget == null
                                    ? "—"
                                    : campaign.budget.toLocaleString()}
                                </td>
                              </tr>
                            );
                          })
                        ) : (
                          <tr>
                            <td
                              colSpan={4}
                              className="py-12 text-center text-[var(--text-muted)]"
                            >
                              No campaigns match your search.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                  </>
                )}
              </section>
            </>
          )}
        </div>
      </main>
      {importOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Import TikTok Ads report"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeImport();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[var(--border-soft)] bg-[var(--card-bg)] p-5 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-base font-black text-[var(--text-main)]">
                  {importPreview
                    ? "Review TikTok Ads Report"
                    : "Import TikTok Ads Report"}
                </h2>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  {importPreview
                    ? "Nothing has been imported yet. Check the summary before continuing."
                    : "Choose the CSV or XLSX file exactly as exported from TikTok Ads Manager."}
                </p>
              </div>
              <button
                type="button"
                disabled={previewing || importing}
                onClick={closeImport}
                className="rounded-lg px-2 py-1 text-lg text-[var(--text-muted)] hover:bg-[var(--app-bg)] disabled:opacity-50"
                aria-label="Close import window"
              >
                ×
              </button>
            </div>
            {importError && (
              <div className="mt-4 rounded-lg border border-red-100 bg-red-50 px-3 py-2 text-xs text-red-700">
                {importError}
              </div>
            )}
            {!importPreview ? (
              <>
                <div className="my-5 rounded-xl border border-dashed border-[var(--border-soft)] bg-[var(--app-bg)] p-5">
                  <label className="block text-xs font-bold text-[var(--text-main)]">
                    Report file
                    <input
                      type="file"
                      accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                      disabled={previewing || importing}
                      onChange={(event) => {
                        setImportError("");
                        setImportPreview(null);
                        setReportFile(event.target.files?.[0] || null);
                      }}
                      className="mt-2 block w-full text-xs text-[var(--text-muted)] file:mr-3 file:rounded-lg file:border-0 file:bg-[#FE2C55] file:px-3 file:py-2 file:text-xs file:font-semibold file:text-white"
                    />
                  </label>
                  <p className="mt-3 text-[10px] leading-4 text-[var(--text-muted)]">
                    Required: Date or By Day, Campaign ID, Campaign Name, and at
                    least one supported metric. The review will clearly show
                    missing optional columns before anything is imported.
                  </p>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    disabled={previewing}
                    onClick={closeImport}
                    className="rounded-lg border border-[var(--border-soft)] px-4 py-2 text-xs font-semibold text-[var(--text-main)]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={!reportFile || previewing}
                    onClick={() => void previewReport()}
                    className="rounded-lg bg-[#FE2C55] px-4 py-2 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {previewing ? "Checking file..." : "Review File"}
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="mt-5 rounded-lg bg-[var(--app-bg)] px-4 py-3">
                  <p className="truncate text-xs font-bold text-[var(--text-main)]">
                    {importPreview.fileName}
                  </p>
                  <p className="mt-1 text-[10px] text-[var(--text-muted)]">
                    {importPreview.dateStart && importPreview.dateEnd
                      ? `${importPreview.dateStart} to ${importPreview.dateEnd}`
                      : "No date range detected"}
                  </p>
                </div>

                <div className="my-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {[
                    ["Rows ready", importPreview.rowsReady],
                    ["Rows skipped", importPreview.rowsSkipped],
                    ["Campaigns", importPreview.campaigns],
                    ["Metrics found", importPreview.presentMetrics.length],
                  ].map(([title, value]) => (
                    <div
                      key={String(title)}
                      className="rounded-lg border border-[var(--border-soft)] p-3"
                    >
                      <p className="text-[10px] text-[var(--text-muted)]">
                        {title}
                      </p>
                      <p className="mt-1 text-base font-black text-[var(--text-main)]">
                        {Number(value).toLocaleString()}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <section className="rounded-xl border border-[var(--border-soft)] p-4">
                    <h3 className="text-xs font-black text-[var(--text-main)]">
                      Dashboard breakdowns
                    </h3>
                    <div className="mt-3 space-y-2 text-xs">
                      {[
                        [
                          "Campaigns",
                          importPreview.levels.campaign,
                          importPreview.campaigns,
                        ],
                        [
                          "Ad groups",
                          importPreview.levels.adGroup,
                          importPreview.adGroups,
                        ],
                        [
                          "Individual ads",
                          importPreview.levels.ad,
                          importPreview.ads,
                        ],
                      ].map(([name, available, count]) => (
                        <div
                          key={String(name)}
                          className="flex items-center justify-between gap-3"
                        >
                          <span className="text-[var(--text-main)]">
                            {name}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${available ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}
                          >
                            {available
                              ? `${Number(count).toLocaleString()} found`
                              : "Not available"}
                          </span>
                        </div>
                      ))}
                    </div>
                  </section>

                  <section className="rounded-xl border border-[var(--border-soft)] p-4">
                    <h3 className="text-xs font-black text-[var(--text-main)]">
                      Metric coverage
                    </h3>
                    <p className="mt-2 text-xs text-emerald-700">
                      {importPreview.presentMetrics.join(", ")}
                    </p>
                    {importPreview.missingMetrics.length > 0 && (
                      <p className="mt-2 text-[10px] leading-4 text-amber-700">
                        Missing: {importPreview.missingMetrics.join(", ")}
                      </p>
                    )}
                  </section>
                </div>

                {importPreview.warnings.length > 0 && (
                  <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4">
                    <h3 className="text-xs font-black text-amber-800">
                      Please review
                    </h3>
                    <ul className="mt-2 list-disc space-y-1 pl-4 text-[11px] leading-4 text-amber-800">
                      {importPreview.warnings.map((warning) => (
                        <li key={warning}>{warning}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <p className="mt-4 text-[10px] leading-4 text-[var(--text-muted)]">
                  Re-importing the same campaign, ad group, or ad for the same
                  date updates that saved daily record instead of duplicating
                  it.
                </p>

                <div className="mt-5 flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    disabled={importing}
                    onClick={() => {
                      setImportError("");
                      setReportFile(null);
                      setImportPreview(null);
                    }}
                    className="rounded-lg border border-[var(--border-soft)] px-4 py-2 text-xs font-semibold text-[var(--text-main)]"
                  >
                    Choose Another File
                  </button>
                  <button
                    type="button"
                    disabled={importing}
                    onClick={() => void importReport()}
                    className="rounded-lg bg-[#FE2C55] px-4 py-2 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {importing
                      ? "Importing..."
                      : `Import ${importPreview.rowsReady.toLocaleString()} Rows`}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function Empty({ title, text }: { title: string; text: string }) {
  return (
    <div className="rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] p-8 text-center shadow-sm">
      <h2 className="text-base font-black text-[var(--text-main)]">{title}</h2>
      <p className="mt-2 text-sm text-[var(--text-muted)]">{text}</p>
    </div>
  );
}

export default function TikTokAdsPage() {
  return (
    <Suspense fallback={<AdsSkeleton platform="TikTok Ads" />}>
      <TikTokCampaignList />
    </Suspense>
  );
}
