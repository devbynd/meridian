"use client";

import { fetchAnalytics, invalidateAnalytics } from "@/lib/analytics-request-cache";

export const dynamic = "force-dynamic";

import Sidebar, { useSidebarCollapse } from "@/components/sidebar";
import AdsSkeleton from "@/components/skeletons/AdsSkeleton";
import { StudioAdsDateRange } from "@/components/studio-ads-date-range";
import {
  Activity,
  ArrowUpRight,
  CircleDollarSign,
  Eye,
  Megaphone,
  Menu,
  MousePointerClick,
  RefreshCw,
  Search,
  Target,
} from "lucide-react";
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
const DATE_PRESETS = [
  ["last7", "Last 7 days"],
  ["last30", "Last 30 days"],
  ["last90", "Last 90 days"],
  ["allTime", "All time"],
] as const;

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
    ? "border-edge bg-good-wash text-good"
    : "border-edge bg-warning-wash text-warning";
}

function TikTokCampaignList() {
  const { data: session, status } = useSession();
  const userId = (session?.user as { id?: string } | undefined)?.id;
  const router = useRouter();
  const searchParams = useSearchParams();
  const clientId = searchParams.get("clientId") || "";
  const defaults = useMemo(reportRange, []);
  const initialStart = searchParams.get("start") || defaults.start;
  const initialEnd = searchParams.get("end") || defaults.end;
  const [collapsed, setCollapsed] = useSidebarCollapse();
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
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
      const response = await fetchAnalytics(userId, `/api/tiktok-ads/campaigns?${params}`);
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
  }, [status, userId, clientId, appliedStart, appliedEnd, datePreset]);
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
      invalidateAnalytics(clientId);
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

  const dateDescription = `${displayDate(appliedStart)} to ${displayDate(appliedEnd)}`;
  const dateToolbar = clientId && connected ? (
    <StudioAdsDateRange
      label={DATE_PRESETS.find(([key]) => key === datePreset)?.[1] ?? "Custom dates"}
      rangeDescription={dateDescription}
      start={start}
      end={end}
      onStartChange={setStart}
      onEndChange={setEnd}
    >
      {DATE_PRESETS.map(([preset, label]) => (
        <button
          key={preset}
          type="button"
          disabled={preset === "allTime" && (!availableStart || !availableEnd)}
          onClick={() => applyPreset(preset)}
          aria-pressed={datePreset === preset}
          className="studio-secondary min-h-8 px-2.5 py-1 text-xs"
        >
          {label}
        </button>
      ))}
      <button
        type="button"
        onClick={applyDates}
        className="studio-primary min-h-8 px-3 py-1 text-xs"
      >
        Apply
      </button>
    </StudioAdsDateRange>
  ) : null;
  const emptyCampaigns = campaigns.length
    ? "No campaigns match your search."
    : "No campaigns available for this date range.";

  return (
    <div className="flex min-h-screen min-w-0 bg-canvas">
      <Sidebar
        collapsed={collapsed}
        onToggle={() => setCollapsed((value) => !value)}
        mobileOpen={mobileSidebarOpen}
        onMobileClose={() => setMobileSidebarOpen(false)}
        headerActions={dateToolbar}
      />
      <main className="min-w-0 flex-1">
        <div className="studio-page studio-analytics-page">
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(true)}
            aria-label="Open navigation"
            className="studio-menu-trigger min-[1201px]:hidden"
          >
            <Menu size={18} />
          </button>
          {dateToolbar && (
            <div className="studio-compact-toolbar">{dateToolbar}</div>
          )}
          <header className="studio-analytics-heading">
            <div className="min-w-0">
              <h1 className="studio-heading">TikTok Ads</h1>
              {clientId && connected && (
                <p className="mt-1.5 text-sm text-muted">
                  <time dateTime={appliedStart}>{displayDate(appliedStart)}</time>
                  {" to "}
                  <time dateTime={appliedEnd}>{displayDate(appliedEnd)}</time>
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {lastUpdated && connected && (
                <p className="text-xs text-muted">
                  Last ads sync{" "}
                  <time dateTime={lastUpdated} className="font-medium text-ink">
                    {new Date(lastUpdated).toLocaleString()}
                  </time>
                </p>
              )}
              <button
                type="button"
                onClick={() => void syncNow()}
                disabled={!clientId || !connected || syncing}
                className="studio-primary"
              >
                <RefreshCw
                  size={15}
                  className={syncing ? "motion-safe:animate-spin" : undefined}
                />
                {syncing ? "Syncing..." : "Sync now"}
              </button>
            </div>
          </header>
          {syncMessage && (
            <p role="status" className="studio-analytics-notice bg-info-wash text-info">
              {syncMessage}
            </p>
          )}
          {error && (
            <p role="alert" className="studio-analytics-notice bg-accent-wash text-accent-ink">
              {error}
            </p>
          )}
          {!clientId ? (
            <Empty
              title="No client selected"
              text="Select a workspace from the top bar to view TikTok Ads campaigns."
            />
          ) : !connected && !loading ? (
            <div className="studio-tile studio-analytics-panel p-8 text-center">
              <h2 className="text-lg font-black text-ink">
                No TikTok Ads data yet
              </h2>
              <p className="mx-auto my-3 max-w-xl text-sm text-muted">
                Connect a TikTok Ads account to view campaign performance.
              </p>
              <Link href={`/dashboard/connections?${new URLSearchParams({ clientId })}`} className="studio-primary">
                <ArrowUpRight size={15} />
                Connect TikTok Ads
              </Link>
            </div>
          ) : (
            <>
              <section
                aria-label="Campaign metrics"
                className="grid min-w-0 grid-cols-1 gap-3 min-[400px]:grid-cols-2 md:grid-cols-3 md:gap-4"
              >
                {([
                  ["Campaigns", campaigns.length.toLocaleString(), Megaphone],
                  ["Active", activeCampaigns.toLocaleString(), Activity],
                  ["Spend", formattedSpend, CircleDollarSign],
                  ["Impressions", Number(summary.impressions || 0).toLocaleString(), Eye],
                  ["Clicks", Number(summary.clicks || 0).toLocaleString(), MousePointerClick],
                  ["Conversions", Number(summary.conversions || 0).toLocaleString(), Target],
                ] as const).map(([label, value, Icon]) => (
                  <article key={label} className="studio-tile studio-overview-metric studio-analytics-metric">
                    <h2>
                      <Icon size={16} />
                      {label}
                    </h2>
                    <strong>{value}</strong>
                  </article>
                ))}
              </section>
              <section
                aria-labelledby="tiktok-campaigns-title"
                className="studio-tile studio-analytics-panel min-w-0 p-4 sm:p-5"
              >
                <header className="studio-overview-card-header mb-4">
                  <div>
                    <h2 id="tiktok-campaigns-title">
                      <Megaphone size={17} />
                      All campaigns
                    </h2>
                    <p className="mt-1.5 text-xs text-muted" aria-live="polite">
                      {query.trim() ? `${filtered.length} of ${campaigns.length}` : filtered.length}{" "}
                      {campaigns.length === 1 ? "campaign" : "campaigns"}. Results reflect synced data.
                    </p>
                  </div>
                  <div className="relative w-full sm:max-w-xs">
                    <Search
                      aria-hidden="true"
                      size={16}
                      className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted"
                    />
                    <input
                      aria-label="Search campaigns"
                      id="tiktok-campaign-search"
                      type="search"
                      value={query}
                      onChange={(event) => setQuery(event.target.value)}
                      placeholder="Search campaigns"
                      className="studio-field min-h-10 border-edge pl-9"
                    />
                  </div>
                </header>
                {loading ? (
                  <p role="status" className="py-12 text-center text-sm text-muted">Loading campaigns?</p>
                ) : (
                  <>
                    <div className="space-y-3 sm:hidden">
                      {filtered.length ? (
                        filtered.map((campaign) => {
                          const href = `/dashboard/ads/tiktok/campaigns/${encodeURIComponent(campaign.campaignId)}?${new URLSearchParams({ clientId, start: appliedStart, end: appliedEnd })}`;
                          return (
                            <Link
                              key={campaign.campaignId}
                              href={href}
                              className="block rounded-xl border border-edge bg-canvas p-4 transition-colors hover:bg-sunken"
                            >
                              <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                  <p className="break-words text-sm font-semibold text-ink">
                                    {campaign.campaignName}
                                  </p>
                                  <p className="mt-1 break-all text-[10px] text-muted">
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
                                  <p className="text-[10px] uppercase tracking-wide text-muted">
                                    Objective
                                  </p>
                                  <p className="mt-1 text-ink">
                                    {label(campaign.objective)}
                                  </p>
                                </div>
                                <div>
                                  <p className="text-[10px] uppercase tracking-wide text-muted">
                                    Budget
                                  </p>
                                  <p className="mt-1 text-ink">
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
                        <p className="py-12 text-center text-xs text-muted">
                          {emptyCampaigns}
                        </p>
                      )}
                    </div>

                    <div className="hidden max-w-full overflow-x-auto overscroll-x-contain pb-1 sm:block">
                      <table className="studio-analytics-table w-full min-w-[620px] text-sm">
                        <thead>
                          <tr className="border-b border-edge text-xs text-muted">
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
                                  onClick={(event) => {
                                    if (!(event.target as HTMLElement).closest("a")) {
                                      router.push(href);
                                    }
                                  }}
                                  className="cursor-pointer border-b border-edge last:border-0 hover:bg-canvas"
                                >
                                  <td className="px-3 py-3">
                                    <Link
                                      href={href}
                                      className="font-semibold text-ink hover:underline"
                                    >
                                      {campaign.campaignName}
                                    </Link>
                                    <p className="mt-0.5 text-[10px] text-muted">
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
                                  <td className="px-3 py-3 text-ink">
                                    {label(campaign.objective)}
                                  </td>
                                  <td className="px-3 py-3 text-right text-ink">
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
                                className="py-12 text-center text-muted"
                              >
                                {emptyCampaigns}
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
    <div className="studio-tile studio-analytics-panel p-8 text-center">
      <h2 className="text-base font-black text-ink">{title}</h2>
      <p className="mt-2 text-sm text-muted">{text}</p>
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
