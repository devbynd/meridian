"use client";

import { fetchAnalytics, invalidateAnalytics } from "@/lib/analytics-request-cache";

export const dynamic = "force-dynamic";

import Sidebar, { useSidebarCollapse } from "@/components/sidebar";
import GoogleAdsViewTabs from "@/components/google-ads-view-tabs";
import AdsSkeleton from "@/components/skeletons/AdsSkeleton";
import { useSession } from "next-auth/react";
import Link from "next/link";
import {
  Activity,
  CircleDollarSign,
  Eye,
  Megaphone,
  Menu,
  MousePointerClick,
  RefreshCw,
  Search,
  Target,
} from "lucide-react";
import { StudioAdsDateRange } from "@/components/studio-ads-date-range";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";

type CampaignRow = {
  campaignId: string;
  campaignName: string;
  status?: string | null;
  channelType?: string | null;
  dailyBudget?: number | null;
  spend: number;
  impressions: number;
  clicks: number;
  conversions: number;
  conversionValue: number;
  ctr: number;
  cpc: number;
  costPerConversion: number;
};

type Summary = {
  spend: number;
  impressions: number;
  clicks: number;
  conversions: number;
  conversionValue: number;
  ctr: number;
  cpc: number;
  costPerConversion: number;
};

const EMPTY_SUMMARY: Summary = {
  spend: 0,
  impressions: 0,
  clicks: 0,
  conversions: 0,
  conversionValue: 0,
  ctr: 0,
  cpc: 0,
  costPerConversion: 0,
};

