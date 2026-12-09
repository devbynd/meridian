"use client";

export const dynamic = "force-dynamic";

import Sidebar, { useSidebarCollapse } from "@/components/sidebar";
import AdsSkeleton from "@/components/skeletons/AdsSkeleton";
import { useSession } from "next-auth/react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { Menu } from "lucide-react";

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
  const { status } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const clientId = searchParams.get("clientId");
  const initialRange = useMemo(() => defaultDateRange(), []);

  const [sidebarCollapsed, setSidebarCollapsed] = useSidebarCollapse();
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [campaigns, setCampaigns] = useState<CampaignRow[]>([]);
  const [summary, setSummary] = useState<Summary>(EMPTY_SUMMARY);
  const [startDate, setStartDate] = useState(initialRange.start);
  const [endDate, setEndDate] = useState(initialRange.end);
  const [appliedStart, setAppliedStart] = useState(initialRange.start);
  const [appliedEnd, setAppliedEnd] = useState(initialRange.end);
  const [datePreset, setDatePreset] = useState("30");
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

  const loadCampaigns = useCallback(async () => {
    if (status !== "authenticated" || !clientId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams({ clientId, start: appliedStart, end: appliedEnd });

      const response = await fetch(
        `/api/meta/ads-breakdown?${params.toString()}`,
        { cache: "no-store" },
      );
      const data = await response.json();

      if (!response.ok || data.error) {
        throw new Error(data.error || "Unable to load campaign data.");
      }

      setCampaigns(data.campaignBreakdown || []);
      setSummary(data.summary || EMPTY_SUMMARY);
      setCurrency(data.currency || "USD");
      setLastUpdated(data.lastSyncedAt || null);
      setAvailableRange(data.availableStart && data.availableEnd ? { start: data.availableStart, end: data.availableEnd } : null);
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
  }, [status, clientId, appliedStart, appliedEnd]);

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
          start: appliedStart,
          end: appliedEnd,
        }),
      });
      const data = await response.json();

      if (!response.ok || data.error) {
        throw new Error(data.error || "Sync failed. Please try again.");
      }

      setSyncMessage(data.message || "Ads data synced successfully.");
      setLastUpdated(data.lastSyncedAt || new Date().toISOString());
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
    const params = new URLSearchParams({ clientId: clientId || "", start: appliedStart, end: appliedEnd });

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

  return (
    <div className="flex min-h-screen min-w-0 bg-canvas">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed((previous) => !previous)}
        mobileOpen={mobileSidebarOpen}
        onMobileClose={() => setMobileSidebarOpen(false)}
      />

      <main
        className={`ml-0 min-w-0 flex-1 transition-all duration-300 ${
          sidebarCollapsed ? "min-[1201px]:ml-20" : "min-[1201px]:ml-56"
        }`}
      >
        <div className="p-4 sm:p-6">
          <header className="mb-6 flex flex-col gap-4 min-[1201px]:flex-row min-[1201px]:items-start min-[1201px]:justify-between">
            <div className="flex min-w-0 items-start gap-3">
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                aria-label="Open navigation"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-edge bg-tile text-ink shadow-sm transition hover:bg-sunken min-[1201px]:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>

              <div className="min-w-0">
                <h1 className="studio-heading break-words">
                  Dashboard /{" "}
                  <span className="font-normal text-muted">
                    Ads
                  </span>
                </h1>
                <p className="mt-0.5 max-w-3xl text-xs text-muted">
                  View every campaign and open a campaign to inspect its ad
                  sets, ads, and performance.
                </p>
              </div>
            </div>

            <div className="flex w-full flex-col items-start gap-2 min-[1201px]:w-auto min-[1201px]:items-end">
              <p className="break-words text-xs text-muted">
                Last Ads Sync:{" "}
                <span className="font-semibold text-ink">
                  {lastUpdated
                    ? formatDisplayDateTime(lastUpdated)
                    : "Not synced this session"}
                </span>
              </p>
              <button
                type="button"
                onClick={handleSync}
                disabled={syncing || !clientId}
                className="w-full rounded-full bg-action px-4 py-2 text-xs font-semibold text-on-action transition hover:bg-action-hover disabled:opacity-50 sm:w-auto sm:py-1.5"
              >
                {syncing ? "Syncing..." : "Sync Now"}
              </button>
            </div>
          </header>

          {syncMessage && (
            <div className="mb-4 rounded-lg border border-edge bg-info-wash px-4 py-2.5">
              <p className="text-xs text-info">{syncMessage}</p>
            </div>
          )}

          {!clientId ? (
            <div className="studio-tile p-8 text-center shadow-sm">
              <h2 className="mb-2 text-lg font-black text-ink">
                No client selected
              </h2>
              <p className="text-sm text-muted">
                Select a workspace from the top bar to view Ads data.
              </p>
            </div>
          ) : (
            <>
              <section className="mb-4 studio-tile p-4 shadow-sm sm:p-5">
                <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
                  <p className="text-xs font-semibold text-ink">Meta Ads Account</p>
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                    <div className="flex w-full gap-1 rounded-lg bg-canvas p-1 sm:w-auto">
                      {[7, 30, 90].map((days) => (
                        <button key={days} type="button" onClick={() => applyPreset(days)} className={`flex-1 rounded-md px-3 py-1.5 text-xs font-semibold transition sm:flex-none ${datePreset === String(days) ? "bg-tile text-ink shadow-sm" : "text-muted"}`}>
                          {days}D
                        </button>
                      ))}
                      <button type="button" disabled={!availableRange || loading} onClick={applyAllTime} className={`flex-1 rounded-md px-3 py-1.5 text-xs font-semibold transition sm:flex-none ${datePreset === "allTime" ? "bg-tile text-ink shadow-sm" : "text-muted"} disabled:cursor-not-allowed disabled:opacity-50`}>All time</button>
                    </div>
                    <div className="grid w-full grid-cols-1 items-end gap-2 sm:w-auto sm:grid-cols-[auto_auto_auto]">
                      <label className="text-[10px] font-semibold text-muted">Start
                        <input type="date" value={startDate} onChange={(event) => { setStartDate(event.target.value); setDatePreset("custom"); }} className="mt-1 block w-full rounded-lg border border-edge bg-canvas px-3 py-2 text-xs text-ink sm:w-auto" />
                      </label>
                      <label className="text-[10px] font-semibold text-muted">End
                        <input type="date" value={endDate} onChange={(event) => { setEndDate(event.target.value); setDatePreset("custom"); }} className="mt-1 block w-full rounded-lg border border-edge bg-canvas px-3 py-2 text-xs text-ink sm:w-auto" />
                      </label>
                      <button type="button" onClick={applyCustomRange} className="w-full rounded-full border border-edge px-4 py-2 text-xs font-semibold text-ink hover:bg-canvas sm:w-auto">Apply</button>
                    </div>
                  </div>
                </div>
                <p className="mt-3 text-xs text-muted">
                  {availableRange ? `Oldest saved data: ${formatDate(availableRange.start)}. All time shows saved data.` : "No saved campaign data available yet."}
                </p>
              </section>

              <section className="mb-4 grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                {[
                  ["Campaigns", campaigns.length.toLocaleString()],
                  ["Active", activeCampaigns.toLocaleString()],
                  ["Spend", formatCurrency(summary.spend)],
                  ["Impressions", Number(summary.impressions || 0).toLocaleString()],
                  ["Clicks", Number(summary.clicks || 0).toLocaleString()],
                  ["Results", Number(summary.results || 0).toLocaleString()],
                ].map(([label, value]) => (
                  <div key={label} className="min-w-0 overflow-hidden studio-tile p-4 shadow-sm">
                    <p className="text-[10px] font-semibold text-muted">{label}</p>
                    <p className="mt-1 break-words text-lg font-black leading-tight text-ink">{value}</p>
                  </div>
                ))}
              </section>

              <section className="mb-4 studio-tile px-4 py-4 shadow-sm sm:px-5">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <label
                    htmlFor="campaign-search"
                    className="shrink-0 text-xs font-semibold text-ink"
                  >
                    Search Campaigns:
                  </label>
                  <div className="relative w-full max-w-xl">
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                    >
                      <circle cx="11" cy="11" r="7" />
                      <path d="m20 20-3.5-3.5" />
                    </svg>
                    <input
                      id="campaign-search"
                      type="search"
                      value={searchQuery}
                      onChange={(event) => setSearchQuery(event.target.value)}
                      placeholder="Search by campaign name or ID..."
                      className="w-full rounded-lg border border-edge bg-canvas py-2 pl-9 pr-3 text-xs text-ink placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-coral"
                    />
                  </div>
                </div>
              </section>

              {error && (
                <div className="mb-4 rounded-lg border border-edge bg-accent-wash px-4 py-3 text-xs text-accent-ink">
                  {error}
                </div>
              )}

              <section className="min-w-0 studio-tile p-4 shadow-sm sm:p-5">
                <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
                  <div className="min-w-0">
                    <h2 className="text-sm font-black text-ink">
                      All Campaigns
                    </h2>
                    <p className="mt-1 text-xs text-muted">
                      Performance from {formatDate(appliedStart)} to {formatDate(appliedEnd)}.
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      Note: Results depend on the data synced for this period.
                    </p>
                  </div>
                  <p className="text-xs font-semibold text-muted sm:shrink-0">
                    {searchQuery.trim()
                      ? `${filteredCampaigns.length} of ${campaigns.length}`
                      : filteredCampaigns.length}{" "}
                    campaign{filteredCampaigns.length === 1 ? "" : "s"}
                  </p>
                </div>

                {loading ? (
                  <AdsSkeleton platform="Meta Ads" />
                ) : (
                  <>
                    <div className="space-y-3 sm:hidden">
                      {filteredCampaigns.length > 0 ? (
                        filteredCampaigns.map((campaign) => (
                          <button
                            key={campaign.campaignId}
                            type="button"
                            onClick={() => openCampaign(campaign.campaignId)}
                            className="w-full rounded-lg border border-edge p-4 text-left transition hover:bg-canvas"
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
                                  {Number(campaign.impressions || 0).toLocaleString()}
                                </p>
                              </div>
                              <div>
                                <p className="text-[10px] uppercase tracking-wide text-muted">
                                  Clicks
                                </p>
                                <p className="mt-1 text-ink">
                                  {Number(campaign.clicks || 0).toLocaleString()}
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
                    <table className="w-full min-w-[1080px] text-sm">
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
                              onClick={() => openCampaign(campaign.campaignId)}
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
                                {Number(campaign.clicks || 0).toLocaleString()}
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
