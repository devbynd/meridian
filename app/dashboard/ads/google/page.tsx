"use client";

export const dynamic = "force-dynamic";

import Sidebar from "@/components/sidebar";
import GoogleAdsViewTabs from "@/components/google-ads-view-tabs";
import AdsSkeleton from "@/components/skeletons/AdsSkeleton";
import { useSession } from "next-auth/react";
import Link from "next/link";
import { Menu } from "lucide-react";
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
      return "border-emerald-200 bg-emerald-50 text-emerald-700";
    case "PAUSED":
      return "border-amber-200 bg-amber-50 text-amber-700";
    case "REMOVED":
      return "border-slate-200 bg-slate-100 text-slate-600";
    default:
      return "border-[var(--border-soft)] bg-[var(--app-bg)] text-[var(--text-muted)]";
  }
}

function GoogleAdsPageContent() {
  const { status } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  const clientId = searchParams.get("clientId");
  const initialRange = useMemo(() => defaultDateRange(), []);

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [campaigns, setCampaigns] = useState<CampaignRow[]>([]);
  const [summary, setSummary] = useState<Summary>(EMPTY_SUMMARY);
  const [currency, setCurrency] = useState("USD");
  const [connected, setConnected] = useState(false);
  const [accountName, setAccountName] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [startDate, setStartDate] = useState(initialRange.start);
  const [endDate, setEndDate] = useState(initialRange.end);
  const [appliedStart, setAppliedStart] = useState(initialRange.start);
  const [appliedEnd, setAppliedEnd] = useState(initialRange.end);
  const [datePreset, setDatePreset] = useState("30");
  const [availableRange, setAvailableRange] = useState<{ start: string; end: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState("");
  const [syncMessage, setSyncMessage] = useState("");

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
      const params = new URLSearchParams({
        clientId,
        start: appliedStart,
        end: appliedEnd,
      });
      const response = await fetch(
        `/api/google-ads/campaigns?${params.toString()}`,
        { cache: "no-store" },
      );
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
      setAvailableRange(data.availableStart && data.availableEnd ? { start: data.availableStart, end: data.availableEnd } : null);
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
          start: appliedStart,
          end: appliedEnd,
        }),
      });
      const data = await response.json();

      if (!response.ok || data.error) {
        throw new Error(data.error || "Google Ads sync failed.");
      }

      setSyncMessage(data.message || "Google Ads data synced successfully.");
      setLastUpdated(data.lastSyncedAt || new Date().toISOString());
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
    params.set("start", appliedStart);
    params.set("end", appliedEnd);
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
                  Dashboard / Ads /{" "}
                  <span className="font-normal text-[var(--text-muted)]">
                    Google Ads
                  </span>
                </h1>
                <p className="mt-0.5 max-w-3xl text-xs text-[var(--text-muted)]">
                  Review Google campaign spend, traffic, and conversions for the
                  selected client.
                </p>
              </div>
            </div>

            <div className="flex w-full flex-col items-start gap-2 min-[1201px]:w-auto min-[1201px]:items-end">
              <p className="break-words text-xs text-[var(--text-muted)]">
                Last Google Ads Sync:{" "}
                <span className="font-semibold text-[var(--text-main)]">
                  {formatDateTime(lastUpdated)}
                </span>
              </p>
              <button
                type="button"
                onClick={handleSync}
                disabled={syncing || !clientId || !connected}
                className="w-full rounded-full bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[var(--primary-hover)] disabled:opacity-50 sm:w-auto sm:py-1.5"
              >
                {syncing ? "Syncing..." : "Sync Now"}
              </button>
            </div>
          </header>

          <GoogleAdsViewTabs active="campaigns" clientId={clientId} />

          {syncMessage && (
            <div
              className={`mb-4 rounded-lg border px-4 py-2.5 ${
                syncMessage.toLowerCase().includes("failed") ||
                syncMessage.toLowerCase().includes("error") ||
                syncMessage.toLowerCase().includes("not configured")
                  ? "border-red-100 bg-red-50 text-red-700"
                  : "border-blue-100 bg-blue-50 text-blue-700"
              }`}
            >
              <p className="text-xs">{syncMessage}</p>
            </div>
          )}

          {!clientId ? (
            <div className="rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] p-8 text-center shadow-sm">
              <h2 className="mb-2 text-lg font-black text-[var(--text-main)]">
                No client selected
              </h2>
              <p className="text-sm text-[var(--text-muted)]">
                Select a client from the sidebar to view Google Ads data.
              </p>
            </div>
          ) : !connected && !loading ? (
            <div className="rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] p-8 text-center shadow-sm">
              <h2 className="mb-2 text-lg font-black text-[var(--text-main)]">
                Google Ads is not connected
              </h2>
              <p className="mx-auto mb-5 max-w-xl text-sm text-[var(--text-muted)]">
                Add this client&apos;s Google Ads Customer ID before syncing
                campaign data.
              </p>
              <Link
                href={`/dashboard/connections?clientId=${encodeURIComponent(
                  clientId,
                )}`}
                className="inline-flex rounded-full bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--primary-hover)]"
              >
                Add Google Ads Account
              </Link>
            </div>
          ) : (
            <>
              <section className="mb-4 rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] p-4 shadow-sm sm:p-5">
                <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
                  <div>
                    <p className="text-xs font-semibold text-[var(--text-main)]">
                      {accountName || "Google Ads Account"}
                    </p>
                    <p className="mt-1 text-[10px] text-[var(--text-muted)]">
                      Customer ID: {customerId || "—"}
                    </p>
                  </div>

                  <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                    <div className="flex w-full gap-1 rounded-lg bg-[var(--app-bg)] p-1 sm:w-auto">
                      {[7, 30, 90].map((days) => (
                        <button
                          key={days}
                          type="button"
                          onClick={() => applyPreset(days)}
                          className={`flex-1 rounded-md px-3 py-1.5 text-xs font-semibold transition sm:flex-none ${
                            datePreset === String(days)
                              ? "bg-[var(--card-bg)] text-[var(--text-main)] shadow-sm"
                              : "text-[var(--text-muted)]"
                          }`}
                        >
                          {days}D
                        </button>
                      ))}
                      <button type="button" disabled={!availableRange || loading} onClick={applyAllTime} className={`flex-1 rounded-md px-3 py-1.5 text-xs font-semibold transition sm:flex-none ${datePreset === "allTime" ? "bg-[var(--card-bg)] text-[var(--text-main)] shadow-sm" : "text-[var(--text-muted)]"} disabled:cursor-not-allowed disabled:opacity-50`}>
                        All time
                      </button>
                    </div>

                    <div className="grid w-full grid-cols-1 items-end gap-2 sm:w-auto sm:grid-cols-[auto_auto_auto]">
                      <label className="text-[10px] font-semibold text-[var(--text-muted)]">
                        Start
                        <input
                          type="date"
                          value={startDate}
                          onChange={(event) => {
                            setStartDate(event.target.value);
                            setDatePreset("custom");
                          }}
                          className="mt-1 block w-full rounded-lg border border-[var(--border-soft)] bg-[var(--app-bg)] px-3 py-2 text-xs text-[var(--text-main)] sm:w-auto"
                        />
                      </label>
                      <label className="text-[10px] font-semibold text-[var(--text-muted)]">
                        End
                        <input
                          type="date"
                          value={endDate}
                          onChange={(event) => {
                            setEndDate(event.target.value);
                            setDatePreset("custom");
                          }}
                          className="mt-1 block w-full rounded-lg border border-[var(--border-soft)] bg-[var(--app-bg)] px-3 py-2 text-xs text-[var(--text-main)] sm:w-auto"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={applyCustomRange}
                        className="w-full rounded-full border border-[var(--border-soft)] px-4 py-2 text-xs font-semibold text-[var(--text-main)] hover:bg-[var(--app-bg)] sm:w-auto"
                      >
                        Apply
                      </button>
                    </div>
                  </div>
                </div>
                <p className="mt-3 text-xs text-[var(--text-muted)]">
                  {availableRange ? `Oldest saved data: ${formatDisplayDate(availableRange.start)}. All time shows saved data.` : "No saved campaign data available yet."}
                </p>
              </section>

              {error && (
                <div className="mb-4 rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-xs text-red-700">
                  {error}
                </div>
              )}

              <section className="mb-4 grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                {[
                  ["Campaigns", campaigns.length.toLocaleString()],
                  ["Active", activeCampaigns.toLocaleString()],
                  ["Spend", formatCurrency(summary.spend)],
                  ["Impressions", summary.impressions.toLocaleString()],
                  ["Clicks", summary.clicks.toLocaleString()],
                  ["Conversions", summary.conversions.toLocaleString()],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className="min-w-0 overflow-hidden rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] p-4 shadow-sm"
                  >
                    <p className="text-[10px] font-semibold text-[var(--text-muted)]">
                      {label}
                    </p>
                    <p className="mt-1 break-words text-lg font-black leading-tight text-[var(--text-main)]">
                      {value}
                    </p>
                  </div>
                ))}
              </section>

              <section className="mb-4 rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] px-4 py-4 shadow-sm sm:px-5">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <label
                    htmlFor="google-campaign-search"
                    className="shrink-0 text-xs font-semibold text-[var(--text-main)]"
                  >
                    Search Campaigns:
                  </label>
                  <input
                    id="google-campaign-search"
                    type="search"
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    placeholder="Search by campaign name, ID, status, or type..."
                    className="w-full max-w-xl rounded-lg border border-[var(--border-soft)] bg-[var(--app-bg)] px-3 py-2 text-xs text-[var(--text-main)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                  />
                </div>
              </section>

              <section className="min-w-0 rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] p-4 shadow-sm sm:p-5">
                <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
                  <div className="min-w-0">
                    <h2 className="text-sm font-black text-[var(--text-main)]">
                      All Google Campaigns
                    </h2>
                    <p className="mt-1 text-xs text-[var(--text-muted)]">
                      Performance from {formatDisplayDate(appliedStart)} to {formatDisplayDate(appliedEnd)}.
                    </p>
                  </div>
                  <p className="text-xs font-semibold text-[var(--text-muted)] sm:shrink-0">
                    {filteredCampaigns.length} campaign
                    {filteredCampaigns.length === 1 ? "" : "s"}
                  </p>
                </div>

                {loading ? (
                  <AdsSkeleton platform="Google Ads" />
                ) : (
                  <>
                    <div className="space-y-3 sm:hidden">
                      {filteredCampaigns.length ? (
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
                                {labelize(campaign.status)}
                              </span>
                            </div>

                            <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-xs">
                              <div>
                                <p className="text-[10px] uppercase tracking-wide text-[var(--text-muted)]">
                                  Type
                                </p>
                                <p className="mt-1 text-[var(--text-main)]">
                                  {labelize(campaign.channelType)}
                                </p>
                              </div>
                              <div>
                                <p className="text-[10px] uppercase tracking-wide text-[var(--text-muted)]">
                                  Budget
                                </p>
                                <p className="mt-1 text-[var(--text-main)]">
                                  {campaign.dailyBudget == null
                                    ? "—"
                                    : formatCurrency(campaign.dailyBudget)}
                                </p>
                              </div>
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
                                  Conversions
                                </p>
                                <p className="mt-1 text-[var(--text-main)]">
                                  {campaign.conversions.toLocaleString()}
                                </p>
                              </div>
                            </div>
                          </button>
                        ))
                      ) : (
                        <p className="py-12 text-center text-xs text-[var(--text-muted)]">
                          No Google Ads data for this date range. Click Sync Now
                          to fetch it.
                        </p>
                      )}
                    </div>

                    <div className="hidden max-w-full overflow-x-auto overscroll-x-contain pb-1 sm:block">
                    <table className="w-full min-w-[1120px] table-fixed text-sm">
                      <thead>
                        <tr className="border-b border-[var(--border-soft)] text-xs text-[var(--text-muted)]">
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
                              onClick={() => openCampaign(campaign.campaignId)}
                              className="cursor-pointer border-b border-[var(--border-soft)] last:border-0 hover:bg-[var(--app-bg)]"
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
                                  {labelize(campaign.status)}
                                </span>
                              </td>
                              <td className="px-3 py-3 text-xs text-[var(--text-muted)]">
                                {labelize(campaign.channelType)}
                              </td>
                              <td className="px-3 py-3 text-right text-[var(--text-main)]">
                                {campaign.dailyBudget == null
                                  ? "—"
                                  : formatCurrency(campaign.dailyBudget)}
                              </td>
                              <td className="px-3 py-3 text-right text-[var(--text-main)]">
                                {formatCurrency(campaign.spend)}
                              </td>
                              <td className="px-3 py-3 text-right text-[var(--text-main)]">
                                {campaign.impressions.toLocaleString()}
                              </td>
                              <td className="px-3 py-3 text-right text-[var(--text-main)]">
                                {campaign.clicks.toLocaleString()}
                              </td>
                              <td className="px-3 py-3 text-right text-[var(--text-main)]">
                                {campaign.ctr.toFixed(2)}%
                              </td>
                              <td className="px-3 py-3 text-right text-[var(--text-main)]">
                                {formatCurrency(campaign.cpc)}
                              </td>
                              <td className="py-3 pl-3 text-right text-[var(--text-main)]">
                                {campaign.conversions.toLocaleString()}
                              </td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td
                              colSpan={10}
                              className="py-12 text-center text-xs text-[var(--text-muted)]"
                            >
                              No Google Ads data for this date range. Click Sync
                              Now to fetch it.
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
