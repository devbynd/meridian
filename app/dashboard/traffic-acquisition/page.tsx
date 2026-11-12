"use client";

import Sidebar from "@/components/sidebar";
import { useSession } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { FileDown, Menu, RefreshCw, Settings2, X } from "lucide-react";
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

type TrafficAcquisitionApiResponse = {
  summary?: Partial<TrafficSummary>;
  dailyTrend?: TrafficTrendRow[];
  topSources?: TrafficSourceRow[];
  topLandingPages?: TrafficLandingPageRow[];
  availableSources?: string[];
  availableMediums?: string[];
  lastSyncedAt?: string | null;
};

type TrafficSyncApiResponse = {
  lastSyncedAt?: string | null;
};

type TrafficMetricKey =
  | "sessions"
  | "users"
  | "engagedSessions"
  | "engagementRate"
  | "avgEngagementTime"
  | "keyEvents";

type TrafficMetricValues = Record<TrafficMetricKey, number>;
type TrafficViewMode = "chart" | "table";
type TrafficMetricSection =
  | "summary"
  | "chart"
  | "performanceTable"
  | "topSources"
  | "topLandingPages";
type TrafficMetricSettings = Record<TrafficMetricSection, TrafficMetricKey[]>;

const EMPTY_SUMMARY: TrafficSummary = {
  sessions: 0,
  users: 0,
  keyEvents: 0,
  engagedSessions: 0,
  userEngagementDuration: 0,
};

const ALL_TRAFFIC_METRICS: TrafficMetricKey[] = [
  "sessions",
  "users",
  "engagedSessions",
  "engagementRate",
  "avgEngagementTime",
  "keyEvents",
];

const TRAFFIC_METRIC_LABELS: Record<TrafficMetricKey, string> = {
  sessions: "Sessions",
  users: "Users",
  engagedSessions: "Engaged Sessions",
  engagementRate: "Engagement Rate",
  avgEngagementTime: "Avg Engagement Time",
  keyEvents: "Key Events",
};

const TRAFFIC_METRIC_DESCRIPTIONS: Record<TrafficMetricKey, string> = {
  sessions: "From selected date range",
  users: "From selected date range",
  engagedSessions: "Sessions with meaningful engagement",
  engagementRate: "Engaged sessions as a share of sessions",
  avgEngagementTime: "Average engagement time per session",
  keyEvents: "GA4 events marked as key events",
};

const TRAFFIC_CHART_COLORS: Record<TrafficMetricKey, string> = {
  sessions: "#2563EB",
  users: "#16A34A",
  engagedSessions: "#F97316",
  engagementRate: "#DB2777",
  avgEngagementTime: "#7C3AED",
  keyEvents: "#0891B2",
};

const COUNT_TRAFFIC_METRICS: TrafficMetricKey[] = [
  "sessions",
  "users",
  "engagedSessions",
  "keyEvents",
];

const MAX_TREND_METRICS = 3;

const DEFAULT_TRAFFIC_METRIC_SETTINGS: TrafficMetricSettings = {
  summary: [...ALL_TRAFFIC_METRICS],
  chart: [...ALL_TRAFFIC_METRICS],
  performanceTable: [...ALL_TRAFFIC_METRICS],
  topSources: [
    "sessions",
    "users",
    "engagedSessions",
    "engagementRate",
    "avgEngagementTime",
  ],
  topLandingPages: [
    "sessions",
    "users",
    "engagedSessions",
    "engagementRate",
    "avgEngagementTime",
  ],
};

const TRAFFIC_METRIC_SECTIONS: Array<{
  key: TrafficMetricSection;
  title: string;
  description: string;
}> = [
  {
    key: "summary",
    title: "Summary Cards",
    description: "Choose the KPI cards shown above the trend.",
  },
  {
    key: "chart",
    title: "Trend Chart Choices",
    description: "Choose which metrics are available for chart comparison.",
  },
  {
    key: "performanceTable",
    title: "Daily Performance Table",
    description: "Choose the columns shown in the table view.",
  },
  {
    key: "topSources",
    title: "Top Sources",
    description: "Choose the metric columns shown for each source.",
  },
  {
    key: "topLandingPages",
    title: "Top Landing Pages",
    description: "Choose the metric columns shown for each landing page.",
  },
];