function formatDateLocal(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function defaultDateRange(days = 30) {
  const end = new Date();
  end.setDate(end.getDate() - 1);
  const start = new Date(end);
  start.setDate(start.getDate() - (days - 1));
  return { start: formatDateLocal(start), end: formatDateLocal(end) };
}

function formatDateTime(value?: string | null) {
  if (!value) return "Never";
  return new Date(value).toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatDisplayDate(value: string) {
  return new Date(`${value}T00:00:00`).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function labelize(value?: string | null) {
  if (!value) return "—";
  return value
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function statusClass(status?: string | null) {
  switch (status?.toUpperCase()) {
    case "ENABLED":
    case "ACTIVE":
      return "border-edge bg-good-wash text-good";
    case "PAUSED":
      return "border-edge bg-warning-wash text-warning";
    case "REMOVED":
      return "border-edge bg-sunken text-muted";
    default:
      return "border-edge bg-canvas text-muted";
  }
}

function GoogleAdsPageContent() {
  const { data: session, status } = useSession();
  const userId = (session?.user as { id?: string } | undefined)?.id;
  const router = useRouter();
  const searchParams = useSearchParams();
  const clientId = searchParams.get("clientId");
  const initialRange = useMemo(() => defaultDateRange(), []);

  const [sidebarCollapsed, setSidebarCollapsed] = useSidebarCollapse();
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [campaigns, setCampaigns] = useState<CampaignRow[]>([]);
  const [summary, setSummary] = useState<Summary>(EMPTY_SUMMARY);
  const [currency, setCurrency] = useState("USD");
  const [connected, setConnected] = useState(false);
  const [accountName, setAccountName] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const requestedStart = searchParams.get("start");
  const requestedEnd = searchParams.get("end");
  const requestedRange = requestedStart && requestedEnd &&
    /^\d{4}-\d{2}-\d{2}$/.test(requestedStart) && /^\d{4}-\d{2}-\d{2}$/.test(requestedEnd)
    ? { start: requestedStart, end: requestedEnd } : null;
  const [startDate, setStartDate] = useState(requestedRange?.start ?? initialRange.start);
  const [endDate, setEndDate] = useState(requestedRange?.end ?? initialRange.end);
  const [appliedStart, setAppliedStart] = useState(requestedRange?.start ?? initialRange.start);
  const [appliedEnd, setAppliedEnd] = useState(requestedRange?.end ?? initialRange.end);
  const [datePreset, setDatePreset] = useState(requestedRange ? "custom" : "allTime");
  const [availableRange, setAvailableRange] = useState<{ start: string; end: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState("");
  const [syncMessage, setSyncMessage] = useState("");

  useEffect(() => {
    if (status === "unauthenticated") router.push("/login");
  }, [status, router]);

  const rangeStart = datePreset === "allTime" ? availableRange?.start ?? appliedStart : appliedStart;
  const rangeEnd = datePreset === "allTime" ? availableRange?.end ?? appliedEnd : appliedEnd;

  const loadCampaigns = useCallback(async () => {
    if (status !== "authenticated" || !clientId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams({ clientId });
      if (datePreset !== "allTime") {
        params.set("start", appliedStart);
        params.set("end", appliedEnd);
      }
      const response = await fetchAnalytics(userId, `/api/google-ads/campaigns?${params.toString()}`);
      const data = await response.json();

      if (!response.ok || data.error) {
        throw new Error(data.error || "Unable to load Google Ads campaigns.");
      }

      setConnected(Boolean(data.connected));
      setCampaigns(data.campaigns || []);
      setSummary(data.summary || EMPTY_SUMMARY);
      setCurrency(data.currency || "USD");
      setAccountName(data.account?.accountName || "");
      setCustomerId(data.account?.customerId || "");
      setLastUpdated(data.lastSyncedAt || null);
      const bounds = data.availableStart && data.availableEnd ? { start: data.availableStart, end: data.availableEnd } : null;
      setAvailableRange(bounds);
      if (datePreset === "allTime" && bounds) {
        setStartDate(bounds.start);
        setEndDate(bounds.end);
      }
    } catch (requestError) {
      setAvailableRange(null);
      setCampaigns([]);
      setSummary(EMPTY_SUMMARY);
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to load Google Ads campaigns.",
      );
    } finally {
      setLoading(false);
    }
  }, [status, userId, clientId, appliedStart, appliedEnd, datePreset]);

  useEffect(() => {
    void loadCampaigns();
  }, [loadCampaigns]);

  const formatCurrency = useCallback(
    (value: number) =>
      new Intl.NumberFormat("en-US", {
        style: "currency",
        currency,
        maximumFractionDigits: 2,
      }).format(Number(value || 0)),
    [currency],
  );

  const applyPreset = (days: number) => {
    const next = defaultDateRange(days);
    setDatePreset(String(days));
    setStartDate(next.start);
    setEndDate(next.end);
    setAppliedStart(next.start);
    setAppliedEnd(next.end);
  };

  const applyAllTime = () => {
    if (!availableRange) return;
    setDatePreset("allTime");
    setStartDate(availableRange.start);
    setEndDate(availableRange.end);
    setAppliedStart(availableRange.start);
    setAppliedEnd(availableRange.end);
  };

  const applyCustomRange = () => {
    if (startDate > endDate) {
      setError("The start date must be before the end date.");
      return;
    }
    setError("");
    setDatePreset("custom");
    setAppliedStart(startDate);
    setAppliedEnd(endDate);
  };

  const handleSync = async () => {
    if (!clientId || !connected) return;

    setSyncing(true);
    setSyncMessage("");

    try {
      const response = await fetch("/api/google-ads/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId,
          start: rangeStart,
          end: rangeEnd,
        }),
      });
      const data = await response.json();

      if (!response.ok || data.error) {
        throw new Error(data.error || "Google Ads sync failed.");
      }

      setSyncMessage(data.message || "Google Ads data synced successfully.");
      setLastUpdated(data.lastSyncedAt || new Date().toISOString());
      invalidateAnalytics(clientId);
      await loadCampaigns();
    } catch (requestError) {
      setSyncMessage(
        requestError instanceof Error
          ? requestError.message
          : "Google Ads sync failed.",
      );
    } finally {
      setSyncing(false);
    }
  };

  const filteredCampaigns = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return campaigns;

    return campaigns.filter((campaign) =>
      [
        campaign.campaignName,
        campaign.campaignId,
        campaign.status,
        campaign.channelType,
      ].some((value) => value?.toLowerCase().includes(query)),
    );
  }, [campaigns, searchQuery]);

  const openCampaign = (campaignId: string) => {
    const params = new URLSearchParams();
    if (clientId) params.set("clientId", clientId);
    params.set("start", rangeStart);
    params.set("end", rangeEnd);
    router.push(
      `/dashboard/ads/google/${encodeURIComponent(campaignId)}?${params.toString()}`,
    );
  };

  const activeCampaigns = campaigns.filter(
    (campaign) =>
      campaign.status?.toUpperCase() === "ENABLED" ||
      campaign.status?.toUpperCase() === "ACTIVE",
  ).length;

  if (status === "loading") return <AdsSkeleton platform="Google Ads" />;

  const viewTabs = (
    <GoogleAdsViewTabs active="campaigns" clientId={clientId} compact />
  );
  const dateToolbar =
    clientId && (connected || loading) ? (
      <StudioAdsDateRange
        label={
          datePreset === "allTime"
            ? "All time"
            : datePreset === "custom"
              ? "Custom dates"
              : `Last ${datePreset} days`
        }
        rangeDescription={`${formatDisplayDate(rangeStart)} to ${formatDisplayDate(rangeEnd)}`}
        start={startDate}
        end={endDate}
        onStartChange={(date) => {
          setStartDate(date);
        }}
        onEndChange={(date) => {
          setEndDate(date);
        }}
      >
        {[7, 30, 90].map((days) => (
          <button
            key={days}
            type="button"
            onClick={() => applyPreset(days)}
            aria-pressed={datePreset === String(days)}
            className="studio-secondary min-h-8 px-2.5 py-1 text-xs"
          >
            {days} days
          </button>
        ))}
        <button
          type="button"
          disabled={!availableRange || loading}
          onClick={applyAllTime}
          aria-pressed={datePreset === "allTime"}
          className="studio-secondary min-h-8 px-2.5 py-1 text-xs"
        >
          All time
        </button>
        <button
          type="button"
          onClick={applyCustomRange}
          className="studio-primary min-h-8 px-3 py-1 text-xs"
        >
          Apply
        </button>
        <p className="w-full text-xs text-muted">
          {availableRange
            ? `Oldest saved data ${formatDisplayDate(availableRange.start)}. All time shows saved data.`
            : "No saved campaign data available yet."}
        </p>
      </StudioAdsDateRange>
    ) : null;

  return (
    <div className="flex min-h-screen min-w-0 bg-canvas">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed((previous) => !previous)}
        mobileOpen={mobileSidebarOpen}
        onMobileClose={() => setMobileSidebarOpen(false)}
        headerTabs={viewTabs}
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
          <div className="studio-compact-toolbar">
            {viewTabs}
            {dateToolbar}
          </div>
          <header className="studio-analytics-heading">
            <div className="min-w-0">
              <h1 className="studio-heading">Google Ads</h1>
              {clientId && (connected || loading) && (
                <>
                  <p className="mt-1.5 text-sm text-muted">
                    <span className="font-medium text-ink">
                      {accountName || "Google Ads account"}
                    </span>
                    {" · "}Customer ID {customerId || "—"}
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    <time dateTime={rangeStart}>
                      {formatDisplayDate(rangeStart)}
                    </time>
                    {" – "}
                    <time dateTime={rangeEnd}>
                      {formatDisplayDate(rangeEnd)}
                    </time>
                  </p>
                </>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <p className="text-xs text-muted">
                Last Google Ads sync{" "}
                {lastUpdated ? (
                  <time dateTime={lastUpdated} className="font-medium text-ink">
                    {formatDateTime(lastUpdated)}
                  </time>
                ) : (
                  formatDateTime(lastUpdated)
                )}
              </p>
              <button
                type="button"
                onClick={handleSync}
                disabled={syncing || !clientId || !connected}
                className="studio-primary"
              >
                <RefreshCw
                  size={15}
                  className={syncing ? "motion-safe:animate-spin" : undefined}
                />
                {syncing ? "Syncing…" : "Sync now"}
              </button>
            </div>
          </header>

          {syncMessage && (
            <p
              role="status"
              className={`studio-analytics-notice ${
                syncMessage.toLowerCase().includes("failed") ||
                syncMessage.toLowerCase().includes("error") ||
                syncMessage.toLowerCase().includes("not configured")
                  ? "bg-accent-wash text-accent-ink"
                  : "bg-info-wash text-info"
              }`}
            >
              {syncMessage}
            </p>
          )}

          {!clientId ? (
            <div className="studio-tile studio-analytics-panel p-8 text-center">
              <h2 className="mb-2 text-lg font-semibold">No client selected</h2>
              <p className="text-sm text-muted">
                Select a workspace from the top bar to view Google Ads data.
              </p>
            </div>
          ) : !connected && !loading ? (
            <div className="studio-tile studio-analytics-panel p-8 text-center">
              <h2 className="mb-2 text-lg font-semibold">Connect Google Ads</h2>
              <p className="mb-5 text-sm text-muted">
                Add the client’s Google Ads Customer ID to sync their campaigns.
              </p>
              <Link
                href={`/dashboard/connections?clientId=${encodeURIComponent(clientId)}`}
                className="studio-primary"
              >
                Add Google Ads account
              </Link>
            </div>
          ) : (
            <>
              <section
                className="grid min-w-0 grid-cols-1 gap-3 min-[400px]:grid-cols-2 md:grid-cols-3 md:gap-4"
                aria-label="Campaign metrics"
              >
                {(
                  [
                    ["Campaigns", campaigns.length.toLocaleString(), Megaphone],
                    ["Active", activeCampaigns.toLocaleString(), Activity],
                    ["Spend", formatCurrency(summary.spend), CircleDollarSign],
                    ["Impressions", summary.impressions.toLocaleString(), Eye],
                    [
                      "Clicks",
                      summary.clicks.toLocaleString(),
                      MousePointerClick,
                    ],
                    [
                      "Conversions",
                      summary.conversions.toLocaleString(),
                      Target,
                    ],
                  ] as const
                ).map(([label, value, Icon]) => (
                  <div
                    key={label}
                    className="studio-tile studio-overview-metric studio-analytics-metric"
                  >
                    <h2>
                      <Icon size={16} />
                      {label}
                    </h2>
                    <strong>{value}</strong>
                  </div>
                ))}
              </section>

              {error && (
                <p
                  role="alert"
                  className="studio-analytics-notice bg-accent-wash text-accent-ink"
                >
                  {error}
                </p>
              )}

              <section
                className="studio-tile studio-analytics-panel min-w-0 p-4 sm:p-5"
                aria-labelledby="google-campaigns-title"
              >
                <header className="studio-overview-card-header mb-4">
                  <div>
                    <h2 id="google-campaigns-title">
                      <Megaphone size={17} />
                      All campaigns
                    </h2>
                    <p className="mt-1.5 text-xs text-muted" aria-live="polite">
                      {searchQuery.trim()
                        ? `${filteredCampaigns.length} of ${campaigns.length}`
                        : filteredCampaigns.length}{" "}
                      campaign{filteredCampaigns.length === 1 ? "" : "s"}
                    </p>
                  </div>
                  <div className="relative w-full sm:max-w-xs">
                    <Search
                      aria-hidden="true"
                      size={16}
                      className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                    />
                    <input
                      aria-label="Search campaigns"
                      id="google-campaign-search"
                      type="search"
                      value={searchQuery}
                      onChange={(event) => setSearchQuery(event.target.value)}
                      placeholder="Name, ID, status, or type"
                      className="studio-field min-h-10 border-edge pl-9"
                    />
                  </div>
                </header>

                {loading ? (
                  <p
                    role="status"
                    className="py-12 text-center text-sm text-muted"
                  >
                    Loading campaigns…
                  </p>
                ) : (
                  <>
                    <div className="space-y-3 sm:hidden">
                      {filteredCampaigns.length ? (
                        filteredCampaigns.map((campaign) => (
                          <button
                            key={campaign.campaignId}
                            type="button"
                            onClick={() => openCampaign(campaign.campaignId)}
                            className="w-full rounded-xl border border-edge bg-canvas p-4 text-left transition hover:bg-sunken"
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
                                className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold ${statusClass(
                                  campaign.status,
                                )}`}
                              >
                                {labelize(campaign.status)}
                              </span>
                            </div>

                            <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-xs">
                              <div>
                                <p className="text-[10px] uppercase tracking-wide text-muted">
                                  Type
                                </p>
                                <p className="mt-1 text-ink">
                                  {labelize(campaign.channelType)}
                                </p>
                              </div>
                              <div>
                                <p className="text-[10px] uppercase tracking-wide text-muted">
                                  Budget
                                </p>
                                <p className="mt-1 text-ink">
                                  {campaign.dailyBudget == null
                                    ? "—"
                                    : formatCurrency(campaign.dailyBudget)}
                                </p>
                              </div>
                              <div>
                                <p className="text-[10px] uppercase tracking-wide text-muted">
                                  Spend
                                </p>
                                <p className="mt-1 text-ink">
                                  {formatCurrency(campaign.spend)}
                                </p>
                              </div>
                              <div>
                                <p className="text-[10px] uppercase tracking-wide text-muted">
                                  Conversions
                                </p>
                                <p className="mt-1 text-ink">
                                  {campaign.conversions.toLocaleString()}
                                </p>
                              </div>
                            </div>
                          </button>
                        ))
                      ) : (
                        <p className="py-12 text-center text-xs text-muted">
                          No Google Ads data for this date range. Click Sync Now
                          to fetch it.
                        </p>
                      )}
                    </div>

                    <div className="hidden max-w-full overflow-x-auto overscroll-x-contain pb-1 sm:block">
                      <table className="studio-analytics-table w-full min-w-[1040px] table-fixed text-sm">
                        <thead>
                          <tr className="border-b border-edge text-xs text-muted">
                            <th className="w-[28%] py-2 pr-4 text-left font-semibold">
                              Campaign
                            </th>
                            <th className="w-[9%] px-3 py-2 text-left font-semibold">
                              Status
                            </th>
                            <th className="w-[8%] px-3 py-2 text-left font-semibold">
                              Type
                            </th>
                            <th className="px-3 py-2 text-right font-semibold">
                              Budget
                            </th>
                            <th className="px-3 py-2 text-right font-semibold">
                              Spend
                            </th>
                            <th className="px-3 py-2 text-right font-semibold">
                              Impressions
                            </th>
                            <th className="px-3 py-2 text-right font-semibold">
                              Clicks
                            </th>
                            <th className="px-3 py-2 text-right font-semibold">
                              CTR
                            </th>
                            <th className="px-3 py-2 text-right font-semibold">
                              CPC
                            </th>
                            <th className="py-2 pl-3 text-right font-semibold">
                              Conversions
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredCampaigns.length ? (
                            filteredCampaigns.map((campaign) => (
                              <tr
                                key={campaign.campaignId}
                                onClick={() =>
                                  openCampaign(campaign.campaignId)
                                }
                                role="button"
                                tabIndex={0}
                                onKeyDown={(event) => {
                                  if (
                                    event.key === "Enter" ||
                                    event.key === " "
                                  ) {
                                    event.preventDefault();
                                    openCampaign(campaign.campaignId);
                                  }
                                }}
                                className="cursor-pointer border-b border-edge last:border-0 focus-visible:bg-sunken focus-visible:outline-none"
                              >
                                <td className="max-w-[300px] py-3 pr-4 font-semibold text-ink">
                                  <span className="block truncate">
                                    {campaign.campaignName}
                                  </span>
                                  <span className="mt-0.5 block truncate text-[10px] font-normal text-muted">
                                    {campaign.campaignId}
                                  </span>
                                </td>
                                <td className="px-3 py-3">
                                  <span
                                    className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold ${statusClass(
                                      campaign.status,
                                    )}`}
                                  >
                                    {labelize(campaign.status)}
                                  </span>
                                </td>
                                <td className="px-3 py-3 text-xs text-muted">
                                  {labelize(campaign.channelType)}
                                </td>
                                <td className="px-3 py-3 text-right text-ink">
                                  {campaign.dailyBudget == null
                                    ? "—"
                                    : formatCurrency(campaign.dailyBudget)}
                                </td>
                                <td className="px-3 py-3 text-right text-ink">
                                  {formatCurrency(campaign.spend)}
                                </td>
                                <td className="px-3 py-3 text-right text-ink">
                                  {campaign.impressions.toLocaleString()}
                                </td>
                                <td className="px-3 py-3 text-right text-ink">
                                  {campaign.clicks.toLocaleString()}
                                </td>
                                <td className="px-3 py-3 text-right text-ink">
                                  {campaign.ctr.toFixed(2)}%
                                </td>
                                <td className="px-3 py-3 text-right text-ink">
                                  {formatCurrency(campaign.cpc)}
                                </td>
                                <td className="py-3 pl-3 text-right text-ink">
                                  {campaign.conversions.toLocaleString()}
                                </td>
                              </tr>
                            ))
                          ) : (
                            <tr>
                              <td
                                colSpan={10}
                                className="py-12 text-center text-xs text-muted"
                              >
                                No Google Ads data for this date range. Click
                                Sync Now to fetch it.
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

export default function GoogleAdsPage() {
  return (
    <Suspense fallback={<AdsSkeleton platform="Google Ads" />}>
      <GoogleAdsPageContent />
    </Suspense>
  );
}
