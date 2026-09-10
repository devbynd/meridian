"use client";

export const dynamic = "force-dynamic";

import Sidebar from "@/components/sidebar";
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
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "PAUSED":
      return "bg-amber-50 text-amber-700 border-amber-200";
    case "ARCHIVED":
    case "DELETED":
      return "bg-slate-100 text-slate-600 border-slate-200";
    default:
      return "bg-[var(--app-bg)] text-[var(--text-muted)] border-[var(--border-soft)]";
  }
}

function AdsPageContent() {
  const { status } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const clientId = searchParams.get("clientId");

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [campaigns, setCampaigns] = useState<CampaignRow[]>([]);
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
      const params = new URLSearchParams({ clientId });

      const response = await fetch(
        `/api/meta/ads-breakdown?${params.toString()}`,
        { cache: "no-store" },
      );
      const data = await response.json();

      if (!response.ok || data.error) {
        throw new Error(data.error || "Unable to load campaign data.");
      }

      setCampaigns(data.campaignBreakdown || []);
      setCurrency(data.currency || "USD");
      setLastUpdated(data.lastSyncedAt || null);
    } catch (requestError) {
      setCampaigns([]);
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to load campaign data.",
      );
    } finally {
      setLoading(false);
    }
  }, [status, clientId]);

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
    const params = new URLSearchParams({ clientId: clientId || "" });

    router.push(
      `${pathname}/${encodeURIComponent(campaignId)}?${params.toString()}`,
    );
  };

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
    <div className="flex min-h-screen min-w-0 bg-[var(--app-bg)]">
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
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--border-soft)] bg-[var(--card-bg)] text-[var(--text-main)] shadow-sm transition hover:bg-[var(--nav-hover-bg)] min-[1201px]:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>

              <div className="min-w-0">
                <h1 className="text-lg font-black text-[var(--text-main)]">
                  Dashboard /{" "}
                  <span className="font-normal text-[var(--text-muted)]">
                    Ads
                  </span>
                </h1>
                <p className="mt-0.5 max-w-3xl text-xs text-[var(--text-muted)]">
                  View every campaign and open a campaign to inspect its ad
                  sets, ads, and performance.
                </p>
              </div>
            </div>

            <div className="flex w-full flex-col items-start gap-2 min-[1201px]:w-auto min-[1201px]:items-end">
              <p className="break-words text-xs text-[var(--text-muted)]">
                Last Ads Sync:{" "}
                <span className="font-semibold text-[var(--text-main)]">
                  {lastUpdated
                    ? formatDisplayDateTime(lastUpdated)
                    : "Not synced this session"}
                </span>
              </p>
              <button
                type="button"
                onClick={handleSync}
                disabled={syncing || !clientId}
                className="w-full rounded-full bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[var(--primary-hover)] disabled:opacity-50 sm:w-auto sm:py-1.5"
              >
                {syncing ? "Syncing..." : "Sync Now"}
              </button>
            </div>
          </header>

          {syncMessage && (
            <div className="mb-4 rounded-lg border border-blue-100 bg-blue-50 px-4 py-2.5">
              <p className="text-xs text-blue-700">{syncMessage}</p>
            </div>
          )}

          {!clientId ? (
            <div className="rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] p-8 text-center shadow-sm">
              <h2 className="mb-2 text-lg font-black text-[var(--text-main)]">
                No client selected
              </h2>
              <p className="text-sm text-[var(--text-muted)]">
                Select a client from the sidebar to view Ads data.
              </p>
            </div>
          ) : (
            <>
              <section className="mb-4 rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] px-4 py-4 shadow-sm sm:px-5">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <label
                    htmlFor="campaign-search"
                    className="shrink-0 text-xs font-semibold text-[var(--text-main)]"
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
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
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
                      className="w-full rounded-lg border border-[var(--border-soft)] bg-[var(--app-bg)] py-2 pl-9 pr-3 text-xs text-[var(--text-main)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                    />
                  </div>
                </div>
              </section>

              {error && (
                <div className="mb-4 rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-xs text-red-700">
                  {error}
                </div>
              )}

              <section className="min-w-0 rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] p-4 shadow-sm sm:p-5">
                <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
                  <div className="min-w-0">
                    <h2 className="text-sm font-black text-[var(--text-main)]">
                      All Campaigns
                    </h2>
                    <p className="mt-1 text-xs text-[var(--text-muted)]">
                      Click any campaign to view its full breakdown.
                    </p>
                  </div>
                  <p className="text-xs font-semibold text-[var(--text-muted)] sm:shrink-0">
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
                            className="w-full rounded-lg border border-[var(--border-soft)] p-4 text-left transition hover:bg-[var(--app-bg)]"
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
                                className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold ${statusClass(
                                  campaign.status,
                                )}`}
                              >
                                {campaign.status || "Unknown"}
                              </span>
                            </div>

                            <div className="mt-3">
                              <p className="text-[10px] uppercase tracking-wide text-[var(--text-muted)]">
                                Objective
                              </p>
                              <p className="mt-1 text-xs text-[var(--text-main)]">
                                {campaign.objective || "N/A"}
                              </p>
                            </div>

                            <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-xs">
                              <div>
                                <p className="text-[10px] uppercase tracking-wide text-[var(--text-muted)]">
                                  Spend
                                </p>
                                <p className="mt-1 text-[var(--text-main)]">
                                  {formatCurrency(campaign.spend)}
                                </p>
                              </div>
                              <div>
                                <p className="text-[10px] uppercase tracking-wide text-[var(--text-muted)]">
                                  Reach
                                </p>
                                <p className="mt-1 text-[var(--text-main)]">
                                  {Number(campaign.reach || 0).toLocaleString()}
                                </p>
                              </div>
                              <div>
                                <p className="text-[10px] uppercase tracking-wide text-[var(--text-muted)]">
                                  Impressions
                                </p>
                                <p className="mt-1 text-[var(--text-main)]">
                                  {Number(campaign.impressions || 0).toLocaleString()}
                                </p>
                              </div>
                              <div>
                                <p className="text-[10px] uppercase tracking-wide text-[var(--text-muted)]">
                                  Clicks
                                </p>
                                <p className="mt-1 text-[var(--text-main)]">
                                  {Number(campaign.clicks || 0).toLocaleString()}
                                </p>
                              </div>
                              <div>
                                <p className="text-[10px] uppercase tracking-wide text-[var(--text-muted)]">
                                  CTR
                                </p>
                                <p className="mt-1 text-[var(--text-main)]">
                                  {Number(campaign.ctr || 0).toFixed(2)}%
                                </p>
                              </div>
                              <div>
                                <p className="text-[10px] uppercase tracking-wide text-[var(--text-muted)]">
                                  CPC
                                </p>
                                <p className="mt-1 text-[var(--text-main)]">
                                  {formatCurrency(campaign.cpc)}
                                </p>
                              </div>
                            </div>
                          </button>
                        ))
                      ) : (
                        <p className="py-12 text-center text-xs text-[var(--text-muted)]">
                          {campaigns.length > 0
                            ? "No campaigns match your search."
                            : "No campaigns available. Sync Ads to load campaign data."}
                        </p>
                      )}
                    </div>

                    <div className="hidden max-w-full overflow-x-auto overscroll-x-contain pb-1 sm:block">
                    <table className="w-full min-w-[1080px] text-sm">
                      <thead>
                        <tr className="border-b border-[var(--border-soft)] text-xs text-[var(--text-muted)]">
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
                              className="cursor-pointer border-b border-[var(--border-soft)] transition last:border-0 hover:bg-[var(--app-bg)] focus:bg-[var(--app-bg)] focus:outline-none"
                            >
                              <td className="max-w-[300px] py-3 pr-4 font-semibold text-[var(--text-main)]">
                                <span className="block truncate">
                                  {campaign.campaignName}
                                </span>
                                <span className="mt-0.5 block truncate text-[10px] font-normal text-[var(--text-muted)]">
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
                              <td className="px-3 py-3 text-xs text-[var(--text-muted)]">
                                {campaign.objective || "—"}
                              </td>
                              <td className="px-3 py-3 text-right text-[var(--text-main)]">
                                {formatCurrency(campaign.spend)}
                              </td>
                              <td className="px-3 py-3 text-right text-[var(--text-main)]">
                                {Number(campaign.reach || 0).toLocaleString()}
                              </td>
                              <td className="px-3 py-3 text-right text-[var(--text-main)]">
                                {Number(
                                  campaign.impressions || 0,
                                ).toLocaleString()}
                              </td>
                              <td className="px-3 py-3 text-right text-[var(--text-main)]">
                                {Number(campaign.clicks || 0).toLocaleString()}
                              </td>
                              <td className="px-3 py-3 text-right text-[var(--text-main)]">
                                {Number(campaign.ctr || 0).toFixed(2)}%
                              </td>
                              <td className="py-3 pl-3 text-right text-[var(--text-main)]">
                                {formatCurrency(campaign.cpc)}
                              </td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td
                              colSpan={9}
                              className="py-12 text-center text-xs text-[var(--text-muted)]"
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