function getTrafficMetricValues(row: TrafficSummary): TrafficMetricValues {
  const sessions = Number(row.sessions || 0);
  const users = Number(row.users || 0);
  const engagedSessions = Number(row.engagedSessions || 0);
  const keyEvents = Number(row.keyEvents || 0);
  const userEngagementDuration = Number(row.userEngagementDuration || 0);

  return {
    sessions,
    users,
    engagedSessions,
    engagementRate: sessions > 0 ? (engagedSessions / sessions) * 100 : 0,
    avgEngagementTime:
      sessions > 0 ? userEngagementDuration / sessions : 0,
    keyEvents,
  };
}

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
  const [viewMode, setViewMode] = useState<TrafficViewMode>("chart");
  const [metricSettings, setMetricSettings] =
    useState<TrafficMetricSettings>(DEFAULT_TRAFFIC_METRIC_SETTINGS);
  const [trendMetrics, setTrendMetrics] = useState<TrafficMetricKey[]>([
    "sessions",
  ]);
  const [chartSelectionMessage, setChartSelectionMessage] = useState("");
  const [draftMetricSettings, setDraftMetricSettings] =
    useState<TrafficMetricSettings>(DEFAULT_TRAFFIC_METRIC_SETTINGS);
  const [showMetricSettingsModal, setShowMetricSettingsModal] = useState(false);
  const [metricSettingsMessage, setMetricSettingsMessage] = useState("");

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

  const readJsonSafe = async <T,>(response: Response): Promise<T> => {
    const text = await response.text();
    let data: unknown = {};
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      throw new Error(
        `The server returned an invalid response (${response.status}).`,
      );
    }
    if (!response.ok) {
      const responseError =
        typeof data === "object" &&
        data !== null &&
        "error" in data &&
        typeof data.error === "string"
          ? data.error
          : null;
      throw new Error(responseError || `Request failed (${response.status}).`);
    }
    return data as T;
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

      const data = await readJsonSafe<TrafficAcquisitionApiResponse>(res);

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

      const data = await readJsonSafe<TrafficSyncApiResponse>(res);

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

  const summaryMetricValues = getTrafficMetricValues(summary);
  const totalSessions = summaryMetricValues.sessions;

  const sourceOptions = availableSources;

  const formatTrafficMetric = (metric: TrafficMetricKey, value: number) => {
    if (metric === "engagementRate") return `${value.toFixed(1)}%`;
    if (metric === "avgEngagementTime") return formatDuration(value);
    return Math.round(value).toLocaleString();
  };

  const formatCompactNumber = (value: number) =>
    new Intl.NumberFormat("en-US", {
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(Number(value || 0));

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

  const topSourcesWithShare = topSources.map((source) => ({
    ...source,
    ...getTrafficMetricValues(source),
    share: totalSessions > 0 ? (source.sessions / totalSessions) * 100 : 0,
  }));

  const normalizedDailyTrendData = dailyTrendData.map((item) => ({
    ...item,
    ...getTrafficMetricValues(item),
  }));

  const normalizedLandingPageData = topLandingPages.map((item) => ({
    ...item,
    ...getTrafficMetricValues(item),
  }));

  const availableTrendMetrics = metricSettings.chart;

  const toggleTrendMetric = (metric: TrafficMetricKey) => {
    setChartSelectionMessage("");
    setTrendMetrics((current) => {
      if (current.includes(metric)) {
        if (current.length === 1) {
          setChartSelectionMessage("Keep at least one metric selected.");
          return current;
        }
        return current.filter((item) => item !== metric);
      }

      if (current.length >= MAX_TREND_METRICS) {
        setChartSelectionMessage("You can compare up to 3 metrics at a time.");
        return current;
      }

      return [...current, metric];
    });
  };

  const openMetricSettings = () => {
    setDraftMetricSettings({
      summary: [...metricSettings.summary],
      chart: [...metricSettings.chart],
      performanceTable: [...metricSettings.performanceTable],
      topSources: [...metricSettings.topSources],
      topLandingPages: [...metricSettings.topLandingPages],
    });
    setMetricSettingsMessage("");
    setShowMetricSettingsModal(true);
  };

  const toggleDashboardMetric = (
    section: TrafficMetricSection,
    metric: TrafficMetricKey,
  ) => {
    setMetricSettingsMessage("");
    setDraftMetricSettings((current) => {
      const selectedMetrics = current[section];
      return {
        ...current,
        [section]: selectedMetrics.includes(metric)
          ? selectedMetrics.filter((item) => item !== metric)
          : [...selectedMetrics, metric],
      };
    });
  };

  const setAllSectionMetrics = (
    section: TrafficMetricSection,
    metrics: TrafficMetricKey[],
  ) => {
    setDraftMetricSettings((current) => ({
      ...current,
      [section]: [...metrics],
    }));
    setMetricSettingsMessage("");
  };

  const resetDashboardMetricSettings = () => {
    setDraftMetricSettings({
      summary: [...DEFAULT_TRAFFIC_METRIC_SETTINGS.summary],
      chart: [...DEFAULT_TRAFFIC_METRIC_SETTINGS.chart],
      performanceTable: [
        ...DEFAULT_TRAFFIC_METRIC_SETTINGS.performanceTable,
      ],
      topSources: [...DEFAULT_TRAFFIC_METRIC_SETTINGS.topSources],
      topLandingPages: [
        ...DEFAULT_TRAFFIC_METRIC_SETTINGS.topLandingPages,
      ],
    });
    setMetricSettingsMessage("");
  };

  const saveDashboardMetricSettings = () => {
    if (draftMetricSettings.chart.length === 0) {
      setMetricSettingsMessage(
        "Select at least one metric for the Traffic Trend chart.",
      );
      return;
    }

    setMetricSettings({
      summary: [...draftMetricSettings.summary],
      chart: [...draftMetricSettings.chart],
      performanceTable: [...draftMetricSettings.performanceTable],
      topSources: [...draftMetricSettings.topSources],
      topLandingPages: [...draftMetricSettings.topLandingPages],
    });
    setShowMetricSettingsModal(false);
    setMetricSettingsMessage("");
  };

  useEffect(() => {
    setTrendMetrics((current) => {
      const supported = current.filter((metric) =>
        availableTrendMetrics.includes(metric),
      );

      return supported.length > 0
        ? supported.slice(0, MAX_TREND_METRICS)
        : availableTrendMetrics.length > 0
          ? [availableTrendMetrics[0]]
          : [];
    });
  }, [availableTrendMetrics]);

  useEffect(() => {
    if (!showMetricSettingsModal) return;

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setShowMetricSettingsModal(false);
    };

    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [showMetricSettingsModal]);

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
      trendMetric: trendMetrics[0] || "sessions",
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
                  onClick={openMetricSettings}
                  disabled={!clientId || loading}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-[var(--border-soft)] bg-[var(--card-bg)] px-4 py-2 text-xs font-semibold text-[var(--text-main)] transition hover:border-[var(--primary)] hover:text-[var(--primary)] disabled:opacity-50 sm:w-auto"
                >
                  <Settings2 className="h-3.5 w-3.5" />
                  Customize Metrics
                </button>
                <button
                  type="button"
                  onClick={() => setShowExportModal(true)}
                  disabled={!clientId || loading}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-[var(--border-soft)] bg-[var(--card-bg)] px-4 py-2 text-xs font-semibold text-[var(--text-main)] transition hover:bg-[var(--app-bg)] disabled:opacity-50 sm:w-auto"
                >
                  <FileDown className="h-3.5 w-3.5" />
                  Export Report
                </button>
                <button
                  type="button"
                  onClick={refreshAnalytics}
                  disabled={syncing || !clientId}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[var(--primary-hover)] disabled:opacity-50 sm:w-auto"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`}
                  />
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
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label htmlFor="traffic-type-filter" className="block text-xs font-semibold text-[var(--text-main)] mb-1">
                  Traffic Type
                </label>

                <select
                  id="traffic-type-filter"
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
                <label htmlFor="traffic-source-filter" className="block text-xs font-semibold text-[var(--text-main)] mb-1">
                  Source
                </label>

                <select
                  id="traffic-source-filter"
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
                <label htmlFor="traffic-medium-filter" className="block text-xs font-semibold text-[var(--text-main)] mb-1">
                  Medium
                </label>

                <select
                  id="traffic-medium-filter"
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
              {metricSettings.summary.length > 0 && (
                <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                  {metricSettings.summary.map((metric) => (
                    <div
                      key={metric}
                      className="rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] p-4 shadow-sm"
                    >
                      <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                        {TRAFFIC_METRIC_LABELS[metric]}
                      </p>
                      <p className="text-2xl font-black text-[var(--text-main)]">
                        {formatTrafficMetric(
                          metric,
                          summaryMetricValues[metric],
                        )}
                      </p>
                      <p className="mt-1 text-xs text-[var(--text-muted)]">
                        {TRAFFIC_METRIC_DESCRIPTIONS[metric]}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              <div className="mb-6 rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] p-4 shadow-sm sm:p-5">
                <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h3 className="text-sm font-black text-[var(--text-main)]">
                      Traffic Trend
                    </h3>
                    <p className="mt-1 text-xs text-[var(--text-muted)]">
                      Compare daily acquisition metrics over the selected period
                    </p>
                  </div>

                  <div
                    className="inline-flex w-fit rounded-lg border border-[var(--border-soft)] bg-[var(--app-bg)] p-1"
                    role="group"
                    aria-label="Traffic trend view"
                  >
                    {(["chart", "table"] as TrafficViewMode[]).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setViewMode(mode)}
                        aria-pressed={viewMode === mode}
                        className={`min-w-16 rounded-md px-3 py-1.5 text-xs font-semibold capitalize transition ${
                          viewMode === mode
                            ? "bg-[var(--card-bg)] text-[var(--text-main)] shadow-sm"
                            : "text-[var(--text-muted)]"
                        }`}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>
                </div>

                {viewMode === "chart" ? (
                  <>
                    <div className="mb-2 flex flex-wrap gap-2">
                      {availableTrendMetrics.map((metric) => {
                        const selected = trendMetrics.includes(metric);
                        return (
                          <button
                            key={metric}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => toggleTrendMetric(metric)}
                            className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                              selected
                                ? "border-transparent bg-[var(--text-main)] text-[var(--card-bg)]"
                                : "border-[var(--border-soft)] text-[var(--text-muted)] hover:text-[var(--text-main)]"
                            }`}
                          >
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{
                                backgroundColor: TRAFFIC_CHART_COLORS[metric],
                              }}
                            />
                            {TRAFFIC_METRIC_LABELS[metric]}
                          </button>
                        );
                      })}
                    </div>
                    <div className="mb-4 flex min-h-5 flex-wrap items-center justify-between gap-2">
                      <p className="text-[10px] text-[var(--text-muted)]">
                        Select up to 3 metrics to compare.
                      </p>
                      {chartSelectionMessage && (
                        <p
                          role="status"
                          className="text-[10px] font-semibold text-amber-600"
                        >
                          {chartSelectionMessage}
                        </p>
                      )}
                    </div>

                    {normalizedDailyTrendData.length > 0 ? (
                      <div className="min-w-0 pb-2">
                        <div className="h-64 min-w-0 sm:h-80">
                          <ResponsiveContainer width="100%" height="100%">
                            <LineChart
                              data={normalizedDailyTrendData}
                              margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                            >
                              <CartesianGrid
                                strokeDasharray="3 3"
                                stroke="var(--border-soft)"
                              />
                              <XAxis
                                dataKey="date"
                                tickFormatter={formatChartDate}
                                interval="preserveStartEnd"
                                tick={{
                                  fontSize: 10,
                                  fill: "var(--text-muted)",
                                }}
                                axisLine={false}
                                tickLine={false}
                              />
                              <YAxis
                                yAxisId="count"
                                orientation="left"
                                hide={
                                  !trendMetrics.some((metric) =>
                                    COUNT_TRAFFIC_METRICS.includes(metric),
                                  )
                                }
                                tickFormatter={(value: number) =>
                                  formatCompactNumber(value)
                                }
                                tick={{
                                  fontSize: 10,
                                  fill: "var(--text-muted)",
                                }}
                                axisLine={false}
                                tickLine={false}
                                width={52}
                              />
                              <YAxis
                                yAxisId="rateTime"
                                orientation="right"
                                hide={
                                  !trendMetrics.some(
                                    (metric) =>
                                      !COUNT_TRAFFIC_METRICS.includes(metric),
                                  )
                                }
                                tickFormatter={(value: number) =>
                                  formatCompactNumber(value)
                                }
                                tick={{
                                  fontSize: 10,
                                  fill: "var(--text-muted)",
                                }}
                                axisLine={false}
                                tickLine={false}
                                width={52}
                              />
                              <Tooltip
                                labelFormatter={(label) =>
                                  formatDisplayDate(String(label))
                                }
                                formatter={(value, name) => {
                                  const metric = name as TrafficMetricKey;
                                  return [
                                    formatTrafficMetric(
                                      metric,
                                      Number(value || 0),
                                    ),
                                    TRAFFIC_METRIC_LABELS[metric] || name,
                                  ];
                                }}
                                contentStyle={{
                                  borderRadius: "8px",
                                  borderColor: "var(--border-soft)",
                                  fontSize: "12px",
                                }}
                              />
                              {trendMetrics.map((metric) => (
                                <Line
                                  key={metric}
                                  type="monotone"
                                  dataKey={metric}
                                  yAxisId={
                                    COUNT_TRAFFIC_METRICS.includes(metric)
                                      ? "count"
                                      : "rateTime"
                                  }
                                  stroke={TRAFFIC_CHART_COLORS[metric]}
                                  strokeWidth={3}
                                  dot={false}
                                  activeDot={{ r: 5 }}
                                />
                              ))}
                            </LineChart>
                          </ResponsiveContainer>
                        </div>
                      </div>
                    ) : (
                      <div className="flex h-48 items-center justify-center rounded-lg bg-[var(--app-bg)]">
                        <p className="text-xs text-[var(--text-muted)]">
                          No traffic data for this date range
                        </p>
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <div className="sm:hidden">
                    {normalizedDailyTrendData.length > 0 ? (
                      <div className="space-y-3">
                        {normalizedDailyTrendData.map((item) => (
                          <article
                            key={item.date}
                            className="rounded-lg border border-[var(--border-soft)] p-4"
                          >
                            <p className="text-xs font-semibold text-[var(--text-main)]">
                              {formatDisplayDate(item.date)}
                            </p>
                            <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-xs">
                              {metricSettings.performanceTable.map((metric) => (
                                <div key={metric}>
                                  <p className="text-[10px] uppercase tracking-wide text-[var(--text-muted)]">
                                    {TRAFFIC_METRIC_LABELS[metric]}
                                  </p>
                                  <p className="mt-1 text-[var(--text-main)]">
                                    {formatTrafficMetric(metric, item[metric])}
                                  </p>
                                </div>
                              ))}
                            </div>
                          </article>
                        ))}
                      </div>
                    ) : (
                      <p className="py-10 text-center text-xs text-[var(--text-muted)]">
                        No traffic data for this date range
                      </p>
                    )}
                    </div>

                    <div className="hidden max-w-full overflow-x-auto overscroll-x-contain sm:block">
                    <table
                      className="w-full text-sm"
                      style={{
                        minWidth: `${Math.max(
                          640,
                          150 + metricSettings.performanceTable.length * 140,
                        )}px`,
                      }}
                    >
                      <thead>
                        <tr className="border-b border-[var(--border-soft)] text-xs text-[var(--text-muted)]">
                          <th className="py-2 text-left font-semibold">Date</th>
                          {metricSettings.performanceTable.map((metric) => (
                            <th
                              key={metric}
                              className="whitespace-nowrap px-3 py-2 text-right font-semibold"
                            >
                              {TRAFFIC_METRIC_LABELS[metric]}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {normalizedDailyTrendData.length > 0 ? (
                          normalizedDailyTrendData.map((item) => (
                            <tr
                              key={item.date}
                              className="border-b border-[var(--border-soft)] last:border-0"
                            >
                              <td className="whitespace-nowrap py-2 font-medium text-[var(--text-main)]">
                                {formatDisplayDate(item.date)}
                              </td>
                              {metricSettings.performanceTable.map((metric) => (
                                <td
                                  key={metric}
                                  className="whitespace-nowrap px-3 py-2 text-right text-[var(--text-main)]"
                                >
                                  {formatTrafficMetric(metric, item[metric])}
                                </td>
                              ))}
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td
                              colSpan={
                                metricSettings.performanceTable.length + 1
                              }
                              className="py-10 text-center text-xs text-[var(--text-muted)]"
                            >
                              No traffic data for this date range
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                    </div>
                  </>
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

                  <div className="sm:hidden">
                    {topSourcesWithShare.length > 0 ? (
                      <div className="space-y-3">
                        {topSourcesWithShare.slice(0, 8).map((item) => (
                          <article
                            key={item.source}
                            className="rounded-lg border border-[var(--border-soft)] p-4"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <p className="min-w-0 break-words text-sm font-semibold text-[var(--text-main)]">
                                {item.source}
                              </p>
                              <span className="shrink-0 text-xs font-semibold text-[var(--text-main)]">
                                {item.share.toFixed(1)}%
                              </span>
                            </div>
                            <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-xs">
                              {metricSettings.topSources.map((metric) => (
                                <div key={metric}>
                                  <p className="text-[10px] uppercase tracking-wide text-[var(--text-muted)]">
                                    {TRAFFIC_METRIC_LABELS[metric]}
                                  </p>
                                  <p className="mt-1 text-[var(--text-main)]">
                                    {formatTrafficMetric(metric, item[metric])}
                                  </p>
                                </div>
                              ))}
                            </div>
                          </article>
                        ))}
                      </div>
                    ) : (
                      <p className="py-10 text-center text-xs text-[var(--text-muted)]">
                        No source data for the selected filters
                      </p>
                    )}
                  </div>

                  <div className="hidden overflow-x-auto overscroll-x-contain sm:block">
                    <table
                      className="w-full whitespace-nowrap text-sm"
                      style={{
                        minWidth: `${Math.max(
                          640,
                          220 + metricSettings.topSources.length * 140,
                        )}px`,
                      }}
                    >
                      <thead>
                        <tr className="border-b border-[var(--border-soft)] text-xs text-[var(--text-muted)]">
                          <th className="text-left py-2 font-semibold">
                            Source
                          </th>
                          {metricSettings.topSources.map((metric) => (
                            <th
                              key={metric}
                              className="px-3 py-2 text-right font-semibold"
                            >
                              {TRAFFIC_METRIC_LABELS[metric]}
                            </th>
                          ))}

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

                              {metricSettings.topSources.map((metric) => (
                                <td
                                  key={metric}
                                  className="px-3 py-2 text-right text-[var(--text-main)]"
                                >
                                  {formatTrafficMetric(metric, item[metric])}
                                </td>
                              ))}

                              <td className="py-2 text-right text-[var(--text-main)]">
                                {item.share.toFixed(1)}%
                              </td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td
                              colSpan={metricSettings.topSources.length + 2}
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

                  <div className="sm:hidden">
                    {normalizedLandingPageData.length > 0 ? (
                      <div className="space-y-3">
                        {normalizedLandingPageData.slice(0, 8).map((item) => (
                          <article
                            key={item.landingPage}
                            className="rounded-lg border border-[var(--border-soft)] p-4"
                          >
                            <p className="break-words text-sm font-semibold text-[var(--text-main)]">
                              {item.landingPage}
                            </p>
                            <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-xs">
                              {metricSettings.topLandingPages.map((metric) => (
                                <div key={metric}>
                                  <p className="text-[10px] uppercase tracking-wide text-[var(--text-muted)]">
                                    {TRAFFIC_METRIC_LABELS[metric]}
                                  </p>
                                  <p className="mt-1 text-[var(--text-main)]">
                                    {formatTrafficMetric(metric, item[metric])}
                                  </p>
                                </div>
                              ))}
                            </div>
                          </article>
                        ))}
                      </div>
                    ) : (
                      <p className="py-10 text-center text-xs text-[var(--text-muted)]">
                        No landing page data for the selected filters
                      </p>
                    )}
                  </div>

                  <div className="hidden overflow-x-auto overscroll-x-contain sm:block">
                    <table
                      className="w-full whitespace-nowrap text-sm"
                      style={{
                        minWidth: `${Math.max(
                          640,
                          240 + metricSettings.topLandingPages.length * 140,
                        )}px`,
                      }}
                    >
                      <thead>
                        <tr className="border-b border-[var(--border-soft)] text-xs text-[var(--text-muted)]">
                          <th className="text-left py-2 font-semibold">
                            Landing Page
                          </th>
                          {metricSettings.topLandingPages.map((metric) => (
                            <th
                              key={metric}
                              className="px-3 py-2 text-right font-semibold"
                            >
                              {TRAFFIC_METRIC_LABELS[metric]}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {normalizedLandingPageData.length > 0 ? (
                          normalizedLandingPageData.slice(0, 8).map((item) => (
                            <tr
                              key={item.landingPage}
                              className="border-b border-[var(--border-soft)] last:border-0"
                            >
                              <td className="py-2 text-[var(--text-main)] font-medium max-w-[240px] truncate">
                                {item.landingPage}
                              </td>

                              {metricSettings.topLandingPages.map((metric) => (
                                <td
                                  key={metric}
                                  className="px-3 py-2 text-right text-[var(--text-main)]"
                                >
                                  {formatTrafficMetric(metric, item[metric])}
                                </td>
                              ))}
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td
                              colSpan={
                                metricSettings.topLandingPages.length + 1
                              }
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

      {showMetricSettingsModal && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4"
          role="presentation"
          onMouseDown={(event) => {
            if (event.currentTarget === event.target) {
              setShowMetricSettingsModal(false);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="traffic-metric-settings-title"
            className="max-h-[92dvh] w-full max-w-4xl overflow-hidden rounded-t-2xl border border-[var(--border-soft)] bg-[var(--card-bg)] shadow-xl sm:max-h-[90vh] sm:rounded-2xl"
          >
            <div className="flex items-start justify-between gap-3 border-b border-[var(--border-soft)] px-4 py-4 sm:px-6 sm:py-5">
              <div className="min-w-0">
                <h2
                  id="traffic-metric-settings-title"
                  className="text-lg font-black text-[var(--text-main)]"
                >
                  Customize Metrics
                </h2>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Choose which metrics appear in each Traffic Acquisition
                  section.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowMetricSettingsModal(false)}
                aria-label="Close metric settings"
                title="Close"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[var(--text-muted)] transition hover:bg-[var(--app-bg)] hover:text-[var(--text-main)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-[calc(92dvh-154px)] overflow-y-auto px-4 py-5 sm:max-h-[calc(90vh-154px)] sm:px-6">
              {TRAFFIC_METRIC_SECTIONS.map((section, index) => (
                <section
                  key={section.key}
                  className={
                    index === 0
                      ? "pb-5"
                      : "border-t border-[var(--border-soft)] py-5"
                  }
                >
                  <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <h3 className="text-sm font-black text-[var(--text-main)]">
                        {section.title}
                      </h3>
                      <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                        {section.description}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          setAllSectionMetrics(section.key, ALL_TRAFFIC_METRICS)
                        }
                        className="text-[11px] font-semibold text-[var(--primary)]"
                      >
                        Select All
                      </button>
                      <button
                        type="button"
                        onClick={() => setAllSectionMetrics(section.key, [])}
                        className="text-[11px] font-semibold text-[var(--text-muted)]"
                      >
                        Clear All
                      </button>
                      <span className="rounded-full bg-[var(--app-bg)] px-2.5 py-1 text-[10px] font-semibold text-[var(--text-muted)]">
                        {draftMetricSettings[section.key].length} selected
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {ALL_TRAFFIC_METRICS.map((metric) => {
                      const selected =
                        draftMetricSettings[section.key].includes(metric);
                      return (
                        <label
                          key={metric}
                          className={`flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 text-xs font-semibold transition ${
                            selected
                              ? "border-[var(--primary)] bg-[var(--app-bg)] text-[var(--text-main)]"
                              : "border-[var(--border-soft)] text-[var(--text-main)] hover:bg-[var(--app-bg)]"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={selected}
                            onChange={() =>
                              toggleDashboardMetric(section.key, metric)
                            }
                            className="h-4 w-4 shrink-0 accent-[var(--primary)]"
                          />
                          <span>{TRAFFIC_METRIC_LABELS[metric]}</span>
                        </label>
                      );
                    })}
                  </div>
                </section>
              ))}

              <div className="min-h-5" aria-live="polite">
                {metricSettingsMessage && (
                  <p className="text-xs font-semibold text-amber-600">
                    {metricSettingsMessage}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-col-reverse gap-2 border-t border-[var(--border-soft)] px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <button
                type="button"
                onClick={resetDashboardMetricSettings}
                className="rounded-full px-4 py-2 text-xs font-semibold text-[var(--text-muted)] transition hover:bg-[var(--app-bg)] hover:text-[var(--text-main)]"
              >
                Reset to Default
              </button>
              <div className="grid grid-cols-2 gap-2 sm:flex">
                <button
                  type="button"
                  onClick={() => setShowMetricSettingsModal(false)}
                  className="rounded-full border border-[var(--border-soft)] px-4 py-2 text-xs font-semibold text-[var(--text-main)]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={saveDashboardMetricSettings}
                  className="rounded-full bg-[var(--primary)] px-5 py-2 text-xs font-semibold text-white transition hover:bg-[var(--primary-hover)]"
                >
                  Save Changes
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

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
                title="Close"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[var(--text-muted)] transition hover:bg-[var(--app-bg)] hover:text-[var(--text-main)]"
              >
                <X className="h-4 w-4" />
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
