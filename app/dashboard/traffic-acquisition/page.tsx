"use client";

import { fetchAnalytics, invalidateAnalytics } from "@/lib/analytics-request-cache";

import Sidebar, { useSidebarCollapse } from "@/components/sidebar";
import { useSession } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import {
  Activity,
  CalendarDays,
  Clock3,
  FileDown,
  Flag,
  Globe,
  Link2,
  Menu,
  MousePointerClick,
  PanelsTopLeft,
  RefreshCw,
  Settings2,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { StudioComparisonChart } from "@/components/studio-comparison-chart";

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
  sessions: "var(--studio-spark-info)",
  users: "var(--studio-good)",
  engagedSessions: "var(--studio-accent)",
  engagementRate: "var(--studio-traffic-rate)",
  avgEngagementTime: "var(--studio-traffic-duration)",
  keyEvents: "var(--studio-traffic-events)",
};

const TRAFFIC_METRIC_ICONS: Record<TrafficMetricKey, LucideIcon> = {
  sessions: Globe,
  users: Users,
  engagedSessions: MousePointerClick,
  engagementRate: Activity,
  avgEngagementTime: Clock3,
  keyEvents: Flag,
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
    avgEngagementTime: sessions > 0 ? userEngagementDuration / sessions : 0,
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

function TrafficTrendChart({
  data,
  metrics,
  formatTick,
  formatDate,
  formatCompact,
  formatMetric,
}: {
  data: (TrafficTrendRow & TrafficMetricValues)[];
  metrics: TrafficMetricKey[];
  formatTick: (value: string) => string;
  formatDate: (value: string) => string;
  formatCompact: (value: number) => string;
  formatMetric: (metric: TrafficMetricKey, value: number) => string;
}) {
  return (
    <StudioComparisonChart<TrafficMetricKey>
      data={data}
      metrics={metrics}
      colors={TRAFFIC_CHART_COLORS}
      labels={TRAFFIC_METRIC_LABELS}
      axes={[
        { id: "count", orientation: "left", width: 46, tickFormatter: formatCompact },
        { id: "rateTime", orientation: "right", width: 46, tickFormatter: formatCompact },
      ]}
      axisForMetric={(metric) => COUNT_TRAFFIC_METRICS.includes(metric) ? "count" : "rateTime"}
      formatTick={formatTick}
      formatDate={formatDate}
      formatMetric={(metric, value) => formatMetric(metric, value || 0)}
    />
  );
}

function TrafficPageContent() {
  const { data: session, status } = useSession();
  const userId = (session?.user as { id?: string } | undefined)?.id;
  const router = useRouter();
  const searchParams = useSearchParams();

  const clientId = searchParams.get("clientId");

  const [sidebarCollapsed, setSidebarCollapsed] = useSidebarCollapse();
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

  const requestedStart = searchParams.get("start");
  const requestedEnd = searchParams.get("end");
  const validRequestedRange = Boolean(
    requestedStart && requestedEnd &&
    /^\d{4}-\d{2}-\d{2}$/.test(requestedStart) &&
    /^\d{4}-\d{2}-\d{2}$/.test(requestedEnd) &&
    requestedStart <= requestedEnd &&
    formatDateLocal(parseDateLocal(requestedStart)) === requestedStart &&
    formatDateLocal(parseDateLocal(requestedEnd)) === requestedEnd,
  );
  const [startDate, setStartDate] = useState(
    (validRequestedRange && requestedStart) || formatDateLocal(
      new Date(new Date().getFullYear(), new Date().getMonth(), 1),
    ),
  );
  const [endDate, setEndDate] = useState((validRequestedRange && requestedEnd) || formatDateLocal(new Date()));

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
  >(validRequestedRange ? "custom" : "thisMonth");
  const [dateError, setDateError] = useState("");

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
      const res = await fetchAnalytics(userId, `/api/ga4/traffic-acquisition?clientId=${clientId}&start=${appliedStartDate}&end=${appliedEndDate}&trafficType=${trafficType}&source=${encodeURIComponent(selectedSource)}&medium=${encodeURIComponent(selectedMedium)}`);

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
    userId,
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
      invalidateAnalytics(clientId);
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
      <div className="min-h-screen flex items-center justify-center bg-canvas">
        <div className="text-sm text-muted">
          Loading Traffic Acquisition...
        </div>
      </div>
    );
  }

  const dateToolbar = (
    <details className="studio-range-control studio-analytics-range">
      <summary
        className="studio-secondary"
        aria-label={`Date range, ${formatDisplayDate(appliedStartDate)} to ${formatDisplayDate(appliedEndDate)}`}
      >
        <CalendarDays size={16} />
        <span>
          {datePreset === "last7" ? (
            "Last 7 days"
          ) : datePreset === "last30" ? (
            "Last 30 days"
          ) : datePreset === "thisMonth" ? (
            "This month"
          ) : (
            <>
              {formatChartDate(appliedStartDate)}{" – "}
              {formatChartDate(appliedEndDate)}
            </>
          )}
        </span>
      </summary>
      <div className="studio-tile studio-range-panel">
        <p className="text-sm font-semibold">Date range</p>
        <div className="grid min-w-0 grid-cols-2 gap-2">
          <label className="grid min-w-0 gap-1 text-xs text-muted">
            From
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setDatePreset("custom");
              }}
              className="studio-field min-h-9 px-2 text-xs"
            />
          </label>
          <label className="grid min-w-0 gap-1 text-xs text-muted">
            To
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setDatePreset("custom");
              }}
              className="studio-field min-h-9 px-2 text-xs"
            />
          </label>
        </div>
        <div className="studio-analytics-presets flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => {
              const { start: startValue, end: endValue } = getPresetRange(7);

              setStartDate(startValue);
              setEndDate(endValue);
              setAppliedStartDate(startValue);
              setAppliedEndDate(endValue);
              setDatePreset("last7");
              setDateError("");
            }}
            aria-pressed={datePreset === "last7"}
            className="studio-secondary min-h-8 px-2.5 py-1 text-xs"
          >
            Last 7 days
          </button>

          <button
            type="button"
            onClick={() => {
              const { start: startValue, end: endValue } = getPresetRange(30);

              setStartDate(startValue);
              setEndDate(endValue);
              setAppliedStartDate(startValue);
              setAppliedEndDate(endValue);
              setDatePreset("last30");
              setDateError("");
            }}
            aria-pressed={datePreset === "last30"}
            className="studio-secondary min-h-8 px-2.5 py-1 text-xs"
          >
            Last 30 days
          </button>

          <button
            type="button"
            onClick={() => {
              const end = new Date();
              const start = new Date(end.getFullYear(), end.getMonth(), 1);

              const startValue = formatDateLocal(start);
              const endValue = formatDateLocal(end);

              setStartDate(startValue);
              setEndDate(endValue);
              setAppliedStartDate(startValue);
              setAppliedEndDate(endValue);
              setDatePreset("thisMonth");
              setDateError("");
            }}
            aria-pressed={datePreset === "thisMonth"}
            className="studio-secondary min-h-8 px-2.5 py-1 text-xs"
          >
            This month
          </button>

          <button
            type="button"
            onClick={() => {
              if (!startDate || !endDate || startDate > endDate) {
                setDateError("Choose a valid date range before applying.");
                return;
              }
              setAppliedStartDate(startDate);
              setAppliedEndDate(endDate);
              setDatePreset("custom");
              setDateError("");
            }}
            className="studio-primary min-h-8 px-3 py-1 text-xs"
          >
            Apply
          </button>
        </div>
        {dateError && (
          <p role="alert" className="mt-2 text-xs text-warning">
            {dateError}
          </p>
        )}
      </div>
    </details>
  );

  return (
    <div className="flex min-h-screen min-w-0 bg-canvas">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed((prev) => !prev)}
        mobileOpen={mobileSidebarOpen}
        onMobileClose={() => setMobileSidebarOpen(false)}
        headerActions={dateToolbar}
      />

      <main className="min-w-0 flex-1">
        <div className="studio-page studio-analytics-page">
          <button
            type="button"
            aria-label="Open navigation"
            onClick={() => setMobileSidebarOpen(true)}
            className="studio-menu-trigger min-[1201px]:hidden"
          >
            <Menu size={18} />
          </button>
          <div className="studio-compact-toolbar">{dateToolbar}</div>
          <header className="studio-analytics-heading">
            <div className="min-w-0">
              <h1 className="studio-heading">Traffic Acquisition</h1>
              <p className="mt-1.5 text-sm text-muted">
                Google Analytics 4 ·{" "}
                <time dateTime={appliedStartDate}>
                  {formatDisplayDate(appliedStartDate)}
                </time>
                {" – "}
                <time dateTime={appliedEndDate}>
                  {formatDisplayDate(appliedEndDate)}
                </time>
              </p>
            </div>
            <div className="grid gap-2">
              <p className="text-xs text-muted sm:text-right">
                Last analytics sync{" "}
                {lastUpdated ? (
                  <time dateTime={lastUpdated} className="font-medium text-ink">
                    {formatDisplayDateTime(lastUpdated)}
                  </time>
                ) : (
                  "Not synced this session"
                )}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={openMetricSettings}
                  disabled={!clientId || loading}
                  className="studio-secondary"
                >
                  <Settings2 size={15} />
                  Customize metrics
                </button>
                <button
                  type="button"
                  onClick={() => setShowExportModal(true)}
                  disabled={!clientId || loading}
                  className="studio-secondary"
                >
                  <FileDown size={15} />
                  Export report
                </button>
                <button
                  type="button"
                  onClick={refreshAnalytics}
                  disabled={syncing || !clientId}
                  className="studio-primary"
                >
                  <RefreshCw
                    size={15}
                    className={syncing ? "motion-safe:animate-spin" : undefined}
                  />
                  {syncing ? "Refreshing…" : "Refresh data"}
                </button>
              </div>
            </div>
          </header>

          {error && (
            <p
              role="alert"
              className="studio-analytics-notice bg-accent-wash text-accent-ink"
            >
              {error}
            </p>
          )}
          <div
            className="studio-tile studio-traffic-panel px-4 py-3.5 sm:px-5"
            role="group"
            aria-label="Traffic filters"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="traffic-type-filter"
                  className="mb-1.5 block text-xs font-semibold text-muted"
                >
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
                  className="studio-field min-h-10 border-edge"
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
                <label
                  htmlFor="traffic-source-filter"
                  className="mb-1.5 block text-xs font-semibold text-muted"
                >
                  Source
                </label>

                <select
                  id="traffic-source-filter"
                  value={selectedSource}
                  onChange={(e) => setSelectedSource(e.target.value)}
                  className="studio-field min-h-10 border-edge"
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
                <label
                  htmlFor="traffic-medium-filter"
                  className="mb-1.5 block text-xs font-semibold text-muted"
                >
                  Medium
                </label>

                <select
                  id="traffic-medium-filter"
                  value={selectedMedium}
                  onChange={(e) => setSelectedMedium(e.target.value)}
                  className="studio-field min-h-10 border-edge"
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
            <div className="studio-tile studio-traffic-panel p-6 text-center sm:p-8">
              <h2 className="text-lg font-black text-ink mb-2">
                No client selected
              </h2>
              <p className="text-sm text-muted">
                Select a workspace from the top bar to view Traffic Acquisition
                data.
              </p>
            </div>
          ) : loading ? (
            <div className="studio-tile studio-traffic-panel p-6 text-center sm:p-8">
              <p className="text-sm text-muted" role="status">
                Loading traffic acquisition…
              </p>
            </div>
          ) : (
            <div className="grid min-w-0 gap-4">
              {metricSettings.summary.length > 0 && (
                <div
                  className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2 md:grid-cols-3 md:gap-4"
                  aria-label="Traffic metrics"
                >
                  {metricSettings.summary.map((metric) => {
                    const Icon = TRAFFIC_METRIC_ICONS[metric];
                    return (
                      <section
                        key={metric}
                        className="studio-tile studio-overview-metric studio-analytics-metric"
                      >
                        <h2>
                          <Icon size={16} />
                          {TRAFFIC_METRIC_LABELS[metric]}
                        </h2>
                        <strong>
                          {formatTrafficMetric(
                            metric,
                            summaryMetricValues[metric],
                          )}
                        </strong>
                        <p className="text-xs text-muted">
                          {TRAFFIC_METRIC_DESCRIPTIONS[metric]}
                        </p>
                      </section>
                    );
                  })}
                </div>
              )}

              <section
                className="studio-tile studio-analytics-chart-card studio-traffic-trend"
                data-view={viewMode}
                aria-labelledby="traffic-trend-title"
              >
                <header className="studio-overview-card-header">
                  <h2 id="traffic-trend-title">
                    <Activity size={17} />
                    Traffic trend
                  </h2>
                  <div
                    className="studio-segments"
                    role="group"
                    aria-label="Traffic trend view"
                  >
                    {(["chart", "table"] as TrafficViewMode[]).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setViewMode(mode)}
                        aria-pressed={viewMode === mode}
                        className="capitalize"
                      >
                        {mode}
                      </button>
                    ))}
                  </div>
                </header>

                {viewMode === "chart" ? (
                  <>
                    <div className="studio-traffic-trend-controls">
                      <div
                        className="flex flex-wrap gap-2"
                        role="group"
                        aria-label="Metrics to compare"
                      >
                        {availableTrendMetrics.map((metric) => {
                          const selected = trendMetrics.includes(metric);
                          return (
                            <button
                              key={metric}
                              type="button"
                              aria-pressed={selected}
                              onClick={() => toggleTrendMetric(metric)}
                              className="studio-secondary studio-traffic-metric-choice min-h-8 px-2.5 py-1 text-xs"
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
                      <div className="mt-2 flex min-h-5 flex-wrap items-center justify-between gap-2">
                        <p className="text-xs text-muted">
                          Select up to 3 metrics to compare.
                        </p>
                        {chartSelectionMessage && (
                          <p
                            role="status"
                            className="text-xs font-medium text-warning"
                          >
                            {chartSelectionMessage}
                          </p>
                        )}
                      </div>
                    </div>

                    {normalizedDailyTrendData.length > 0 ? (
                      <TrafficTrendChart
                        data={normalizedDailyTrendData}
                        metrics={trendMetrics}
                        formatTick={formatChartDate}
                        formatDate={formatDisplayDate}
                        formatCompact={formatCompactNumber}
                        formatMetric={formatTrafficMetric}
                      />
                    ) : (
                      <p className="studio-analytics-chart-empty">
                        No traffic data for this date range.
                      </p>
                    )}
                  </>
                ) : (
                  <div className="studio-traffic-trend-controls">
                    <div className="sm:hidden">
                      {normalizedDailyTrendData.length > 0 ? (
                        <div className="space-y-3">
                          {normalizedDailyTrendData.map((item) => (
                            <article
                              key={item.date}
                              className="rounded-xl border border-edge bg-canvas p-4"
                            >
                              <p className="text-xs font-semibold text-ink">
                                {formatDisplayDate(item.date)}
                              </p>
                              <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-xs">
                                {metricSettings.performanceTable.map(
                                  (metric) => (
                                    <div key={metric}>
                                      <p className="text-[10px] uppercase tracking-wide text-muted">
                                        {TRAFFIC_METRIC_LABELS[metric]}
                                      </p>
                                      <p className="mt-1 text-ink">
                                        {formatTrafficMetric(
                                          metric,
                                          item[metric],
                                        )}
                                      </p>
                                    </div>
                                  ),
                                )}
                              </div>
                            </article>
                          ))}
                        </div>
                      ) : (
                        <p className="py-10 text-center text-xs text-muted">
                          No traffic data for this date range
                        </p>
                      )}
                    </div>

                    <div className="hidden max-w-full overflow-x-auto overscroll-x-contain sm:block">
                      <table
                        className="studio-traffic-table w-full text-sm"
                        style={{
                          minWidth: `${Math.max(
                            640,
                            150 + metricSettings.performanceTable.length * 140,
                          )}px`,
                        }}
                      >
                        <thead>
                          <tr className="border-b border-edge text-xs text-muted">
                            <th className="py-2 text-left font-semibold">
                              Date
                            </th>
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
                                className="border-b border-edge last:border-0"
                              >
                                <td className="whitespace-nowrap py-2 font-medium text-ink">
                                  {formatDisplayDate(item.date)}
                                </td>
                                {metricSettings.performanceTable.map(
                                  (metric) => (
                                    <td
                                      key={metric}
                                      className="whitespace-nowrap px-3 py-2 text-right text-ink"
                                    >
                                      {formatTrafficMetric(
                                        metric,
                                        item[metric],
                                      )}
                                    </td>
                                  ),
                                )}
                              </tr>
                            ))
                          ) : (
                            <tr>
                              <td
                                colSpan={
                                  metricSettings.performanceTable.length + 1
                                }
                                className="py-10 text-center text-xs text-muted"
                              >
                                No traffic data for this date range
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </section>

              <div className="grid min-w-0 gap-4">
                <div
                  className="studio-tile studio-traffic-panel min-w-0 p-4 sm:p-5"
                  role="region"
                  aria-labelledby="traffic-sources"
                >
                  <header className="studio-overview-card-header">
                    <h2 id="traffic-sources">
                      <Link2 size={17} />
                      Top sources
                    </h2>
                  </header>
                  <p className="mb-3 mt-1 text-xs text-muted">
                    Traffic sources ranked by sessions
                  </p>

                  <div className="sm:hidden">
                    {topSourcesWithShare.length > 0 ? (
                      <div className="space-y-3">
                        {topSourcesWithShare.slice(0, 8).map((item) => (
                          <article
                            key={item.source}
                            className="rounded-xl border border-edge bg-canvas p-4"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <p className="min-w-0 break-words text-sm font-semibold text-ink">
                                {item.source}
                              </p>
                              <span className="shrink-0 text-xs font-semibold text-ink">
                                {item.share.toFixed(1)}%
                              </span>
                            </div>
                            <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-xs">
                              {metricSettings.topSources.map((metric) => (
                                <div key={metric}>
                                  <p className="text-[10px] uppercase tracking-wide text-muted">
                                    {TRAFFIC_METRIC_LABELS[metric]}
                                  </p>
                                  <p className="mt-1 text-ink">
                                    {formatTrafficMetric(metric, item[metric])}
                                  </p>
                                </div>
                              ))}
                            </div>
                          </article>
                        ))}
                      </div>
                    ) : (
                      <p className="py-10 text-center text-xs text-muted">
                        No source data for the selected filters
                      </p>
                    )}
                  </div>

                  <div className="hidden overflow-x-auto overscroll-x-contain sm:block">
                    <table
                      className="studio-traffic-table w-full whitespace-nowrap text-sm"
                      style={{
                        minWidth: `${Math.max(
                          640,
                          220 + metricSettings.topSources.length * 140,
                        )}px`,
                      }}
                    >
                      <thead>
                        <tr className="border-b border-edge text-xs text-muted">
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
                              className="border-b border-edge last:border-0"
                            >
                              <td className="py-2 text-ink font-medium">
                                {item.source}
                              </td>

                              {metricSettings.topSources.map((metric) => (
                                <td
                                  key={metric}
                                  className="px-3 py-2 text-right text-ink"
                                >
                                  {formatTrafficMetric(metric, item[metric])}
                                </td>
                              ))}

                              <td className="py-2 text-right text-ink">
                                {item.share.toFixed(1)}%
                              </td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td
                              colSpan={metricSettings.topSources.length + 2}
                              className="py-10 text-center text-xs text-muted"
                            >
                              No source data for the selected filters
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div
                  className="studio-tile studio-traffic-panel min-w-0 p-4 sm:p-5"
                  role="region"
                  aria-labelledby="traffic-landing-pages"
                >
                  <header className="studio-overview-card-header">
                    <h2 id="traffic-landing-pages">
                      <PanelsTopLeft size={17} />
                      Top landing pages
                    </h2>
                  </header>
                  <p className="mb-3 mt-1 text-xs text-muted">
                    Pages receiving the most sessions
                  </p>

                  <div className="sm:hidden">
                    {normalizedLandingPageData.length > 0 ? (
                      <div className="space-y-3">
                        {normalizedLandingPageData.slice(0, 8).map((item) => (
                          <article
                            key={item.landingPage}
                            className="rounded-xl border border-edge bg-canvas p-4"
                          >
                            <p className="break-words text-sm font-semibold text-ink">
                              {item.landingPage}
                            </p>
                            <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-xs">
                              {metricSettings.topLandingPages.map((metric) => (
                                <div key={metric}>
                                  <p className="text-[10px] uppercase tracking-wide text-muted">
                                    {TRAFFIC_METRIC_LABELS[metric]}
                                  </p>
                                  <p className="mt-1 text-ink">
                                    {formatTrafficMetric(metric, item[metric])}
                                  </p>
                                </div>
                              ))}
                            </div>
                          </article>
                        ))}
                      </div>
                    ) : (
                      <p className="py-10 text-center text-xs text-muted">
                        No landing page data for the selected filters
                      </p>
                    )}
                  </div>

                  <div className="hidden overflow-x-auto overscroll-x-contain sm:block">
                    <table
                      className="studio-traffic-table w-full whitespace-nowrap text-sm"
                      style={{
                        minWidth: `${Math.max(
                          640,
                          240 + metricSettings.topLandingPages.length * 140,
                        )}px`,
                      }}
                    >
                      <thead>
                        <tr className="border-b border-edge text-xs text-muted">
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
                              className="border-b border-edge last:border-0"
                            >
                              <td className="py-2 text-ink font-medium max-w-[240px] truncate">
                                {item.landingPage}
                              </td>

                              {metricSettings.topLandingPages.map((metric) => (
                                <td
                                  key={metric}
                                  className="px-3 py-2 text-right text-ink"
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
                              className="py-10 text-center text-xs text-muted"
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
          className="fixed inset-0 z-50 flex items-end justify-center bg-veil p-0 sm:items-center sm:p-4"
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
            className="max-h-[92dvh] w-full max-w-4xl overflow-hidden rounded-t-2xl border border-edge bg-tile shadow-xl sm:max-h-[90vh] sm:rounded-[22px]"
          >
            <div className="flex items-start justify-between gap-3 border-b border-edge px-4 py-4 sm:px-6 sm:py-5">
              <div className="min-w-0">
                <h2
                  id="traffic-metric-settings-title"
                  className="text-lg font-black text-ink"
                >
                  Customize Metrics
                </h2>
                <p className="mt-1 text-xs text-muted">
                  Choose which metrics appear in each Traffic Acquisition
                  section.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowMetricSettingsModal(false)}
                aria-label="Close metric settings"
                title="Close"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted transition hover:bg-canvas hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-[calc(92dvh-154px)] overflow-y-auto px-4 py-5 sm:max-h-[calc(90vh-154px)] sm:px-6">
              {TRAFFIC_METRIC_SECTIONS.map((section, index) => (
                <section
                  key={section.key}
                  className={index === 0 ? "pb-5" : "border-t border-edge py-5"}
                >
                  <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <h3 className="text-sm font-black text-ink">
                        {section.title}
                      </h3>
                      <p className="mt-1 text-[11px] text-muted">
                        {section.description}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          setAllSectionMetrics(section.key, ALL_TRAFFIC_METRICS)
                        }
                        className="text-[11px] font-semibold text-accent-ink"
                      >
                        Select All
                      </button>
                      <button
                        type="button"
                        onClick={() => setAllSectionMetrics(section.key, [])}
                        className="text-[11px] font-semibold text-muted"
                      >
                        Clear All
                      </button>
                      <span className="rounded-full bg-canvas px-2.5 py-1 text-[10px] font-semibold text-muted">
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
                              ? "border-coral bg-canvas text-ink"
                              : "border-edge text-ink hover:bg-canvas"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={selected}
                            onChange={() =>
                              toggleDashboardMetric(section.key, metric)
                            }
                            className="h-4 w-4 shrink-0 accent-coral"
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
                  <p className="text-xs font-semibold text-warning">
                    {metricSettingsMessage}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-col-reverse gap-2 border-t border-edge px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <button
                type="button"
                onClick={resetDashboardMetricSettings}
                className="rounded-full px-4 py-2 text-xs font-semibold text-muted transition hover:bg-canvas hover:text-ink"
              >
                Reset to Default
              </button>
              <div className="grid grid-cols-2 gap-2 sm:flex">
                <button
                  type="button"
                  onClick={() => setShowMetricSettingsModal(false)}
                  className="studio-secondary"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={saveDashboardMetricSettings}
                  className="studio-primary"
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
          className="fixed inset-0 z-50 flex items-end justify-center bg-veil p-0 sm:items-center sm:p-4"
          role="presentation"
          onMouseDown={(event) => {
            if (event.currentTarget === event.target) setShowExportModal(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="traffic-export-title"
            className="max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-t-2xl border border-edge bg-tile shadow-xl sm:max-h-[90vh] sm:rounded-[22px]"
          >
            <div className="flex items-start justify-between gap-3 border-b border-edge px-4 py-4 sm:px-6 sm:py-5">
              <div className="min-w-0">
                <h2
                  id="traffic-export-title"
                  className="text-lg font-black text-ink"
                >
                  Customize Traffic Report
                </h2>
                <p className="mt-1 text-xs text-muted">
                  Choose the KPI cards, chart, and tables to include in the PDF.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowExportModal(false)}
                aria-label="Close export options"
                title="Close"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted transition hover:bg-canvas hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-5 px-4 py-5 sm:px-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-muted">
                  {selectedReportItems.length} of{" "}
                  {ALL_TRAFFIC_REPORT_ITEMS.length} items selected
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedReportItems(ALL_TRAFFIC_REPORT_ITEMS)
                    }
                    className="text-xs font-semibold text-accent-ink"
                  >
                    Select all
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedReportItems([])}
                    className="text-xs font-semibold text-muted"
                  >
                    Clear all
                  </button>
                </div>
              </div>

              {TRAFFIC_REPORT_GROUPS.map((group) => (
                <section key={group.title}>
                  <div className="mb-2 flex flex-col items-start justify-between gap-1 min-[420px]:flex-row min-[420px]:items-center">
                    <h3 className="text-sm font-black text-ink">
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
                      className="text-[11px] font-semibold text-accent-ink"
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
                        className="flex cursor-pointer items-center gap-3 rounded-xl border border-edge px-4 py-3 text-sm text-ink hover:bg-canvas"
                      >
                        <input
                          type="checkbox"
                          checked={selectedReportItems.includes(item.id)}
                          onChange={() => toggleReportItem(item.id)}
                          className="h-4 w-4 accent-coral"
                        />
                        {item.label}
                      </label>
                    ))}
                  </div>
                </section>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2 border-t border-edge px-4 py-4 sm:flex sm:justify-end sm:px-6">
              <button
                type="button"
                onClick={() => setShowExportModal(false)}
                className="studio-secondary w-full sm:w-auto"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={openReportPreview}
                disabled={selectedReportItems.length === 0}
                className="studio-primary w-full sm:w-auto"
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
        <div className="min-h-screen flex items-center justify-center bg-canvas">
          <div className="text-sm text-muted">
            Loading Traffic Acquisition...
          </div>
        </div>
      }
    >
      <TrafficPageContent />
    </Suspense>
  );
}
