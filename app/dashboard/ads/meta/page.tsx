"use client";

import { fetchAnalytics, invalidateAnalytics } from "@/lib/analytics-request-cache";

export const dynamic = "force-dynamic";

import Sidebar, { useSidebarCollapse } from "@/components/sidebar";
import AdsSkeleton from "@/components/skeletons/AdsSkeleton";
import { useSession } from "next-auth/react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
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

type CampaignRow = {
  campaignId: string;
  campaignName: string;
  status?: string;
  objective?: string;
  spend: number;
  reach: number;
  impressions: number;
  clicks: number;
  ctr: number;
  cpc: number;
};

type Summary = {
  spend: number;
  impressions: number;
  clicks: number;
  results: number;
};

const EMPTY_SUMMARY: Summary = { spend: 0, impressions: 0, clicks: 0, results: 0 };

function formatDateLocal(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function defaultDateRange(days = 30) {
  const end = new Date();
  end.setDate(end.getDate() - 1);
  const start = new Date(end);
  start.setDate(start.getDate() - (days - 1));
  return { start: formatDateLocal(start), end: formatDateLocal(end) };
}

function formatDate(value: string) {
  return new Date(`${value}T00:00:00`).toLocaleDateString("en-US", {
    year: "numeric", month: "long", day: "numeric",
  });
}

function formatDisplayDateTime(dateString: string) {
  return new Date(dateString).toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function statusClass(status?: string) {
  switch (status?.toUpperCase()) {
    case "ACTIVE":
      return "bg-good-wash text-good border-edge";
    case "PAUSED":
      return "bg-warning-wash text-warning border-edge";
    case "ARCHIVED":
    case "DELETED":
      return "bg-sunken text-muted border-edge";
    default:
      return "bg-canvas text-muted border-edge";
  }
}

function AdsPageContent() {
  const { data: session, status } = useSession();
  const userId = (session?.user as { id?: string } | undefined)?.id;
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const clientId = searchParams.get("clientId");
  const initialRange = useMemo(() => defaultDateRange(), []);

  const [sidebarCollapsed, setSidebarCollapsed] = useSidebarCollapse();
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [campaigns, setCampaigns] = useState<CampaignRow[]>([]);
  const [summary, setSummary] = useState<Summary>(EMPTY_SUMMARY);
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
  const [searchQuery, setSearchQuery] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState("");
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);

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

      const response = await fetchAnalytics(userId, `/api/meta/ads-breakdown?${params.toString()}`);
      const data = await response.json();

      if (!response.ok || data.error) {
        throw new Error(data.error || "Unable to load campaign data.");
      }

      setCampaigns(data.campaignBreakdown || []);
      setSummary(data.summary || EMPTY_SUMMARY);
      setCurrency(data.currency || "USD");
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
          : "Unable to load campaign data.",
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

  const handleSync = async () => {
    if (!clientId) return;

    setSyncing(true);
    setSyncMessage("");

    try {
      const response = await fetch("/api/meta/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId,
          platform: "ads",
          start: rangeStart,
          end: rangeEnd,
        }),
      });
      const data = await response.json();

      if (!response.ok || data.error) {
        throw new Error(data.error || "Sync failed. Please try again.");
      }

      setSyncMessage(data.message || "Ads data synced successfully.");
      setLastUpdated(data.lastSyncedAt || new Date().toISOString());
      invalidateAnalytics(clientId);
      await loadCampaigns();
    } catch (requestError) {
      setSyncMessage(
        requestError instanceof Error
          ? requestError.message
          : "Sync failed. Please try again.",
      );
    } finally {
      setSyncing(false);
    }
  };

  const openCampaign = (campaignId: string) => {
    const params = new URLSearchParams({ clientId: clientId || "", start: rangeStart, end: rangeEnd });

    router.push(
      `${pathname}/${encodeURIComponent(campaignId)}?${params.toString()}`,
    );
  };

  const applyPreset = (days: number) => {
    const range = defaultDateRange(days);
    setDatePreset(String(days));
    setStartDate(range.start);
    setEndDate(range.end);
    setAppliedStart(range.start);
    setAppliedEnd(range.end);
    setError("");
  };

  const applyAllTime = () => {
    if (!availableRange) return;
    setDatePreset("allTime");
    setStartDate(availableRange.start);
    setEndDate(availableRange.end);
    setAppliedStart(availableRange.start);
    setAppliedEnd(availableRange.end);
    setError("");
  };

  const applyCustomRange = () => {
    if (!startDate || !endDate || startDate > endDate) {
      setError("Enter a valid start and end date.");
      return;
    }
    setError("");
    setDatePreset("custom");
    setAppliedStart(startDate);
    setAppliedEnd(endDate);
  };

  const activeCampaigns = campaigns.filter((campaign) => campaign.status?.toUpperCase() === "ACTIVE").length;

  const filteredCampaigns = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    if (!query) return campaigns;

    return campaigns.filter((campaign) =>
      [
        campaign.campaignName,
        campaign.campaignId,
        campaign.status,
        campaign.objective,
      ].some((value) => value?.toLowerCase().includes(query)),
    );
  }, [campaigns, searchQuery]);

  if (status === "loading") return <AdsSkeleton platform="Meta Ads" />;

  const dateToolbar = clientId ? (
    <StudioAdsDateRange
      label={
        datePreset === "allTime"
          ? "All time"
          : datePreset === "custom"
            ? "Custom dates"
            : `Last ${datePreset} days`
      }
      rangeDescription={`${formatDate(rangeStart)} to ${formatDate(rangeEnd)}`}
      start={startDate}
      end={endDate}
      onStartChange={(value) => {
        setStartDate(value);
        setDatePreset("custom");
      }}
      onEndChange={(value) => {
        setEndDate(value);
        setDatePreset("custom");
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
          ? `Oldest saved data ${formatDate(availableRange.start)}. All time shows saved data.`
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
              <h1 className="studio-heading">Meta Ads</h1>
              {clientId && (
                <p className="mt-1.5 text-sm text-muted">
                  <time dateTime={rangeStart}>
                    {formatDate(rangeStart)}
                  </time>
                  {" – "}
                  <time dateTime={rangeEnd}>{formatDate(rangeEnd)}</time>
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <p className="text-xs text-muted">
                {lastUpdated ? (
                  <>
                    Last ads sync{" "}
                    <time
                      dateTime={lastUpdated}
                      className="font-medium text-ink"
                    >
                      {formatDisplayDateTime(lastUpdated)}
                    </time>
                  </>
                ) : (
                  "Not synced this session"
                )}
              </p>
              <button
                type="button"
                onClick={handleSync}
                disabled={syncing || !clientId}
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
              className="studio-analytics-notice bg-info-wash text-info"
            >
              {syncMessage}
            </p>
          )}

          {!clientId ? (
            <div className="studio-tile studio-analytics-panel p-8 text-center">
              <h2 className="mb-2 text-lg font-semibold">No client selected</h2>
              <p className="text-sm text-muted">
                Select a workspace from the top bar to view Meta Ads data.
              </p>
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
                    [
                      "Impressions",
                      Number(summary.impressions || 0).toLocaleString(),
                      Eye,
                    ],
                    [
                      "Clicks",
                      Number(summary.clicks || 0).toLocaleString(),
                      MousePointerClick,
                    ],
                    [
                      "Results",
                      Number(summary.results || 0).toLocaleString(),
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
                aria-labelledby="meta-campaigns-title"
              >
                <header className="studio-overview-card-header mb-4">
                  <div>
                    <h2 id="meta-campaigns-title">
                      <Megaphone size={17} />
                      All campaigns
                    </h2>
                    <p className="mt-1.5 text-xs text-muted" aria-live="polite">
                      {searchQuery.trim()
                        ? `${filteredCampaigns.length} of ${campaigns.length}`
                        : filteredCampaigns.length}{" "}
                      campaign{filteredCampaigns.length === 1 ? "" : "s"} ·
                      Results reflect synced data.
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
                      id="campaign-search"
                      type="search"
                      value={searchQuery}
                      onChange={(event) => setSearchQuery(event.target.value)}
                      placeholder="Search by name or ID"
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
                      {filteredCampaigns.length > 0 ? (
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
                                {campaign.status || "Unknown"}
                              </span>
                            </div>

                            <div className="mt-3">
                              <p className="text-[10px] uppercase tracking-wide text-muted">
                                Objective
                              </p>
                              <p className="mt-1 text-xs text-ink">
                                {campaign.objective || "N/A"}
                              </p>
                            </div>

                            <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-xs">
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
                                  Reach
                                </p>
                                <p className="mt-1 text-ink">
                                  {Number(campaign.reach || 0).toLocaleString()}
                                </p>
                              </div>
                              <div>
                                <p className="text-[10px] uppercase tracking-wide text-muted">
                                  Impressions
                                </p>
                                <p className="mt-1 text-ink">
                                  {Number(
                                    campaign.impressions || 0,
                                  ).toLocaleString()}
                                </p>
                              </div>
                              <div>
                                <p className="text-[10px] uppercase tracking-wide text-muted">
                                  Clicks
                                </p>
                                <p className="mt-1 text-ink">
                                  {Number(
                                    campaign.clicks || 0,
                                  ).toLocaleString()}
                                </p>
                              </div>
                              <div>
                                <p className="text-[10px] uppercase tracking-wide text-muted">
                                  CTR
                                </p>
                                <p className="mt-1 text-ink">
                                  {Number(campaign.ctr || 0).toFixed(2)}%
                                </p>
                              </div>
                              <div>
                                <p className="text-[10px] uppercase tracking-wide text-muted">
                                  CPC
                                </p>
                                <p className="mt-1 text-ink">
                                  {formatCurrency(campaign.cpc)}
                                </p>
                              </div>
                            </div>
                          </button>
                        ))
                      ) : (
                        <p className="py-12 text-center text-xs text-muted">
                          {campaigns.length > 0
                            ? "No campaigns match your search."
                            : "No campaigns available. Sync Ads to load campaign data."}
                        </p>
                      )}
                    </div>

                    <div className="hidden max-w-full overflow-x-auto overscroll-x-contain pb-1 sm:block">
                      <table className="studio-analytics-table w-full min-w-[960px] text-sm">
                        <thead>
                          <tr className="border-b border-edge text-xs text-muted">
                            <th className="py-2 pr-4 text-left font-semibold">
                              Campaign
                            </th>
                            <th className="px-3 py-2 text-left font-semibold">
                              Status
                            </th>
                            <th className="px-3 py-2 text-left font-semibold">
                              Objective
                            </th>
                            <th className="px-3 py-2 text-right font-semibold">
                              Spend
                            </th>
                            <th className="px-3 py-2 text-right font-semibold">
                              Reach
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
                            <th className="py-2 pl-3 text-right font-semibold">
                              CPC
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredCampaigns.length > 0 ? (
                            filteredCampaigns.map((campaign) => (
                              <tr
                                key={campaign.campaignId}
                                role="button"
                                tabIndex={0}
                                onClick={() =>
                                  openCampaign(campaign.campaignId)
                                }
                                onKeyDown={(event) => {
                                  if (
                                    event.key === "Enter" ||
                                    event.key === " "
                                  ) {
                                    event.preventDefault();
                                    openCampaign(campaign.campaignId);
                                  }
                                }}
                                className="cursor-pointer border-b border-edge transition last:border-0 hover:bg-canvas focus:bg-canvas focus:outline-none"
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
                                    {campaign.status || "Unknown"}
                                  </span>
                                </td>
                                <td className="px-3 py-3 text-xs text-muted">
                                  {campaign.objective || "—"}
                                </td>
                                <td className="px-3 py-3 text-right text-ink">
                                  {formatCurrency(campaign.spend)}
                                </td>
                                <td className="px-3 py-3 text-right text-ink">
                                  {Number(campaign.reach || 0).toLocaleString()}
                                </td>
                                <td className="px-3 py-3 text-right text-ink">
                                  {Number(
                                    campaign.impressions || 0,
                                  ).toLocaleString()}
                                </td>
                                <td className="px-3 py-3 text-right text-ink">
                                  {Number(
                                    campaign.clicks || 0,
                                  ).toLocaleString()}
                                </td>
                                <td className="px-3 py-3 text-right text-ink">
                                  {Number(campaign.ctr || 0).toFixed(2)}%
                                </td>
                                <td className="py-3 pl-3 text-right text-ink">
                                  {formatCurrency(campaign.cpc)}
                                </td>
                              </tr>
                            ))
                          ) : (
                            <tr>
                              <td
                                colSpan={9}
                                className="py-12 text-center text-xs text-muted"
                              >
                                {campaigns.length > 0
                                  ? "No campaigns match your search."
                                  : "No campaigns available. Sync Ads to load campaign data."}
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

export default function AdsPage() {
  return (
    <Suspense fallback={<AdsSkeleton platform="Meta Ads" />}>
      <AdsPageContent />
    </Suspense>
  );
}
