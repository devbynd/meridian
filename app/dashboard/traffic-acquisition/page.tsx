"use client";

import Sidebar from "@/components/sidebar";
import { useSession } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { Menu } from "lucide-react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

type TrafficSummary = {
  sessions: number;
  users: number;
  keyEvents: number;
  engagedSessions: number;
  userEngagementDuration: number;
};

type TrafficTrendRow = TrafficSummary & { date: string };
type TrafficSourceRow = TrafficSummary & { source: string };
type TrafficLandingPageRow = TrafficSummary & { landingPage: string };

const EMPTY_SUMMARY: TrafficSummary = {
  sessions: 0,
  users: 0,
  keyEvents: 0,
  engagedSessions: 0,
  userEngagementDuration: 0,
};

type TrafficReportItemId =
  | "sessions"
  | "users"
  | "engagedSessions"
  | "engagementRate"
  | "avgEngagementTime"
  | "keyEvents"
  | "trafficTrend"
  | "topSources"
  | "topLandingPages";

const TRAFFIC_REPORT_GROUPS: Array<{
  title: string;
  items: Array<{ id: TrafficReportItemId; label: string }>;
}> = [
  {
    title: "KPI Cards",
    items: [
      { id: "sessions", label: "Sessions" },
      { id: "users", label: "Users" },
      { id: "engagedSessions", label: "Engaged Sessions" },
      { id: "engagementRate", label: "Engagement Rate" },
      { id: "avgEngagementTime", label: "Average Engagement Time" },
      { id: "keyEvents", label: "Key Events" },
    ],
  },
  {
    title: "Charts and Tables",
    items: [
      { id: "trafficTrend", label: "Traffic Trend Chart" },
      { id: "topSources", label: "Top Sources Table" },
      { id: "topLandingPages", label: "Top Landing Pages Table" },
    ],
  },
];

const ALL_TRAFFIC_REPORT_ITEMS = TRAFFIC_REPORT_GROUPS.flatMap((group) =>
  group.items.map((item) => item.id),
);

