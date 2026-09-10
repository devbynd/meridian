"use client";

export const dynamic = "force-dynamic";

import Sidebar from "@/components/sidebar";
import AudienceSkeleton from "@/components/skeletons/AudienceSkeleton";
import { useSession } from "next-auth/react";
import {
  useParams,
  usePathname,
  useRouter,
  useSearchParams,
} from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

type DatePreset = "last7" | "last30" | "thisMonth" | "custom";
type ViewMode = "chart" | "table";
type TrendMetric =
  | "spend"
  | "reach"
  | "impressions"
  | "clicks"
  | "frequency"
  | "messagingConversationsStarted"
  | "newMessagingContacts"
  | "costPerResult"
  | "linkClicks"
  | "cpm";

type MetricReportFormat = "kpi" | "chart" | "table";

type BreakdownMetricKey =
  | "spend"
  | "reach"
  | "impressions"
  | "frequency"
  | "clicks"
  | "linkClicks"
  | "messagingConversationsStarted"
  | "newMessagingContacts"
  | "ctr"
  | "cpc"
  | "costPerResult"
  | "cpm";

type MetricSectionKey =
  | "summary"
  | "chart"
  | "performanceTable"
  | "adSets"
  | "ads";

type DashboardMetricSettings = Record<MetricSectionKey, BreakdownMetricKey[]>;

const ALL_REPORT_METRICS: TrendMetric[] = [
  "spend",
  "reach",
  "impressions",
  "clicks",
  "frequency",
  "messagingConversationsStarted",
  "newMessagingContacts",
  "costPerResult",
  "linkClicks",
  "cpm",
];

const MAX_CHART_METRICS = 3;
const CHART_COLORS: Record<TrendMetric, string> = {
  spend: "#7C3AED",
  reach: "#16A34A",
  impressions: "#2563EB",
  clicks: "#F97316",
  frequency: "#0891B2",
  messagingConversationsStarted: "#DB2777",
  newMessagingContacts: "#0D9488",
  costPerResult: "#DC2626",
  linkClicks: "#CA8A04",
  cpm: "#4F46E5",
};
const CURRENCY_TREND_METRICS: TrendMetric[] = ["spend", "costPerResult", "cpm"];

const ALL_BREAKDOWN_METRICS: BreakdownMetricKey[] = [
  "spend",
  "reach",
  "impressions",
  "frequency",
  "clicks",
  "linkClicks",
  "messagingConversationsStarted",
  "newMessagingContacts",
  "ctr",
  "cpc",
  "costPerResult",
  "cpm",
];

const BREAKDOWN_METRIC_LABELS: Record<BreakdownMetricKey, string> = {
  spend: "Spend",
  reach: "Reach",
  impressions: "Impressions",
  frequency: "Frequency",
  clicks: "Clicks",
  linkClicks: "Link Clicks",
  messagingConversationsStarted: "Messaging Conversations Started",
  newMessagingContacts: "New Messaging Contacts",
  ctr: "CTR",
  cpc: "CPC",
  costPerResult: "Cost per Result",
  cpm: "Cost per Mille (CPM)",
};

const DEFAULT_BREAKDOWN_COLUMNS: BreakdownMetricKey[] = [
  "spend",
  "reach",
  "impressions",
  "frequency",
];

const DEFAULT_DASHBOARD_METRIC_SETTINGS: DashboardMetricSettings = {
  summary: ["spend", "reach", "impressions", "clicks"],
  chart: ALL_REPORT_METRICS,
  performanceTable: ["spend", "reach", "impressions", "clicks", "ctr", "cpc"],
  adSets: DEFAULT_BREAKDOWN_COLUMNS,
  ads: DEFAULT_BREAKDOWN_COLUMNS,
};

type PerformanceValues = {
  spend: number;
  reach: number;
  impressions: number;
  clicks: number;
  ctr: number;
  cpc: number;
  cpm: number;
  frequency: number;
  results: number;
  costPerResult: number;
  linkClicks: number;
  messagingConversationsStarted: number;
  newMessagingContacts: number;
};

type DailyMetric = PerformanceValues & { date: string };

type Campaign = {
  campaignId: string;
  campaignName: string;
  status?: string;
  objective?: string;
};

type Summary = PerformanceValues;

type AdSetRow = PerformanceValues & {
  adSetId: string;
  adSetName: string;
  status?: string;
};

type AdRow = PerformanceValues & {
  adId: string;
  adName: string;
  adSetId?: string;
  adSetName?: string;
  status?: string;
};

