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
type DatePreset = "last7" | "last30" | "last90" | "allTime" | "custom";

type Summary = { spend: number; impressions: number; clicks: number; conversions: number };
const EMPTY_SUMMARY: Summary = { spend: 0, impressions: 0, clicks: 0, conversions: 0 };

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
  const [summary, setSummary] = useState<Summary>(EMPTY_SUMMARY);
  const [currency, setCurrency] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [availableStart, setAvailableStart] = useState<string | null>(null);
  const [availableEnd, setAvailableEnd] = useState<string | null>(null);
  const [start, setStart] = useState(initialStart);
  const [end, setEnd] = useState(initialEnd);
  const [appliedStart, setAppliedStart] = useState(initialStart);
  const [appliedEnd, setAppliedEnd] = useState(initialEnd);
  const [datePreset, setDatePreset] = useState<DatePreset>(
    searchParams.get("start") && searchParams.get("end") ? "custom" : "allTime",
  );
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState("");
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
      if (datePreset === "allTime") params.set("allTime", "1");
      const response = await fetch(`/api/tiktok-ads/campaigns?${params}`, {
        cache: "no-store",
      });
      const data = await response.json();
      if (!response.ok || data.error)
        throw new Error(data.error || "Unable to load TikTok campaigns.");
      setConnected(Boolean(data.connected));
      setCampaigns(data.campaigns || []);
      setSummary(data.summary || EMPTY_SUMMARY);
      setCurrency(data.currency || null);
      setLastUpdated(data.lastSyncedAt || null);
      setAvailableStart(data.availableStart || null);
      setAvailableEnd(data.availableEnd || null);
      if (datePreset === "allTime" && data.availableStart && data.availableEnd) {
        setStart(data.availableStart);
        setEnd(data.availableEnd);
        setAppliedStart(data.availableStart);
        setAppliedEnd(data.availableEnd);
      }
    } catch (requestError) {
      setCampaigns([]);
      setSummary(EMPTY_SUMMARY);
      setCurrency(null);
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to load TikTok campaigns.",
      );
    } finally {
      setLoading(false);
    }
  }, [status, clientId, appliedStart, appliedEnd, datePreset]);
  useEffect(() => {
    void load();
  }, [load]);

  const syncNow = async () => {
    if (!clientId || syncing) return;
    setSyncing(true);
    setSyncMessage("");
    setError("");
    try {
      const response = await fetch("/api/tiktok-ads/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientId }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "TikTok Ads sync failed.");
      setSyncMessage("TikTok Ads synced for the last 30 completed days.");
      await load();
    } catch (syncError) {
      setError(syncError instanceof Error ? syncError.message : "TikTok Ads sync failed.");
    } finally {
      setSyncing(false);
    }
  };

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
    if (preset === "last90") nextStart.setDate(nextStart.getDate() - 89);
    const nextStartValue = dateString(nextStart);
    const nextEndValue = dateString(nextEnd);
    setStart(nextStartValue);
    setEnd(nextEndValue);
    setAppliedStart(nextStartValue);
    setAppliedEnd(nextEndValue);
    setDatePreset(preset);
    updateUrl(nextStartValue, nextEndValue);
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

  const activeCampaigns = campaigns.filter((campaign) => ["ENABLE", "ACTIVE"].includes(campaign.status?.toUpperCase() || "")).length;
  const formattedSpend = currency
    ? new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 2 }).format(summary.spend)
    : `${Number(summary.spend || 0).toLocaleString("en-US", { maximumFractionDigits: 2 })} (currency unavailable)`;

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
            <button
              type="button"
              onClick={() => void syncNow()}
              disabled={!clientId || !connected || syncing}
              className="w-full rounded-full bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[var(--primary-hover)] disabled:opacity-50 sm:w-auto sm:py-1.5"
            >
              {syncing ? "Syncing..." : "Sync Now"}
            </button>
          </header>
          {syncMessage && (
            <div role="status" className="mb-4 rounded-lg border border-emerald-100 bg-emerald-50 px-4 py-3 text-xs text-emerald-700">
              {syncMessage}
            </div>
          )}
          {error && (
            <div className="mb-4 rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-xs text-red-700">
              {error}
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
                Connect a TikTok Ads account to view campaign performance.
              </p>
              <Link href={`/dashboard/connections?${new URLSearchParams({ clientId })}`} className="inline-block rounded-full bg-[#FE2C55] px-4 py-2 text-xs font-semibold text-white">
                Connect TikTok Ads
              </Link>
            </div>
          ) : (
            <>
              <section className="mb-4 rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] p-4 shadow-sm sm:p-5">
                <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
                  <p className="text-xs font-semibold text-[var(--text-main)]">TikTok Ads Account</p>
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                    <div className="flex w-full gap-1 rounded-lg bg-[var(--app-bg)] p-1 sm:w-auto">
                      {([["last7", "7D"], ["last30", "30D"], ["last90", "90D"], ["allTime", "All time"]] as const).map(([preset, text]) => (
                        <button key={preset} type="button" disabled={preset === "allTime" && !availableStart} onClick={() => applyPreset(preset)} className={`flex-1 rounded-md px-3 py-1.5 text-xs font-semibold transition sm:flex-none ${datePreset === preset ? "bg-[var(--card-bg)] text-[var(--text-main)] shadow-sm" : "text-[var(--text-muted)]"} disabled:cursor-not-allowed disabled:opacity-50`}>{text}</button>
                      ))}
                    </div>
                    <div className="grid w-full grid-cols-1 items-end gap-2 sm:w-auto sm:grid-cols-[auto_auto_auto]">
                      <label className="text-[10px] font-semibold text-[var(--text-muted)]">Start
                        <input type="date" value={start} onChange={(event) => setStart(event.target.value)} className="mt-1 block w-full rounded-lg border border-[var(--border-soft)] bg-[var(--app-bg)] px-3 py-2 text-xs text-[var(--text-main)] sm:w-auto" />
                      </label>
                      <label className="text-[10px] font-semibold text-[var(--text-muted)]">End
                        <input type="date" value={end} onChange={(event) => setEnd(event.target.value)} className="mt-1 block w-full rounded-lg border border-[var(--border-soft)] bg-[var(--app-bg)] px-3 py-2 text-xs text-[var(--text-main)] sm:w-auto" />
                      </label>
                      <button type="button" onClick={applyDates} className="w-full rounded-full border border-[var(--border-soft)] px-4 py-2 text-xs font-semibold text-[var(--text-main)] hover:bg-[var(--app-bg)] sm:w-auto">Apply</button>
                    </div>
                  </div>
                </div>
              </section>

              <section className="mb-4 grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                {[
                  ["Campaigns", campaigns.length.toLocaleString()],
                  ["Active", activeCampaigns.toLocaleString()],
                  ["Spend", formattedSpend],
                  ["Impressions", Number(summary.impressions || 0).toLocaleString()],
                  ["Clicks", Number(summary.clicks || 0).toLocaleString()],
                  ["Conversions", Number(summary.conversions || 0).toLocaleString()],
                ].map(([title, value]) => (
                  <div key={title} className="min-w-0 overflow-hidden rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] p-4 shadow-sm">
                    <p className="text-[10px] font-semibold text-[var(--text-muted)]">{title}</p>
                    <p className="mt-1 break-words text-lg font-black leading-tight text-[var(--text-main)]">{value}</p>
                  </div>
                ))}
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
                      All Campaigns
                    </h2>
                    <p className="mt-1 text-xs text-[var(--text-muted)]">
                      Performance from {displayDate(appliedStart)} to {displayDate(appliedEnd)}.
                    </p>
                    <p className="mt-1 text-xs text-[var(--text-muted)]">
                      Note: Results depend on the data synced for this period.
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