function TrafficPageContent() {
  const { status } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();

  const clientId = searchParams.get("clientId");

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [summary, setSummary] = useState<TrafficSummary>(EMPTY_SUMMARY);
  const [dailyTrendData, setDailyTrendData] = useState<TrafficTrendRow[]>([]);
  const [topSources, setTopSources] = useState<TrafficSourceRow[]>([]);
  const [topLandingPages, setTopLandingPages] = useState<
    TrafficLandingPageRow[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [trafficType, setTrafficType] = useState<
    "all" | "ai" | "organic" | "social" | "direct" | "referral" | "paid"
  >("all");

  const [selectedSource, setSelectedSource] = useState("all");
  const [availableSources, setAvailableSources] = useState<string[]>([]);

  const [syncing, setSyncing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [showExportModal, setShowExportModal] = useState(false);
  const [selectedReportItems, setSelectedReportItems] = useState<
    TrafficReportItemId[]
  >(ALL_TRAFFIC_REPORT_ITEMS);

  const formatDateLocal = (date: Date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  const parseDateLocal = (value: string) => {
    const [year, month, day] = value.split("-").map(Number);
    return new Date(year, month - 1, day);
  };

  const getPresetRange = (days: number) => {
    const end = new Date();
    const start = new Date(end);
    start.setDate(start.getDate() - (days - 1));
    return {
      start: formatDateLocal(start),
      end: formatDateLocal(end),
    };
  };

  const formatDisplayDate = (dateString: string) => {
    return parseDateLocal(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  const formatDisplayDateTime = (dateString: string) => {
    return new Date(dateString).toLocaleString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  };

  const formatChartDate = (dateString: string) => {
    return parseDateLocal(dateString).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });
  };

  const [startDate, setStartDate] = useState(
    formatDateLocal(
      new Date(new Date().getFullYear(), new Date().getMonth(), 1),
    ),
  );
  const [endDate, setEndDate] = useState(formatDateLocal(new Date()));

  const formatDuration = (seconds: number) => {
    const roundedSeconds = Math.round(seconds);
    const minutes = Math.floor(roundedSeconds / 60);
    const remainingSeconds = roundedSeconds % 60;

    if (minutes === 0) {
      return `${remainingSeconds}s`;
    }

    return `${minutes}m ${remainingSeconds}s`;
  };

  const [appliedStartDate, setAppliedStartDate] = useState(startDate);
  const [appliedEndDate, setAppliedEndDate] = useState(endDate);

  const [datePreset, setDatePreset] = useState<
    "last7" | "last30" | "thisMonth" | "custom"
  >("thisMonth");
  const [dateError, setDateError] = useState("");

  const presetButtonClass = (preset: typeof datePreset) =>
    `w-full rounded-full px-3 py-2 text-xs font-semibold transition sm:w-auto ${
      datePreset === preset
        ? "bg-[var(--primary)] text-white border border-[var(--primary)]"
        : "border border-[var(--border-soft)] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--card-bg)]"
    }`;

  useEffect(() => {
    const desktopQuery = window.matchMedia("(min-width: 1201px)");
    const closeDrawerOnDesktop = () => {
      if (desktopQuery.matches) setMobileSidebarOpen(false);
    };

    closeDrawerOnDesktop();
    desktopQuery.addEventListener("change", closeDrawerOnDesktop);

    return () =>
      desktopQuery.removeEventListener("change", closeDrawerOnDesktop);
  }, []);

  useEffect(() => {
    if (status === "unauthenticated") router.push("/login");
  }, [status, router]);

  const [selectedMedium, setSelectedMedium] = useState("all");
  const [availableMediums, setAvailableMediums] = useState<string[]>([]);

  const [trendMetric, setTrendMetric] = useState<
    | "sessions"
    | "users"
    | "keyEvents"
    | "engagedSessions"
    | "engagementRate"
    | "avgEngagementTime"
  >("sessions");

  const readJsonSafe = async (response: Response) => {
    const text = await response.text();
    let data: any = {};
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      throw new Error(
        `The server returned an invalid response (${response.status}).`,
      );
    }
    if (!response.ok) {
      throw new Error(data?.error || `Request failed (${response.status}).`);
    }
    return data;
  };

  const loadTrafficAcquisition = useCallback(async () => {
    if (status !== "authenticated" || !clientId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const res = await fetch(
        `/api/ga4/traffic-acquisition?clientId=${clientId}&start=${appliedStartDate}&end=${appliedEndDate}&trafficType=${trafficType}&source=${encodeURIComponent(selectedSource)}&medium=${encodeURIComponent(selectedMedium)}`,
      );

      const data = await readJsonSafe(res);

      setSummary({ ...EMPTY_SUMMARY, ...(data.summary || {}) });
      setDailyTrendData(data.dailyTrend || []);
      setTopSources(data.topSources || []);
      setTopLandingPages(data.topLandingPages || []);
      setAvailableSources(data.availableSources || []);
      setAvailableMediums(data.availableMediums || []);
      setLastUpdated(data.lastSyncedAt || null);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Failed to load Traffic Acquisition.",
      );
      setSummary(EMPTY_SUMMARY);
      setDailyTrendData([]);
      setTopSources([]);
      setTopLandingPages([]);
    } finally {
      setLoading(false);
    }
  }, [
    status,
    clientId,
    appliedStartDate,
    appliedEndDate,
    trafficType,
    selectedSource,
    selectedMedium,
  ]);

  useEffect(() => {
    void loadTrafficAcquisition();
  }, [loadTrafficAcquisition]);

  const refreshAnalytics = async () => {
    if (!clientId) return;

    setSyncing(true);
    setError("");

    try {
      const res = await fetch("/api/ga4/sync", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          clientId,
          start: appliedStartDate,
          end: appliedEndDate,
        }),
      });

      const data = await readJsonSafe(res);

      setLastUpdated(data.lastSyncedAt || new Date().toISOString());
      await loadTrafficAcquisition();
    } catch (syncError) {
      setError(
        syncError instanceof Error
          ? syncError.message
          : "Failed to refresh GA4 data.",
      );
    } finally {
      setSyncing(false);
    }
  };

  const totalSessions = Number(summary.sessions || 0);
  const totalUsers = Number(summary.users || 0);
  const totalKeyEvents = Number(summary.keyEvents || 0);
  const totalEngagedSessions = Number(summary.engagedSessions || 0);

  const overallEngagementRate =
    totalSessions > 0 ? (totalEngagedSessions / totalSessions) * 100 : 0;

  const totalUserEngagementDuration = Number(
    summary.userEngagementDuration || 0,
  );

  const averageEngagementTimePerSession =
    totalSessions > 0 ? totalUserEngagementDuration / totalSessions : 0;

  const sourceOptions = availableSources;

  const trendMetricLabel = {
    sessions: "sessions",
    users: "users",
    keyEvents: "key events",
    engagedSessions: "engaged sessions",
    engagementRate: "engagement rate",
    avgEngagementTime: "average engagement time",
  }[trendMetric];

  useEffect(() => {
    if (
      selectedSource !== "all" &&
      !availableSources.includes(selectedSource)
    ) {
      setSelectedSource("all");
    }
  }, [selectedSource, availableSources]);

  useEffect(() => {
    if (
      selectedMedium !== "all" &&
      !availableMediums.includes(selectedMedium)
    ) {
      setSelectedMedium("all");
    }
  }, [selectedMedium, availableMediums]);

  const topSourcesWithShare = topSources.map((platform) => ({
    ...platform,
    share: totalSessions > 0 ? (platform.sessions / totalSessions) * 100 : 0,
  }));

  const normalizedDailyTrendData = dailyTrendData.map((item) => ({
    ...item,
    engagementRate:
      item.sessions > 0 ? (item.engagedSessions / item.sessions) * 100 : 0,
    avgEngagementTime:
      item.sessions > 0 ? item.userEngagementDuration / item.sessions : 0,
  }));

  const toggleReportItem = (itemId: TrafficReportItemId) => {
    setSelectedReportItems((current) =>
      current.includes(itemId)
        ? current.filter((id) => id !== itemId)
        : [...current, itemId],
    );
  };

  const openReportPreview = () => {
    if (!clientId || selectedReportItems.length === 0) return;

    const params = new URLSearchParams({
      clientId,
      start: appliedStartDate,
      end: appliedEndDate,
      trafficType,
      source: selectedSource,
      medium: selectedMedium,
      trendMetric,
      include: selectedReportItems.join(","),
    });

    window.open(
      `/dashboard/traffic-acquisition/report?${params.toString()}`,
      "_blank",
      "noopener,noreferrer",
    );
    setShowExportModal(false);
  };

  if (status === "loading") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--app-bg)]">
        <div className="text-sm text-[var(--text-muted)]">
          Loading Traffic Acquisition...
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen min-w-0 bg-[var(--app-bg)]">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed((prev) => !prev)}
        mobileOpen={mobileSidebarOpen}
        onMobileClose={() => setMobileSidebarOpen(false)}
      />

      <main
        className={`min-w-0 flex-1 transition-all duration-300 ml-0 ${
          sidebarCollapsed ? "min-[1201px]:ml-20" : "min-[1201px]:ml-56"
        }`}
      >
        <div className="p-4 sm:p-6">
          <div className="mb-6 flex flex-col gap-4 min-[1201px]:flex-row min-[1201px]:items-start min-[1201px]:justify-between">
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
                <h1 className="break-words text-base font-black text-[var(--text-main)] sm:text-lg">
                  Dashboard /{" "}
                  <span className="text-[var(--text-muted)] font-normal">
                    Traffic Acquisition
                  </span>
                </h1>

                <p className="mt-0.5 max-w-3xl text-xs text-[var(--text-muted)]">
                  Analyze where website traffic comes from using Google
                  Analytics 4, including search, social, direct, referral, paid,
                  and AI sources.
                </p>
              </div>
            </div>

            <div className="flex w-full flex-col items-start gap-2 min-[1201px]:w-auto min-[1201px]:items-end">
              <p className="break-words text-xs text-[var(--text-muted)]">
                Last Analytics Sync:{" "}
                <span className="font-semibold text-[var(--text-main)]">
                  {lastUpdated
                    ? formatDisplayDateTime(lastUpdated)
                    : "Not synced this session"}
                </span>
              </p>

              <div className="grid w-full grid-cols-1 gap-2 min-[420px]:grid-cols-2 sm:flex sm:w-auto sm:flex-wrap">
                <button
                  type="button"
                  onClick={() => setShowExportModal(true)}
                  disabled={!clientId || loading}
                  className="w-full rounded-full border border-[var(--border-soft)] bg-[var(--card-bg)] px-4 py-2 text-xs font-semibold text-[var(--text-main)] transition hover:bg-[var(--app-bg)] disabled:opacity-50 sm:w-auto"
                >
                  Export Report
                </button>
                <button
                  onClick={refreshAnalytics}
                  disabled={syncing || !clientId}
                  className="w-full rounded-full bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[var(--primary-hover)] disabled:opacity-50 sm:w-auto"
                >
                  {syncing ? "Refreshing..." : "Refresh Data"}
                </button>
              </div>
            </div>
          </div>

          <p className="mb-4 break-words text-sm text-[var(--text-muted)]">
            Showing traffic acquisition data from{" "}
            <span className="font-semibold text-[var(--text-main)]">
              {formatDisplayDate(appliedStartDate)}
            </span>{" "}
            to{" "}
            <span className="font-semibold text-[var(--text-main)]">
              {formatDisplayDate(appliedEndDate)}
            </span>
          </p>
          {error && (
            <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
              {error}
            </div>
          )}
          {dateError && (
            <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-700">
              {dateError}
            </div>
          )}
          {/* Date Range Card */}
          <div className="mb-4 rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] px-4 py-4 shadow-sm sm:px-5">
            <div className="flex flex-col gap-4 min-[1201px]:flex-row min-[1201px]:items-center">
              <div className="flex w-full flex-col gap-2 min-[1201px]:w-auto min-[1201px]:flex-row min-[1201px]:items-center">
                <p className="text-xs font-semibold text-[var(--text-main)]">
                  Date Range:
                </p>

                <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:items-center min-[1201px]:w-auto">
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => {
                      setStartDate(e.target.value);
                      setDatePreset("custom");
                    }}
                    className="min-w-0 w-full rounded-lg border border-[var(--border-soft)] bg-[var(--app-bg)] px-3 py-2 text-xs text-[var(--text-main)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                  />

                  <span className="text-center text-xs text-[var(--text-muted)]">
                    to
                  </span>

                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => {
                      setEndDate(e.target.value);
                      setDatePreset("custom");
                    }}
                    className="min-w-0 w-full rounded-lg border border-[var(--border-soft)] bg-[var(--app-bg)] px-3 py-2 text-xs text-[var(--text-main)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                  />
                </div>
              </div>

              <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:flex-wrap min-[1201px]:ml-auto min-[1201px]:w-auto">
                <button
                  onClick={() => {
                    const { start: startValue, end: endValue } =
                      getPresetRange(7);

                    setStartDate(startValue);
                    setEndDate(endValue);
                    setAppliedStartDate(startValue);
                    setAppliedEndDate(endValue);
                    setDatePreset("last7");
                    setDateError("");
                  }}
                  className={presetButtonClass("last7")}
                >
                  Last 7 days
                </button>

                <button
                  onClick={() => {
                    const { start: startValue, end: endValue } =
                      getPresetRange(30);

                    setStartDate(startValue);
                    setEndDate(endValue);
                    setAppliedStartDate(startValue);
                    setAppliedEndDate(endValue);
                    setDatePreset("last30");
                    setDateError("");
                  }}
                  className={presetButtonClass("last30")}
                >
                  Last 30 days
                </button>

                <button
                  onClick={() => {
                    const end = new Date();
                    const start = new Date(
                      end.getFullYear(),
                      end.getMonth(),
                      1,
                    );

                    const startValue = formatDateLocal(start);
                    const endValue = formatDateLocal(end);

                    setStartDate(startValue);
                    setEndDate(endValue);
                    setAppliedStartDate(startValue);
                    setAppliedEndDate(endValue);
                    setDatePreset("thisMonth");
                    setDateError("");
                  }}
                  className={presetButtonClass("thisMonth")}
                >
                  This month
                </button>

                <button
                  onClick={() => {
                    if (!startDate || !endDate || startDate > endDate) {
                      setDateError(
                        "Choose a valid date range before applying.",
                      );
                      return;
                    }
                    setAppliedStartDate(startDate);
                    setAppliedEndDate(endDate);
                    setDatePreset("custom");
                    setDateError("");
                  }}
                  className="w-full rounded-full bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[var(--primary-hover)] sm:w-auto"
                >
                  Apply
                </button>
              </div>
            </div>
          </div>

          {/* Traffic Filters Card */}
          <div className="mb-6 rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] px-4 py-4 shadow-sm sm:px-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 min-[1000px]:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-[var(--text-main)] mb-1">
                  Traffic Type
                </label>

                <select
                  value={trafficType}
                  onChange={(e) =>
                    setTrafficType(
                      e.target.value as
                        | "all"
                        | "ai"
                        | "organic"
                        | "social"
                        | "direct"
                        | "referral"
                        | "paid",
                    )
                  }
                  className="w-full rounded-lg border border-[var(--border-soft)] bg-[var(--app-bg)] px-3 py-2 text-xs text-[var(--text-main)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                >
                  <option value="all">All Traffic</option>
                  <option value="ai">AI Traffic</option>
                  <option value="organic">Organic Search</option>
                  <option value="social">Social</option>
                  <option value="direct">Direct</option>
                  <option value="referral">Referral</option>
                  <option value="paid">Paid</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--text-main)] mb-1">
                  Source
                </label>

                <select
                  value={selectedSource}
                  onChange={(e) => setSelectedSource(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-soft)] bg-[var(--app-bg)] px-3 py-2 text-xs text-[var(--text-main)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                >
                  <option value="all">All Sources</option>

                  {sourceOptions.map((source) => (
                    <option key={source} value={source}>
                      {source}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--text-main)] mb-1">
                  Medium
                </label>

                <select
                  value={selectedMedium}
                  onChange={(e) => setSelectedMedium(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-soft)] bg-[var(--app-bg)] px-3 py-2 text-xs text-[var(--text-main)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                >
                  <option value="all">All Mediums</option>

                  {availableMediums.map((medium) => (
                    <option key={medium} value={medium}>
                      {medium}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
          {!clientId ? (
            <div className="rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] p-6 text-center shadow-sm sm:p-8">
              <h2 className="text-lg font-black text-[var(--text-main)] mb-2">
                No client selected
              </h2>
              <p className="text-sm text-[var(--text-muted)]">
                Select a client from the sidebar to view Traffic Acquisition
                data.
              </p>
            </div>
          ) : loading ? (
            <div className="rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] p-6 text-center shadow-sm sm:p-8">
              <p className="text-sm text-[var(--text-muted)]">
                Loading Traffic Acquisition...
              </p>
            </div>
          ) : (
            <div>
              <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)] mb-1">
                    Sessions
                  </p>
                  <p className="text-2xl font-black text-[var(--text-main)]">
                    {totalSessions.toLocaleString()}
                  </p>
                  <p className="text-xs text-[var(--text-muted)] mt-1">
                    From selected date range
                  </p>
                </div>

                <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)] mb-1">
                    Users
                  </p>
                  <p className="text-2xl font-black text-[var(--text-main)]">
                    {totalUsers.toLocaleString()}
                  </p>
                  <p className="text-xs text-[var(--text-muted)] mt-1">
                    From selected date range
                  </p>
                </div>

                <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)] mb-1">
                    Engaged Sessions
                  </p>
                  <p className="text-2xl font-black text-[var(--text-main)]">
                    {totalEngagedSessions.toLocaleString()}
                  </p>
                  <p className="text-xs text-[var(--text-muted)] mt-1">
                    Sessions with meaningful engagement
                  </p>
                </div>

                <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)] mb-1">
                    Engagement Rate
                  </p>
                  <p className="text-2xl font-black text-[var(--text-main)]">
                    {overallEngagementRate.toFixed(1)}%
                  </p>
                  <p className="text-xs text-[var(--text-muted)] mt-1">
                    Engaged sessions as a share of sessions
                  </p>
                </div>
                <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)] mb-1">
                    Avg Engagement Time
                  </p>

                  <p className="text-2xl font-black text-[var(--text-main)]">
                    {formatDuration(averageEngagementTimePerSession)}
                  </p>

                  <p className="text-xs text-[var(--text-muted)] mt-1">
                    Average engagement time per session
                  </p>
                </div>

                <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)] mb-1">
                    Key Events
                  </p>
                  <p className="text-2xl font-black text-[var(--text-main)]">
                    {totalKeyEvents.toLocaleString()}
                  </p>
                  <p className="text-xs text-[var(--text-muted)] mt-1">
                    GA4 events marked as key events
                  </p>
                </div>
              </div>

              <div className="mb-6 rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] p-4 shadow-sm sm:p-5">
                <div className="flex flex-col gap-3 mb-4 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <h3 className="text-sm font-black text-[var(--text-main)] mb-1">
                      Traffic Trend
                    </h3>

                    <p className="text-xs text-[var(--text-muted)]">
                      Daily {trendMetricLabel} over the selected period
                    </p>
                  </div>

                  <select
                    value={trendMetric}
                    onChange={(e) =>
                      setTrendMetric(
                        e.target.value as
                          | "sessions"
                          | "users"
                          | "keyEvents"
                          | "engagedSessions"
                          | "engagementRate"
                          | "avgEngagementTime",
                      )
                    }
                    className="w-full rounded-lg border border-[var(--border-soft)] bg-[var(--app-bg)] px-3 py-2 text-xs text-[var(--text-main)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)] sm:w-auto"
                  >
                    <option value="sessions">Sessions</option>
                    <option value="users">Users</option>
                    <option value="keyEvents">Key Events</option>
                    <option value="engagedSessions">Engaged Sessions</option>
                    <option value="engagementRate">Engagement Rate</option>
                    <option value="avgEngagementTime">
                      Avg Engagement Time
                    </option>
                  </select>
                </div>

                {normalizedDailyTrendData.length > 0 ? (
                  <div className="overflow-x-auto overscroll-x-contain pb-2">
                    <div className="h-[260px] min-w-[600px] sm:min-w-0">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={normalizedDailyTrendData}>
                          <CartesianGrid
                            strokeDasharray="3 3"
                            stroke="#f0f0f0"
                          />
                          <XAxis
                            dataKey="date"
                            tick={{ fontSize: 10 }}
                            tickFormatter={formatChartDate}
                          />
                          <YAxis tick={{ fontSize: 10 }} width={42} />
                          <Tooltip
                            labelFormatter={(label) =>
                              formatDisplayDate(String(label))
                            }
                            formatter={(value) => {
                              const numericValue = Number(value || 0);

                              if (trendMetric === "engagementRate") {
                                return [
                                  `${numericValue.toFixed(1)}%`,
                                  "Engagement Rate",
                                ];
                              }

                              if (trendMetric === "avgEngagementTime") {
                                return [
                                  formatDuration(numericValue),
                                  "Avg Engagement Time",
                                ];
                              }

                              const labels = {
                                sessions: "Sessions",
                                users: "Users",
                                keyEvents: "Key Events",
                                engagedSessions: "Engaged Sessions",
                              };

                              return [
                                numericValue.toLocaleString(),
                                labels[trendMetric as keyof typeof labels],
                              ];
                            }}
                          />
                          <Line
                            type="linear"
                            dataKey={trendMetric}
                            stroke="var(--primary)"
                            strokeWidth={2.5}
                            dot={false}
                            activeDot={{ r: 4 }}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                ) : (
                  <div className="h-48 flex items-center justify-center bg-[var(--app-bg)] rounded-lg">
                    <p className="text-xs text-[var(--text-muted)]">
                      No traffic data for this date range
                    </p>
                  </div>
                )}
              </div>

              <div className="space-y-4 mb-6">
                <div className="rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] p-4 shadow-sm sm:p-5">
                  <h3 className="text-sm font-black text-[var(--text-main)] mb-1">
                    Top Sources
                  </h3>

                  <p className="text-xs text-[var(--text-muted)] mb-4">
                    Traffic sources ranked by sessions
                  </p>

                  <div className="overflow-x-auto overscroll-x-contain">
                    <table className="w-full min-w-[940px] whitespace-nowrap text-sm">
                      {" "}
                      <thead>
                        <tr className="border-b border-[var(--border-soft)] text-xs text-[var(--text-muted)]">
                          <th className="text-left py-2 font-semibold">
                            Source
                          </th>
                          <th className="text-right py-2 px-3 font-semibold">
                            Sessions
                          </th>
                          <th className="text-right py-2 px-3 font-semibold">
                            Users
                          </th>

                          <th className="text-right py-2 font-semibold">
                            Engaged Sessions
                          </th>

                          <th className="text-right py-2 font-semibold">
                            Engagement Rate
                          </th>

                          <th className="text-right py-2 font-semibold">
                            Avg Engagement Time
                          </th>

                          <th className="text-right py-2 font-semibold">
                            Traffic Share
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {topSourcesWithShare.length > 0 ? (
                          topSourcesWithShare.slice(0, 8).map((item) => (
                            <tr
                              key={item.source}
                              className="border-b border-[var(--border-soft)] last:border-0"
                            >
                              <td className="py-2 text-[var(--text-main)] font-medium">
                                {item.source}
                              </td>

                              <td className="py-2 px-3 text-right text-[var(--text-main)]">
                                {item.sessions.toLocaleString()}
                              </td>

                              <td className="py-2 px-3 text-right text-[var(--text-main)]">
                                {item.users.toLocaleString()}
                              </td>

                              <td className="py-2 text-right text-[var(--text-main)]">
                                {item.engagedSessions.toLocaleString()}
                              </td>

                              <td className="py-2 text-right text-[var(--text-main)]">
                                {item.sessions > 0
                                  ? (
                                      (item.engagedSessions / item.sessions) *
                                      100
                                    ).toFixed(1)
                                  : "0.0"}
                                %
                              </td>

                              <td className="py-2 text-right text-[var(--text-main)]">
                                {formatDuration(
                                  item.sessions > 0
                                    ? item.userEngagementDuration /
                                        item.sessions
                                    : 0,
                                )}
                              </td>

                              <td className="py-2 text-right text-[var(--text-main)]">
                                {item.share.toFixed(1)}%
                              </td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td
                              colSpan={7}
                              className="py-10 text-center text-xs text-[var(--text-muted)]"
                            >
                              No source data for the selected filters
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] p-4 shadow-sm sm:p-5">
                  <h3 className="text-sm font-black text-[var(--text-main)] mb-1">
                    Top Landing Pages
                  </h3>

                  <p className="text-xs text-[var(--text-muted)] mb-4">
                    Pages receiving the most sessions
                  </p>

                  <div className="overflow-x-auto overscroll-x-contain">
                    <table className="w-full min-w-[820px] whitespace-nowrap text-sm">
                      <thead>
                        <tr className="border-b border-[var(--border-soft)] text-xs text-[var(--text-muted)]">
                          <th className="text-left py-2 font-semibold">
                            Landing Page
                          </th>
                          <th className="text-right py-2 font-semibold">
                            Sessions
                          </th>
                          <th className="text-right py-2 font-semibold">
                            Users
                          </th>
                          <th className="text-right py-2 font-semibold">
                            Engaged Sessions
                          </th>
                          <th className="text-right py-2 font-semibold">
                            Engagement Rate
                          </th>
                          <th className="text-right py-2 font-semibold">
                            Avg Engagement Time
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {topLandingPages.length > 0 ? (
                          topLandingPages.slice(0, 8).map((item) => (
                            <tr
                              key={item.landingPage}
                              className="border-b border-[var(--border-soft)] last:border-0"
                            >
                              <td className="py-2 text-[var(--text-main)] font-medium max-w-[240px] truncate">
                                {item.landingPage}
                              </td>

                              <td className="py-2 text-right text-[var(--text-main)]">
                                {item.sessions.toLocaleString()}
                              </td>

                              <td className="py-2 text-right text-[var(--text-main)]">
                                {item.users.toLocaleString()}
                              </td>

                              <td className="py-2 text-right text-[var(--text-main)]">
                                {item.engagedSessions.toLocaleString()}
                              </td>

                              <td className="py-2 text-right text-[var(--text-main)]">
                                {item.sessions > 0
                                  ? (
                                      (item.engagedSessions / item.sessions) *
                                      100
                                    ).toFixed(1)
                                  : "0.0"}
                                %
                              </td>

                              <td className="py-2 text-right text-[var(--text-main)]">
                                {formatDuration(
                                  item.sessions > 0
                                    ? item.userEngagementDuration /
                                        item.sessions
                                    : 0,
                                )}
                              </td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td
                              colSpan={6}
                              className="py-10 text-center text-xs text-[var(--text-muted)]"
                            >
                              No landing page data for the selected filters
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {showExportModal && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4"
          role="presentation"
          onMouseDown={(event) => {
            if (event.currentTarget === event.target) setShowExportModal(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="traffic-export-title"
            className="max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-t-2xl border border-[var(--border-soft)] bg-[var(--card-bg)] shadow-xl sm:max-h-[90vh] sm:rounded-2xl"
          >
            <div className="flex items-start justify-between gap-3 border-b border-[var(--border-soft)] px-4 py-4 sm:px-6 sm:py-5">
              <div className="min-w-0">
                <h2
                  id="traffic-export-title"
                  className="text-lg font-black text-[var(--text-main)]"
                >
                  Customize Traffic Report
                </h2>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Choose the KPI cards, chart, and tables to include in the PDF.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowExportModal(false)}
                aria-label="Close export options"
                className="shrink-0 rounded-lg px-2 py-1 text-xl text-[var(--text-muted)] hover:bg-[var(--app-bg)]"
              >
                ×
              </button>
            </div>

            <div className="space-y-5 px-4 py-5 sm:px-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-[var(--text-muted)]">
                  {selectedReportItems.length} of{" "}
                  {ALL_TRAFFIC_REPORT_ITEMS.length} items selected
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedReportItems(ALL_TRAFFIC_REPORT_ITEMS)
                    }
                    className="text-xs font-semibold text-[var(--primary)]"
                  >
                    Select all
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedReportItems([])}
                    className="text-xs font-semibold text-[var(--text-muted)]"
                  >
                    Clear all
                  </button>
                </div>
              </div>

              {TRAFFIC_REPORT_GROUPS.map((group) => (
                <section key={group.title}>
                  <div className="mb-2 flex flex-col items-start justify-between gap-1 min-[420px]:flex-row min-[420px]:items-center">
                    <h3 className="text-sm font-black text-[var(--text-main)]">
                      {group.title}
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        const ids = group.items.map((item) => item.id);
                        const groupIsSelected = ids.every((id) =>
                          selectedReportItems.includes(id),
                        );
                        setSelectedReportItems((current) =>
                          groupIsSelected
                            ? current.filter((id) => !ids.includes(id))
                            : Array.from(new Set([...current, ...ids])),
                        );
                      }}
                      className="text-[11px] font-semibold text-[var(--primary)]"
                    >
                      {group.items.every((item) =>
                        selectedReportItems.includes(item.id),
                      )
                        ? "Clear section"
                        : "Select section"}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {group.items.map((item) => (
                      <label
                        key={item.id}
                        className="flex cursor-pointer items-center gap-3 rounded-xl border border-[var(--border-soft)] px-4 py-3 text-sm text-[var(--text-main)] hover:bg-[var(--app-bg)]"
                      >
                        <input
                          type="checkbox"
                          checked={selectedReportItems.includes(item.id)}
                          onChange={() => toggleReportItem(item.id)}
                          className="h-4 w-4 accent-[var(--primary)]"
                        />
                        {item.label}
                      </label>
                    ))}
                  </div>
                </section>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2 border-t border-[var(--border-soft)] px-4 py-4 sm:flex sm:justify-end sm:px-6">
              <button
                type="button"
                onClick={() => setShowExportModal(false)}
                className="w-full rounded-full border border-[var(--border-soft)] px-4 py-2 text-xs font-semibold text-[var(--text-main)] sm:w-auto"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={openReportPreview}
                disabled={selectedReportItems.length === 0}
                className="w-full rounded-full bg-[var(--primary)] px-5 py-2 text-xs font-semibold text-white transition hover:bg-[var(--primary-hover)] disabled:opacity-50 sm:w-auto"
              >
                Preview Report
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function TrafficAcquisitionPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[var(--app-bg)]">
          <div className="text-sm text-[var(--text-muted)]">
            Loading Traffic Acquisition...
          </div>
        </div>
      }
    >
      <TrafficPageContent />
    </Suspense>
  );
}