function formatDateLocal(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getInitialDateRange() {
  const end = new Date();
  const start = new Date(end.getFullYear(), end.getMonth(), 1);

  return {
    start: formatDateLocal(start),
    end: formatDateLocal(end),
  };
}

function formatDisplayDate(dateString: string) {
  return new Date(`${dateString}T00:00:00`).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function formatChartDate(dateString: string) {
  return new Date(`${dateString}T00:00:00`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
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

function buildSummary(
  apiSummary: Partial<Summary> | undefined,
  campaign: (Campaign & Partial<Summary>) | undefined,
  metrics: DailyMetric[],
): Summary {
  const dailyTotals = metrics.reduce(
    (totals, metric) => ({
      spend: totals.spend + Number(metric.spend || 0),
      reach: totals.reach + Number(metric.reach || 0),
      impressions: totals.impressions + Number(metric.impressions || 0),
      clicks: totals.clicks + Number(metric.clicks || 0),
      results: totals.results + Number(metric.results || 0),
      linkClicks: totals.linkClicks + Number(metric.linkClicks || 0),
      messagingConversationsStarted:
        totals.messagingConversationsStarted +
        Number(metric.messagingConversationsStarted || 0),
      newMessagingContacts:
        totals.newMessagingContacts + Number(metric.newMessagingContacts || 0),
    }),
    {
      spend: 0,
      reach: 0,
      impressions: 0,
      clicks: 0,
      results: 0,
      linkClicks: 0,
      messagingConversationsStarted: 0,
      newMessagingContacts: 0,
    },
  );

  const spend = Number(
    apiSummary?.spend ?? campaign?.spend ?? dailyTotals.spend,
  );
  const reach = Number(
    apiSummary?.reach ?? campaign?.reach ?? dailyTotals.reach,
  );
  const impressions = Number(
    apiSummary?.impressions ?? campaign?.impressions ?? dailyTotals.impressions,
  );
  const clicks = Number(
    apiSummary?.clicks ?? campaign?.clicks ?? dailyTotals.clicks,
  );
  const ctr = Number(
    apiSummary?.ctr ??
      campaign?.ctr ??
      (impressions > 0 ? (clicks / impressions) * 100 : 0),
  );
  const cpc = Number(
    apiSummary?.cpc ?? campaign?.cpc ?? (clicks > 0 ? spend / clicks : 0),
  );
  const results = Number(
    apiSummary?.results ?? campaign?.results ?? dailyTotals.results,
  );
  const linkClicks = Number(
    apiSummary?.linkClicks ?? campaign?.linkClicks ?? dailyTotals.linkClicks,
  );
  const messagingConversationsStarted = Number(
    apiSummary?.messagingConversationsStarted ??
      campaign?.messagingConversationsStarted ??
      dailyTotals.messagingConversationsStarted,
  );
  const newMessagingContacts = Number(
    apiSummary?.newMessagingContacts ??
      campaign?.newMessagingContacts ??
      dailyTotals.newMessagingContacts,
  );
  const cpm = Number(
    apiSummary?.cpm ??
      campaign?.cpm ??
      (impressions > 0 ? (spend / impressions) * 1000 : 0),
  );
  const frequency = Number(
    apiSummary?.frequency ??
      campaign?.frequency ??
      (reach > 0 ? impressions / reach : 0),
  );
  const costPerResult = Number(
    apiSummary?.costPerResult ??
      campaign?.costPerResult ??
      (results > 0 ? spend / results : 0),
  );

  return {
    spend,
    reach,
    impressions,
    clicks,
    ctr,
    cpc,
    cpm,
    frequency,
    results,
    costPerResult,
    linkClicks,
    messagingConversationsStarted,
    newMessagingContacts,
  };
}

function CampaignDetailContent() {
  const { status } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const params = useParams();
  const searchParams = useSearchParams();
  const clientId = searchParams.get("clientId");
  const rawCampaignId = params.campaignId;
  const campaignId = Array.isArray(rawCampaignId)
    ? rawCampaignId[0]
    : String(rawCampaignId || "");

  const defaultRange = useMemo(() => getInitialDateRange(), []);
  const initialStart = searchParams.get("start") || defaultRange.start;
  const initialEnd = searchParams.get("end") || defaultRange.end;

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [summary, setSummary] = useState<Summary>({
    spend: 0,
    reach: 0,
    impressions: 0,
    clicks: 0,
    ctr: 0,
    cpc: 0,
    cpm: 0,
    frequency: 0,
    results: 0,
    costPerResult: 0,
    linkClicks: 0,
    messagingConversationsStarted: 0,
    newMessagingContacts: 0,
  });
  const [metrics, setMetrics] = useState<DailyMetric[]>([]);
  const [adSets, setAdSets] = useState<AdSetRow[]>([]);
  const [ads, setAds] = useState<AdRow[]>([]);
  const [currency, setCurrency] = useState("USD");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [viewMode, setViewMode] = useState<ViewMode>("chart");
  const [metricSettings, setMetricSettings] = useState<DashboardMetricSettings>(
    DEFAULT_DASHBOARD_METRIC_SETTINGS,
  );
  const [trendMetrics, setTrendMetrics] = useState<TrendMetric[]>(["spend"]);
  const [chartSelectionMessage, setChartSelectionMessage] = useState("");
  const [draftMetricSettings, setDraftMetricSettings] =
    useState<DashboardMetricSettings>(DEFAULT_DASHBOARD_METRIC_SETTINGS);
  const [showMetricSettingsModal, setShowMetricSettingsModal] = useState(false);
  const [metricSettingsMessage, setMetricSettingsMessage] = useState("");
  const [showExportModal, setShowExportModal] = useState(false);
  const [reportKpiMetrics, setReportKpiMetrics] =
    useState<TrendMetric[]>(ALL_REPORT_METRICS);
  const [reportChartMetrics, setReportChartMetrics] = useState<TrendMetric[]>([
    "spend",
  ]);
  const [reportTableMetrics, setReportTableMetrics] = useState<TrendMetric[]>(
    [],
  );
  const [includeAdSetsTable, setIncludeAdSetsTable] = useState(true);
  const [includeAdsTable, setIncludeAdsTable] = useState(true);

  const [startDate, setStartDate] = useState(initialStart);
  const [endDate, setEndDate] = useState(initialEnd);
  const [appliedStartDate, setAppliedStartDate] = useState(initialStart);
  const [appliedEndDate, setAppliedEndDate] = useState(initialEnd);
  const [datePreset, setDatePreset] = useState<DatePreset>("custom");

  useEffect(() => {
    if (status === "unauthenticated") router.push("/login");
  }, [status, router]);

  const loadCampaign = useCallback(async () => {
    if (status !== "authenticated" || !clientId || !campaignId) {
      setLoading(false);
      return;
    }

    if (appliedStartDate > appliedEndDate) {
      setError("The start date must be before the end date.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const query = new URLSearchParams({
        clientId,
        start: appliedStartDate,
        end: appliedEndDate,
        campaignId,
      });
      const response = await fetch(
        `/api/meta/ads-breakdown?${query.toString()}`,
        { cache: "no-store" },
      );
      const data = await response.json();

      if (!response.ok || data.error) {
        throw new Error(data.error || "Unable to load this campaign.");
      }

      const nextMetrics: DailyMetric[] = data.metrics || [];
      const selectedCampaign =
        data.campaign ||
        (data.campaignBreakdown || []).find(
          (item: Campaign) => item.campaignId === campaignId,
        ) ||
        data.campaignBreakdown?.[0];

      setCampaign(
        selectedCampaign || {
          campaignId,
          campaignName: `Campaign ${campaignId}`,
        },
      );
      setMetrics(nextMetrics);
      setAdSets(data.adSetBreakdown || []);
      setAds(data.adBreakdown || []);
      setSummary(buildSummary(data.summary, selectedCampaign, nextMetrics));
      setCurrency(data.currency || "USD");
    } catch (requestError) {
      setCampaign(null);
      setMetrics([]);
      setAdSets([]);
      setAds([]);
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to load this campaign.",
      );
    } finally {
      setLoading(false);
    }
  }, [status, clientId, campaignId, appliedStartDate, appliedEndDate]);

  useEffect(() => {
    void loadCampaign();
  }, [loadCampaign]);

  const formatCurrency = useCallback(
    (value: number) =>
      new Intl.NumberFormat("en-US", {
        style: "currency",
        currency,
        maximumFractionDigits: 2,
      }).format(Number(value || 0)),
    [currency],
  );

  const applyPreset = (preset: Exclude<DatePreset, "custom">) => {
    const end = new Date();
    let start: Date;

    if (preset === "last7") {
      start = new Date(end);
      start.setDate(start.getDate() - 6);
    } else if (preset === "last30") {
      start = new Date(end);
      start.setDate(start.getDate() - 29);
    } else {
      start = new Date(end.getFullYear(), end.getMonth(), 1);
    }

    const nextStart = formatDateLocal(start);
    const nextEnd = formatDateLocal(end);
    setStartDate(nextStart);
    setEndDate(nextEnd);
    setAppliedStartDate(nextStart);
    setAppliedEndDate(nextEnd);
    setDatePreset(preset);
  };

  const applyCustomRange = () => {
    if (startDate > endDate) {
      setError("The start date must be before the end date.");
      return;
    }

    setError("");
    setAppliedStartDate(startDate);
    setAppliedEndDate(endDate);
    setDatePreset("custom");
  };

  const returnToCampaigns = () => {
    const parentPath = pathname.slice(0, pathname.lastIndexOf("/"));
    const query = new URLSearchParams({
      clientId: clientId || "",
      start: appliedStartDate,
      end: appliedEndDate,
    });
    router.push(`${parentPath}?${query.toString()}`);
  };

  const toggleMetricFormat = (
    metric: TrendMetric,
    format: MetricReportFormat,
  ) => {
    const toggle = (current: TrendMetric[]) =>
      current.includes(metric)
        ? current.filter((item) => item !== metric)
        : [...current, metric];

    if (format === "kpi") setReportKpiMetrics(toggle);
    if (format === "chart") setReportChartMetrics(toggle);
    if (format === "table") setReportTableMetrics(toggle);
  };

  const openReportPreview = () => {
    const kpiMetrics = reportKpiMetrics.filter((metric) =>
      availableReportMetrics.includes(metric),
    );
    const chartMetrics = reportChartMetrics.filter((metric) =>
      availableReportMetrics.includes(metric),
    );
    const tableMetrics = reportTableMetrics.filter((metric) =>
      availableReportMetrics.includes(metric),
    );
    const hasSelection =
      kpiMetrics.length > 0 ||
      chartMetrics.length > 0 ||
      tableMetrics.length > 0 ||
      includeAdSetsTable ||
      includeAdsTable;

    if (!clientId || !campaignId || !hasSelection) return;

    const query = new URLSearchParams({
      clientId,
      start: appliedStartDate,
      end: appliedEndDate,
      kpis: kpiMetrics.join(","),
      charts: chartMetrics.join(","),
      tables: tableMetrics.join(","),
      sections: [
        ...(includeAdSetsTable ? ["adSetsTable"] : []),
        ...(includeAdsTable ? ["adsTable"] : []),
      ].join(","),
      adSetColumns: metricSettings.adSets.join(","),
      adColumns: metricSettings.ads.join(","),
    });

    window.open(
      `${pathname}/report?${query.toString()}`,
      "_blank",
      "noopener,noreferrer",
    );
    setShowExportModal(false);
  };

  const formatMetric = (metric: TrendMetric, value: number) => {
    if (metric === "spend" || metric === "costPerResult" || metric === "cpm") {
      return formatCurrency(value);
    }

    if (metric === "frequency") return Number(value || 0).toFixed(2);
    return Number(value || 0).toLocaleString();
  };

  const metricLabel: Record<TrendMetric, string> = {
    spend: "Spend",
    reach: "Reach",
    impressions: "Impressions",
    clicks: "Clicks",
    frequency: "Frequency",
    messagingConversationsStarted: "Messaging Conversations Started",
    newMessagingContacts: "New Messaging Contacts",
    costPerResult: "Cost per Result",
    linkClicks: "Link Clicks",
    cpm: "Cost per Mille (CPM)",
  };

  const availableTrendMetrics = useMemo(
    () =>
      metricSettings.chart.filter((metric): metric is TrendMetric =>
        ALL_REPORT_METRICS.includes(metric as TrendMetric),
      ),
    [metricSettings.chart],
  );

  const toggleTrendMetric = (metric: TrendMetric) => {
    setChartSelectionMessage("");
    setTrendMetrics((current) => {
      if (current.includes(metric)) {
        if (current.length === 1) {
          setChartSelectionMessage("Keep at least one metric selected.");
          return current;
        }
        return current.filter((item) => item !== metric);
      }
      if (current.length >= MAX_CHART_METRICS) {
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
      adSets: [...metricSettings.adSets],
      ads: [...metricSettings.ads],
    });
    setMetricSettingsMessage("");
    setShowMetricSettingsModal(true);
  };

  const toggleDashboardMetric = (
    section: MetricSectionKey,
    metric: BreakdownMetricKey,
  ) => {
    setMetricSettingsMessage("");
    setDraftMetricSettings((current) => {
      const selectedMetrics = current[section];

      if (selectedMetrics.includes(metric)) {
        return {
          ...current,
          [section]: selectedMetrics.filter((item) => item !== metric),
        };
      }

      return {
        ...current,
        [section]: [...selectedMetrics, metric],
      };
    });
  };

  const setAllSectionMetrics = (
    section: MetricSectionKey,
    metrics: BreakdownMetricKey[],
  ) => {
    setDraftMetricSettings((current) => ({ ...current, [section]: metrics }));
    setMetricSettingsMessage("");
  };

  const resetDashboardMetricSettings = () => {
    setDraftMetricSettings({
      summary: [...DEFAULT_DASHBOARD_METRIC_SETTINGS.summary],
      chart: [...DEFAULT_DASHBOARD_METRIC_SETTINGS.chart],
      performanceTable: [...DEFAULT_DASHBOARD_METRIC_SETTINGS.performanceTable],
      adSets: [...DEFAULT_DASHBOARD_METRIC_SETTINGS.adSets],
      ads: [...DEFAULT_DASHBOARD_METRIC_SETTINGS.ads],
    });
    setMetricSettingsMessage("");
  };

  const saveDashboardMetricSettings = () => {
    setMetricSettings({
      summary: [...draftMetricSettings.summary],
      chart: [...draftMetricSettings.chart],
      performanceTable: [...draftMetricSettings.performanceTable],
      adSets: [...draftMetricSettings.adSets],
      ads: [...draftMetricSettings.ads],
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
        ? supported.slice(0, MAX_CHART_METRICS)
        : availableTrendMetrics.length > 0
          ? [availableTrendMetrics[0]]
          : [];
    });
  }, [availableTrendMetrics]);

  const hasMetric = useCallback(
    (metric: keyof PerformanceValues) =>
      Number(summary[metric] || 0) > 0 ||
      metrics.some((row) => Number(row[metric] || 0) > 0),
    [metrics, summary],
  );

  const hasFrequency = hasMetric("frequency");
  const hasCpm = hasMetric("cpm");

  const availableReportMetrics = useMemo(() => {
    const baseMetrics: TrendMetric[] = [
      "spend",
      "reach",
      "impressions",
      "clicks",
    ];
    const optionalMetrics: TrendMetric[] = [
      "frequency",
      "messagingConversationsStarted",
      "newMessagingContacts",
      "costPerResult",
      "linkClicks",
      "cpm",
    ];

    return [
      ...baseMetrics,
      ...optionalMetrics.filter((metric) => hasMetric(metric)),
    ];
  }, [hasMetric]);

  const selectedMetricFormatCount = availableReportMetrics.reduce(
    (count, metric) =>
      count +
      Number(reportKpiMetrics.includes(metric)) +
      Number(reportChartMetrics.includes(metric)) +
      Number(reportTableMetrics.includes(metric)),
    0,
  );
  const totalReportSelectionCount =
    selectedMetricFormatCount +
    Number(includeAdSetsTable) +
    Number(includeAdsTable);

  const applyRecommendedReportSelection = () => {
    setReportKpiMetrics(availableReportMetrics);
    setReportChartMetrics(trendMetrics);
    setReportTableMetrics([]);
    setIncludeAdSetsTable(true);
    setIncludeAdsTable(true);
  };

  const clearReportSelection = () => {
    setReportKpiMetrics([]);
    setReportChartMetrics([]);
    setReportTableMetrics([]);
    setIncludeAdSetsTable(false);
    setIncludeAdsTable(false);
  };

  useEffect(() => {
    if (!showMetricSettingsModal) return;

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setShowMetricSettingsModal(false);
    };

    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [showMetricSettingsModal]);

  const formatDashboardMetric = (
    metric: BreakdownMetricKey,
    values: PerformanceValues,
  ) => {
    const value = Number(values[metric] || 0);

    if (
      metric === "spend" ||
      metric === "cpc" ||
      metric === "costPerResult" ||
      metric === "cpm"
    ) {
      return formatCurrency(value);
    }

    if (metric === "ctr") return `${value.toFixed(2)}%`;
    if (metric === "frequency") return value.toFixed(2);
    return value.toLocaleString();
  };

  const summaryCards = metricSettings.summary.map((metric) => ({
    key: metric,
    label:
      metric === "spend"
        ? "Total Spend"
        : metric === "reach"
          ? "Total Reach"
          : BREAKDOWN_METRIC_LABELS[metric],
    value: formatDashboardMetric(metric, summary),
  }));

  const performanceTableColumns = metricSettings.performanceTable.map(
    (metric) => ({
      key: metric,
      label: BREAKDOWN_METRIC_LABELS[metric],
    }),
  );

  const metricSettingSections: Array<{
    key: MetricSectionKey;
    title: string;
    description: string;
    metrics: BreakdownMetricKey[];
  }> = [
    {
      key: "summary",
      title: "Summary Cards",
      description: "Choose the KPI cards shown above the performance section.",
      metrics: ALL_BREAKDOWN_METRICS,
    },
    {
      key: "chart",
      title: "Performance Chart",
      description:
        "Add as many available metrics as needed. Users can still select up to 3 at a time in the comparison chart.",
      metrics: ALL_REPORT_METRICS,
    },
    {
      key: "performanceTable",
      title: "Performance Table",
      description: "Choose the daily metric columns shown in Table view.",
      metrics: ALL_BREAKDOWN_METRICS,
    },
    {
      key: "adSets",
      title: "Ad Sets",
      description: "Name and Status will always be shown.",
      metrics: ALL_BREAKDOWN_METRICS,
    },
    {
      key: "ads",
      title: "Ads",
      description: "Name and Status will always be shown.",
      metrics: ALL_BREAKDOWN_METRICS,
    },
  ];

  const presetButtonClass = (preset: DatePreset) =>
    `rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
      datePreset === preset
        ? "border-[var(--primary)] bg-[var(--primary)] text-white"
        : "border-[var(--border-soft)] text-[var(--text-muted)] hover:bg-[var(--app-bg)] hover:text-[var(--text-main)]"
    }`;

  if (status === "loading") return <AudienceSkeleton />;

  return (
    <div className="flex min-h-screen overflow-x-hidden bg-[var(--app-bg)]">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed((previous) => !previous)}
      />

      <main
        className={`ml-0 min-w-0 flex-1 overflow-x-hidden transition-all duration-300 ${
          sidebarCollapsed ? "min-[1201px]:ml-20" : "min-[1201px]:ml-56"
        }`}
      >
        <div className="min-w-0 p-4 sm:p-6">
          <header className="mb-6">
            <button
              type="button"
              onClick={returnToCampaigns}
              className="mb-3 text-xs font-semibold text-[var(--primary)] hover:underline"
            >
              ← Back to all campaigns
            </button>

            <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="truncate text-xl font-black text-[var(--text-main)]">
                    {campaign?.campaignName || "Campaign Details"}
                  </h1>
                  {campaign?.status && (
                    <span
                      className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold ${statusClass(
                        campaign.status,
                      )}`}
                    >
                      {campaign.status}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  {campaign?.objective || "Campaign performance"} · ID{" "}
                  {campaignId}
                </p>
              </div>

              <div className="flex shrink-0 flex-col items-start gap-2 lg:items-end">
                <p className="text-xs text-[var(--text-muted)]">
                  {formatDisplayDate(appliedStartDate)} to{" "}
                  {formatDisplayDate(appliedEndDate)}
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={openMetricSettings}
                    disabled={loading || !campaign}
                    className="rounded-full border border-[var(--border-soft)] bg-[var(--card-bg)] px-4 py-1.5 text-xs font-semibold text-[var(--text-main)] transition hover:border-[var(--primary)] hover:text-[var(--primary)] disabled:opacity-50"
                  >
                    Customize Metrics
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowExportModal(true)}
                    disabled={loading || !campaign}
                    className="rounded-full border border-[var(--border-soft)] bg-[var(--card-bg)] px-4 py-1.5 text-xs font-semibold text-[var(--text-main)] transition hover:border-[var(--primary)] hover:text-[var(--primary)] disabled:opacity-50"
                  >
                    Export Report
                  </button>
                </div>
              </div>
            </div>
          </header>

          {!clientId ? (
            <div className="rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] p-8 text-center shadow-sm">
              <h2 className="mb-2 text-lg font-black text-[var(--text-main)]">
                No client selected
              </h2>
              <p className="text-sm text-[var(--text-muted)]">
                Select a client before opening a campaign.
              </p>
            </div>
          ) : (
            <>
              <section className="mb-4 rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] px-5 py-4 shadow-sm">
                <div className="flex flex-col gap-4 xl:flex-row xl:items-center">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <p className="text-xs font-semibold text-[var(--text-main)]">
                      Date Range:
                    </p>
                    <div className="flex items-center gap-2">
                      <input
                        type="date"
                        value={startDate}
                        max={endDate}
                        onChange={(event: { target: { value: string } }) => {
                          setStartDate(event.target.value);
                          setDatePreset("custom");
                        }}
                        className="rounded-lg border border-[var(--border-soft)] bg-[var(--app-bg)] px-3 py-1.5 text-xs text-[var(--text-main)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                      />
                      <span className="text-xs text-[var(--text-muted)]">
                        to
                      </span>
                      <input
                        type="date"
                        value={endDate}
                        min={startDate}
                        onChange={(event: { target: { value: string } }) => {
                          setEndDate(event.target.value);
                          setDatePreset("custom");
                        }}
                        className="rounded-lg border border-[var(--border-soft)] bg-[var(--app-bg)] px-3 py-1.5 text-xs text-[var(--text-main)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 xl:ml-auto">
                    <button
                      type="button"
                      onClick={() => applyPreset("last7")}
                      className={presetButtonClass("last7")}
                    >
                      Last 7 days
                    </button>
                    <button
                      type="button"
                      onClick={() => applyPreset("last30")}
                      className={presetButtonClass("last30")}
                    >
                      Last 30 days
                    </button>
                    <button
                      type="button"
                      onClick={() => applyPreset("thisMonth")}
                      className={presetButtonClass("thisMonth")}
                    >
                      This month
                    </button>
                    <button
                      type="button"
                      onClick={applyCustomRange}
                      className="rounded-full bg-[var(--primary)] px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-[var(--primary-hover)]"
                    >
                      Apply
                    </button>
                  </div>
                </div>
              </section>

              {error && (
                <div className="mb-4 rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-xs text-red-700">
                  {error}
                </div>
              )}

              {loading ? (
                <AudienceSkeleton />
              ) : (
                <>
                  <section className="mb-4 grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                    {summaryCards.map((item) => (
                      <article
                        key={item.key}
                        className="min-w-0 overflow-hidden rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] p-3.5 shadow-sm sm:p-4"
                      >
                        <p className="break-words text-[11px] font-semibold leading-4 text-[var(--text-muted)] sm:text-xs">
                          {item.label}
                        </p>
                        <p className="mt-1.5 break-words text-xl font-black leading-tight text-[var(--text-main)] sm:text-2xl">
                          {item.value}
                        </p>
                      </article>
                    ))}
                  </section>

                  <section className="mb-4 min-w-0 rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] p-5 shadow-sm">
                    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <h2 className="text-sm font-black text-[var(--text-main)]">
                          Performance Over Time
                        </h2>
                        <p className="mt-1 text-xs text-[var(--text-muted)]">
                          CTR {summary.ctr.toFixed(2)}% · CPC{" "}
                          {formatCurrency(summary.cpc)}
                          {hasFrequency
                            ? ` · Frequency ${summary.frequency.toFixed(2)}`
                            : ""}
                          {hasCpm
                            ? ` · CPM ${formatCurrency(summary.cpm)}`
                            : ""}
                        </p>
                      </div>

                      <div className="inline-flex w-fit rounded-lg border border-[var(--border-soft)] bg-[var(--app-bg)] p-1">
                        {(["chart", "table"] as ViewMode[]).map((mode) => (
                          <button
                            key={mode}
                            type="button"
                            onClick={() => setViewMode(mode)}
                            className={`rounded-md px-3 py-1.5 text-xs font-semibold capitalize transition ${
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
                                    backgroundColor: CHART_COLORS[metric],
                                  }}
                                />
                                {metricLabel[metric]}
                              </button>
                            );
                          })}
                        </div>
                        <div className="mb-4 flex min-h-5 items-center justify-between gap-3">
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

                        {metrics.length > 0 ? (
                          <div className="h-80 w-full">
                            <ResponsiveContainer width="100%" height="100%">
                              <LineChart
                                data={metrics}
                                margin={{
                                  top: 8,
                                  right: 16,
                                  left: 0,
                                  bottom: 0,
                                }}
                              >
                                <CartesianGrid
                                  strokeDasharray="3 3"
                                  stroke="var(--border-soft)"
                                />
                                <XAxis
                                  dataKey="date"
                                  tickFormatter={formatChartDate}
                                  tick={{
                                    fontSize: 11,
                                    fill: "var(--text-muted)",
                                  }}
                                  axisLine={false}
                                  tickLine={false}
                                />
                                <YAxis
                                  yAxisId="currency"
                                  orientation="left"
                                  hide={
                                    !trendMetrics.some((metric) =>
                                      CURRENCY_TREND_METRICS.includes(metric),
                                    )
                                  }
                                  tickFormatter={(value: number) =>
                                    formatCurrency(Number(value))
                                  }
                                  tick={{
                                    fontSize: 11,
                                    fill: "var(--text-muted)",
                                  }}
                                  axisLine={false}
                                  tickLine={false}
                                  width={72}
                                />
                                <YAxis
                                  yAxisId="standard"
                                  orientation="right"
                                  hide={
                                    !trendMetrics.some(
                                      (metric) =>
                                        !CURRENCY_TREND_METRICS.includes(
                                          metric,
                                        ),
                                    )
                                  }
                                  tick={{
                                    fontSize: 11,
                                    fill: "var(--text-muted)",
                                  }}
                                  axisLine={false}
                                  tickLine={false}
                                  width={48}
                                />
                                <Tooltip
                                 labelFormatter={(label) =>
  formatDisplayDate(String(label))
}
                                  formatter={(value, name) => {
                                    const metric = name as TrendMetric;
                                    return [
                                      formatMetric(metric, Number(value)),
                                      metricLabel[metric] || name,
                                    ];
                                  }}
                                  contentStyle={{
                                    borderRadius: "10px",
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
                                      CURRENCY_TREND_METRICS.includes(metric)
                                        ? "currency"
                                        : "standard"
                                    }
                                    stroke={CHART_COLORS[metric]}
                                    strokeWidth={3}
                                    dot={false}
                                    activeDot={{ r: 5 }}
                                  />
                                ))}
                              </LineChart>
                            </ResponsiveContainer>
                          </div>
                        ) : (
                          <div className="py-16 text-center text-xs text-[var(--text-muted)]">
                            No daily performance data for this date range.
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="max-w-full overflow-x-auto">
                        <table
                          className="w-full text-sm"
                          style={{
                            minWidth: `${Math.max(
                              720,
                              180 + performanceTableColumns.length * 125,
                            )}px`,
                          }}
                        >
                          <thead>
                            <tr className="border-b border-[var(--border-soft)] text-xs text-[var(--text-muted)]">
                              <th className="py-2 text-left font-semibold">
                                Date
                              </th>
                              {performanceTableColumns.map((column) => (
                                <th
                                  key={column.key}
                                  className="whitespace-nowrap px-3 py-2 text-right font-semibold"
                                >
                                  {column.label}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {metrics.length > 0 ? (
                              metrics.map((dailyMetric) => (
                                <tr
                                  key={dailyMetric.date}
                                  className="border-b border-[var(--border-soft)] last:border-0"
                                >
                                  <td className="py-3 text-[var(--text-main)]">
                                    {formatDisplayDate(dailyMetric.date)}
                                  </td>
                                  {performanceTableColumns.map((column) => (
                                    <td
                                      key={column.key}
                                      className="whitespace-nowrap px-3 py-3 text-right text-[var(--text-main)]"
                                    >
                                      {formatDashboardMetric(
                                        column.key,
                                        dailyMetric,
                                      )}
                                    </td>
                                  ))}
                                </tr>
                              ))
                            ) : (
                              <tr>
                                <td
                                  colSpan={1 + performanceTableColumns.length}
                                  className="py-12 text-center text-xs text-[var(--text-muted)]"
                                >
                                  No daily performance data for this date range.
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>

                  <BreakdownTable
                    title="Ad Sets"
                    description={`${adSets.length} ad set${adSets.length === 1 ? "" : "s"} in this campaign`}
                    rows={adSets.map((adSet) => ({
                      id: adSet.adSetId,
                      name: adSet.adSetName,
                      status: adSet.status,
                      spend: adSet.spend,
                      reach: adSet.reach,
                      impressions: adSet.impressions,
                      clicks: adSet.clicks,
                      ctr: adSet.ctr,
                      cpc: adSet.cpc,
                      cpm: adSet.cpm,
                      frequency: adSet.frequency,
                      results: adSet.results,
                      costPerResult: adSet.costPerResult,
                      linkClicks: adSet.linkClicks,
                      messagingConversationsStarted:
                        adSet.messagingConversationsStarted,
                      newMessagingContacts: adSet.newMessagingContacts,
                    }))}
                    formatCurrency={formatCurrency}
                    selectedColumns={metricSettings.adSets}
                  />

                  <div className="mt-4">
                    <BreakdownTable
                      title="Ads"
                      description={`${ads.length} ad${ads.length === 1 ? "" : "s"} in this campaign`}
                      rows={ads.map((ad) => ({
                        id: ad.adId,
                        name: ad.adName,
                        parentName: ad.adSetName,
                        status: ad.status,
                        spend: ad.spend,
                        reach: ad.reach,
                        impressions: ad.impressions,
                        clicks: ad.clicks,
                        ctr: ad.ctr,
                        cpc: ad.cpc,
                        cpm: ad.cpm,
                        frequency: ad.frequency,
                        results: ad.results,
                        costPerResult: ad.costPerResult,
                        linkClicks: ad.linkClicks,
                        messagingConversationsStarted:
                          ad.messagingConversationsStarted,
                        newMessagingContacts: ad.newMessagingContacts,
                      }))}
                      formatCurrency={formatCurrency}
                      selectedColumns={metricSettings.ads}
                    />
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </main>

      {showMetricSettingsModal && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/40 p-4"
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
            aria-labelledby="campaign-metric-settings-title"
            className="max-h-[92vh] w-full max-w-4xl overflow-hidden rounded-2xl border border-[var(--border-soft)] bg-[var(--card-bg)] shadow-2xl"
          >
            <div className="flex items-start justify-between border-b border-[var(--border-soft)] px-5 py-4 sm:px-6 sm:py-5">
              <div>
                <h2
                  id="campaign-metric-settings-title"
                  className="text-lg font-black text-[var(--text-main)]"
                >
                  Customize Metrics
                </h2>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Choose which metrics appear in each campaign section, then
                  save all changes at once.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowMetricSettingsModal(false)}
                aria-label="Close metric settings"
                className="rounded-lg px-2 py-1 text-xl text-[var(--text-muted)] hover:bg-[var(--app-bg)] hover:text-[var(--text-main)]"
              >
                ×
              </button>
            </div>

            <div className="max-h-[calc(92vh-150px)] space-y-4 overflow-y-auto px-5 py-4 sm:px-6 sm:py-5">
              {metricSettingSections.map((section) => (
                <section
                  key={section.key}
                  className="rounded-xl border border-[var(--border-soft)] p-4"
                >
                  <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-black text-[var(--text-main)]">
                        {section.title}
                      </h3>
                      <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                        {section.description}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          setAllSectionMetrics(section.key, [
                            ...section.metrics,
                          ])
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
                    {section.metrics.map((metric) => {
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
                          <span>{BREAKDOWN_METRIC_LABELS[metric]}</span>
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

            <div className="flex flex-col-reverse gap-2 border-t border-[var(--border-soft)] px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <button
                type="button"
                onClick={resetDashboardMetricSettings}
                className="rounded-full px-4 py-2 text-xs font-semibold text-[var(--text-muted)] hover:bg-[var(--app-bg)] hover:text-[var(--text-main)]"
              >
                Reset to default
              </button>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowMetricSettingsModal(false)}
                  className="flex-1 rounded-full border border-[var(--border-soft)] px-4 py-2 text-xs font-semibold text-[var(--text-main)] sm:flex-none"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={saveDashboardMetricSettings}
                  className="flex-1 rounded-full bg-[var(--primary)] px-5 py-2 text-xs font-semibold text-white transition hover:bg-[var(--primary-hover)] sm:flex-none"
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
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/40 p-4"
          role="presentation"
          onMouseDown={(event) => {
            if (event.currentTarget === event.target) setShowExportModal(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="campaign-export-title"
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[var(--border-soft)] bg-[var(--card-bg)] shadow-2xl"
          >
            <div className="flex items-start justify-between border-b border-[var(--border-soft)] px-6 py-5">
              <div>
                <h2
                  id="campaign-export-title"
                  className="text-lg font-black text-[var(--text-main)]"
                >
                  Customize Campaign Report
                </h2>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Choose the KPIs, performance data, and breakdown tables to
                  include in the PDF.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowExportModal(false)}
                aria-label="Close export options"
                className="rounded-lg px-2 py-1 text-xl text-[var(--text-muted)] hover:bg-[var(--app-bg)]"
              >
                ×
              </button>
            </div>

            <div className="space-y-5 px-6 py-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-[var(--text-muted)]">
                  {totalReportSelectionCount} report item
                  {totalReportSelectionCount === 1 ? "" : "s"} selected
                </p>
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={applyRecommendedReportSelection}
                    className="text-xs font-semibold text-[var(--primary)]"
                  >
                    Recommended
                  </button>
                  <button
                    type="button"
                    onClick={clearReportSelection}
                    className="text-xs font-semibold text-[var(--text-muted)]"
                  >
                    Clear
                  </button>
                </div>
              </div>

              <section>
                <h3 className="text-sm font-black text-[var(--text-main)]">
                  Metric Format
                </h3>
                <p className="mb-3 mt-1 text-[11px] text-[var(--text-muted)]">
                  Choose one or more formats for each metric. Charts are placed
                  one per row in the PDF.
                </p>

                <div className="overflow-x-auto rounded-xl border border-[var(--border-soft)]">
                  <div className="min-w-[520px]">
                    <div className="grid grid-cols-[minmax(0,1fr)_68px_68px_68px] items-center bg-[var(--app-bg)] px-3 py-2 text-[10px] font-bold uppercase tracking-wide text-[var(--text-muted)]">
                      <span>Metric</span>
                      <span className="text-center">KPI</span>
                      <span className="text-center">Chart</span>
                      <span className="text-center">Table</span>
                    </div>

                    {availableReportMetrics.map((metric) => {
                      const formats: Array<{
                        id: MetricReportFormat;
                        selected: boolean;
                      }> = [
                        {
                          id: "kpi",
                          selected: reportKpiMetrics.includes(metric),
                        },
                        {
                          id: "chart",
                          selected: reportChartMetrics.includes(metric),
                        },
                        {
                          id: "table",
                          selected: reportTableMetrics.includes(metric),
                        },
                      ];

                      return (
                        <div
                          key={metric}
                          className="grid grid-cols-[minmax(0,1fr)_68px_68px_68px] items-center border-t border-[var(--border-soft)] px-3 py-2"
                        >
                          <span className="pr-3 text-xs font-semibold text-[var(--text-main)]">
                            {metricLabel[metric]}
                          </span>
                          {formats.map((format) => (
                            <div
                              key={format.id}
                              className="flex justify-center"
                            >
                              <button
                                type="button"
                                aria-label={`${metricLabel[metric]} as ${format.id}`}
                                aria-pressed={format.selected}
                                onClick={() =>
                                  toggleMetricFormat(metric, format.id)
                                }
                                className={`flex h-7 w-9 items-center justify-center rounded-md border text-xs font-bold transition ${
                                  format.selected
                                    ? "border-[var(--primary)] bg-[var(--primary)] text-white"
                                    : "border-[var(--border-soft)] bg-[var(--card-bg)] text-transparent hover:border-[var(--primary)]"
                                }`}
                              >
                                ✓
                              </button>
                            </div>
                          ))}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </section>

              <section>
                <h3 className="text-sm font-black text-[var(--text-main)]">
                  Breakdown Tables
                </h3>
                <p className="mb-3 mt-1 text-[11px] text-[var(--text-muted)]">
                  These use the columns currently selected in each table on the
                  campaign page.
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-[var(--border-soft)] px-4 py-3 text-sm text-[var(--text-main)] hover:bg-[var(--app-bg)]">
                    <input
                      type="checkbox"
                      checked={includeAdSetsTable}
                      onChange={(event) =>
                        setIncludeAdSetsTable(event.target.checked)
                      }
                      className="h-4 w-4 accent-[var(--primary)]"
                    />
                    Ad Sets Table
                  </label>
                  <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-[var(--border-soft)] px-4 py-3 text-sm text-[var(--text-main)] hover:bg-[var(--app-bg)]">
                    <input
                      type="checkbox"
                      checked={includeAdsTable}
                      onChange={(event) =>
                        setIncludeAdsTable(event.target.checked)
                      }
                      className="h-4 w-4 accent-[var(--primary)]"
                    />
                    Ads Table
                  </label>
                </div>
              </section>
            </div>

            <div className="flex justify-end gap-2 border-t border-[var(--border-soft)] px-6 py-4">
              <button
                type="button"
                onClick={() => setShowExportModal(false)}
                className="rounded-full border border-[var(--border-soft)] px-4 py-2 text-xs font-semibold text-[var(--text-main)]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={openReportPreview}
                disabled={totalReportSelectionCount === 0}
                className="rounded-full bg-[var(--primary)] px-5 py-2 text-xs font-semibold text-white transition hover:bg-[var(--primary-hover)] disabled:opacity-50"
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

type BreakdownDisplayRow = PerformanceValues & {
  id: string;
  name: string;
  parentName?: string;
  status?: string;
};

function BreakdownTable({
  title,
  description,
  rows,
  formatCurrency,
  selectedColumns,
}: {
  title: string;
  description: string;
  rows: BreakdownDisplayRow[];
  formatCurrency: (value: number) => string;
  selectedColumns: BreakdownMetricKey[];
}) {
  const allMetricColumns: Array<{
    key: BreakdownMetricKey;
    label: string;
    render: (row: BreakdownDisplayRow) => string;
  }> = [
    {
      key: "spend",
      label: "Spend",
      render: (row) => formatCurrency(row.spend),
    },
    {
      key: "reach",
      label: "Reach",
      render: (row) => Number(row.reach || 0).toLocaleString(),
    },
    {
      key: "impressions",
      label: "Impressions",
      render: (row) => Number(row.impressions || 0).toLocaleString(),
    },
    {
      key: "frequency",
      label: "Frequency",
      render: (row) => Number(row.frequency || 0).toFixed(2),
    },
    {
      key: "clicks",
      label: "Clicks",
      render: (row) => Number(row.clicks || 0).toLocaleString(),
    },
    {
      key: "linkClicks",
      label: "Link Clicks",
      render: (row) => Number(row.linkClicks || 0).toLocaleString(),
    },
    {
      key: "messagingConversationsStarted",
      label: "Messaging Conversations Started",
      render: (row) =>
        Number(row.messagingConversationsStarted || 0).toLocaleString(),
    },
    {
      key: "newMessagingContacts",
      label: "New Messaging Contacts",
      render: (row) => Number(row.newMessagingContacts || 0).toLocaleString(),
    },
    {
      key: "ctr",
      label: "CTR",
      render: (row) => `${Number(row.ctr || 0).toFixed(2)}%`,
    },
    {
      key: "cpc",
      label: "CPC",
      render: (row) => formatCurrency(row.cpc),
    },
    {
      key: "costPerResult",
      label: "Cost per Result",
      render: (row) => formatCurrency(row.costPerResult),
    },
    {
      key: "cpm",
      label: "Cost per Mille (CPM)",
      render: (row) => formatCurrency(row.cpm),
    },
  ];

  const visibleColumns = allMetricColumns.filter((column) =>
    selectedColumns.includes(column.key),
  );

  return (
    <section className="min-w-0 rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] p-5 shadow-sm">
      <div className="mb-4">
        <h2 className="text-sm font-black text-[var(--text-main)]">{title}</h2>
        <p className="mt-1 text-xs text-[var(--text-muted)]">{description}</p>
      </div>

      <div className="space-y-3 sm:hidden">
        {rows.length > 0 ? (
          rows.map((row) => (
            <article
              key={row.id}
              className="rounded-lg border border-[var(--border-soft)] p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="break-words text-sm font-semibold text-[var(--text-main)]">
                    {row.name}
                  </p>
                  <p className="mt-1 break-all text-[10px] text-[var(--text-muted)]">
                    {row.parentName ? `${row.parentName} - ` : ""}ID {row.id}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold ${statusClass(
                    row.status,
                  )}`}
                >
                  {row.status || "Unknown"}
                </span>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-xs">
                {visibleColumns.map((column) => (
                  <div key={column.key}>
                    <p className="text-[10px] uppercase tracking-wide text-[var(--text-muted)]">
                      {column.label}
                    </p>
                    <p className="mt-1 text-[var(--text-main)]">
                      {column.render(row)}
                    </p>
                  </div>
                ))}
              </div>
            </article>
          ))
        ) : (
          <p className="py-12 text-center text-xs text-[var(--text-muted)]">
            No {title.toLowerCase()} found for this date range.
          </p>
        )}
      </div>

      <div className="hidden max-w-full overflow-x-auto sm:block">
        <table
          className="w-full text-sm"
          style={{
            minWidth: `${Math.max(720, 380 + visibleColumns.length * 125)}px`,
          }}
        >
          <thead>
            <tr className="border-b border-[var(--border-soft)] text-xs text-[var(--text-muted)]">
              <th className="py-2 pr-4 text-left font-semibold">Name</th>
              <th className="px-3 py-2 text-left font-semibold">Status</th>
              {visibleColumns.map((column) => (
                <th
                  key={column.key}
                  className="whitespace-nowrap px-3 py-2 text-right font-semibold"
                >
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length > 0 ? (
              rows.map((row) => (
                <tr
                  key={row.id}
                  className="border-b border-[var(--border-soft)] last:border-0"
                >
                  <td className="max-w-[320px] py-3 pr-4 text-[var(--text-main)]">
                    <span className="block truncate font-semibold">
                      {row.name}
                    </span>
                    <span className="mt-0.5 block truncate text-[10px] text-[var(--text-muted)]">
                      {row.parentName ? `${row.parentName} · ` : ""}ID {row.id}
                    </span>
                  </td>
                  <td className="px-3 py-3">
                    <span
                      className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold ${statusClass(
                        row.status,
                      )}`}
                    >
                      {row.status || "Unknown"}
                    </span>
                  </td>
                  {visibleColumns.map((column) => (
                    <td
                      key={column.key}
                      className="whitespace-nowrap px-3 py-3 text-right text-[var(--text-main)]"
                    >
                      {column.render(row)}
                    </td>
                  ))}
                </tr>
              ))
            ) : (
              <tr>
                <td
                  colSpan={2 + visibleColumns.length}
                  className="py-12 text-center text-xs text-[var(--text-muted)]"
                >
                  No {title.toLowerCase()} found for this date range.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default function CampaignDetailPage() {
  return (
    <Suspense fallback={<AudienceSkeleton />}>
      <CampaignDetailContent />
    </Suspense>
  );
}
