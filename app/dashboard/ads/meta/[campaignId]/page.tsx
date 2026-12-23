"use client";

import { fetchAnalytics } from "@/lib/analytics-request-cache";

export const dynamic = "force-dynamic";

import Sidebar, { useSidebarCollapse } from "@/components/sidebar";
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
  Activity,
  ArrowLeft,
  CircleDollarSign,
  Eye,
  FileDown,
  Layers3,
  Link2,
  Megaphone,
  MessageCircle,
  MousePointerClick,
  Percent,
  Settings2,
  Target,
  Users,
  type LucideIcon,
} from "lucide-react";
import { StudioComparisonChart } from "@/components/studio-comparison-chart";
import { StudioAdsDateRange } from "@/components/studio-ads-date-range";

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
  spend: "var(--studio-accent)",
  reach: "var(--studio-good)",
  impressions: "var(--studio-spark-info)",
  clicks: "var(--studio-warning)",
  frequency: "var(--studio-ads-frequency)",
  messagingConversationsStarted: "var(--studio-ads-messages)",
  newMessagingContacts: "var(--studio-ads-contacts)",
  costPerResult: "var(--studio-ads-cost)",
  linkClicks: "var(--studio-ads-link-clicks)",
  cpm: "var(--studio-ads-cpm)",
};

const METRIC_ICONS: Record<BreakdownMetricKey, LucideIcon> = {
  spend: CircleDollarSign,
  reach: Users,
  impressions: Eye,
  clicks: MousePointerClick,
  frequency: Activity,
  messagingConversationsStarted: MessageCircle,
  newMessagingContacts: Users,
  costPerResult: Target,
  linkClicks: Link2,
  ctr: Percent,
  cpc: CircleDollarSign,
  cpm: CircleDollarSign,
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
  const { data: session, status } = useSession();
  const userId = (session?.user as { id?: string } | undefined)?.id;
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

  const [sidebarCollapsed, setSidebarCollapsed] = useSidebarCollapse();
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
      const response = await fetchAnalytics(userId, `/api/meta/ads-breakdown?${query.toString()}`);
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
  }, [status, userId, clientId, campaignId, appliedStartDate, appliedEndDate]);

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

  if (status === "loading") return <AudienceSkeleton />;

  const dateToolbar = clientId ? (
    <StudioAdsDateRange
      label={
        datePreset === "last7"
          ? "Last 7 days"
          : datePreset === "last30"
            ? "Last 30 days"
            : datePreset === "thisMonth"
              ? "This month"
              : `${formatChartDate(appliedStartDate)} – ${formatChartDate(appliedEndDate)}`
      }
      rangeDescription={`${formatDisplayDate(appliedStartDate)} to ${formatDisplayDate(appliedEndDate)}`}
      start={startDate}
      end={endDate}
      constrainDates
      onStartChange={(value) => {
        setStartDate(value);
        setDatePreset("custom");
      }}
      onEndChange={(value) => {
        setEndDate(value);
        setDatePreset("custom");
      }}
    >
      <button
        type="button"
        onClick={() => applyPreset("last7")}
        aria-pressed={datePreset === "last7"}
        className="studio-secondary min-h-8 px-2.5 py-1 text-xs"
      >
        Last 7 days
      </button>
      <button
        type="button"
        onClick={() => applyPreset("last30")}
        aria-pressed={datePreset === "last30"}
        className="studio-secondary min-h-8 px-2.5 py-1 text-xs"
      >
        Last 30 days
      </button>
      <button
        type="button"
        onClick={() => applyPreset("thisMonth")}
        aria-pressed={datePreset === "thisMonth"}
        className="studio-secondary min-h-8 px-2.5 py-1 text-xs"
      >
        This month
      </button>
      <button
        type="button"
        onClick={applyCustomRange}
        className="studio-primary min-h-8 px-3 py-1 text-xs"
      >
        Apply
      </button>
    </StudioAdsDateRange>
  ) : null;

  return (
    <div className="flex min-h-screen min-w-0 bg-canvas">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed((previous) => !previous)}
        headerActions={dateToolbar}
      />

      <main className="min-w-0 flex-1">
        <div className="studio-page studio-analytics-page">
          {dateToolbar && <div className="studio-compact-toolbar">{dateToolbar}</div>}
          <button
            type="button"
            onClick={returnToCampaigns}
            className="studio-tile-link w-fit"
          >
            <ArrowLeft size={15} />
            Back to all campaigns
          </button>
          <header className="studio-analytics-heading">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="studio-heading break-words">
                  {campaign?.campaignName || "Campaign details"}
                </h1>
                {campaign?.status && (
                  <span
                    className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold ${statusClass(campaign.status)}`}
                  >
                    {campaign.status}
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-sm text-muted">
                {campaign?.objective || "Campaign performance"} · ID{" "}
                {campaignId}
              </p>
              {clientId && (
                <p className="mt-1 text-xs text-muted">
                  <time dateTime={appliedStartDate}>
                    {formatDisplayDate(appliedStartDate)}
                  </time>
                  {" – "}
                  <time dateTime={appliedEndDate}>
                    {formatDisplayDate(appliedEndDate)}
                  </time>
                </p>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={openMetricSettings}
                disabled={loading || !campaign}
                className="studio-secondary"
              >
                <Settings2 size={15} />
                Customize metrics
              </button>
              <button
                type="button"
                onClick={() => setShowExportModal(true)}
                disabled={loading || !campaign}
                className="studio-primary"
              >
                <FileDown size={15} />
                Export report
              </button>
            </div>
          </header>

          {!clientId ? (
            <div className="studio-tile studio-analytics-panel p-8 text-center">
              <h2 className="mb-2 text-lg font-semibold">No client selected</h2>
              <p className="text-sm text-muted">
                Select a workspace from the top bar to view this campaign.
              </p>
            </div>
          ) : (
            <>
              {error && (
                <div
                  role="alert"
                  className="studio-analytics-notice bg-accent-wash text-accent-ink"
                >
                  {error}
                </div>
              )}

              {loading ? (
                <p
                  role="status"
                  className="studio-tile studio-analytics-panel p-8 text-center text-sm text-muted"
                >
                  Loading campaign performance…
                </p>
              ) : (
                <>
                  {summaryCards.length > 0 && (
                    <section
                      className="grid min-w-0 grid-cols-1 gap-3 min-[400px]:grid-cols-2 lg:grid-cols-4"
                      aria-label="Campaign performance metrics"
                    >
                      {summaryCards.map((item) => {
                        const Icon = METRIC_ICONS[item.key];
                        return (
                          <article
                            key={item.key}
                            className="studio-tile studio-overview-metric studio-analytics-metric"
                          >
                            <h2>
                              <Icon size={16} />
                              {item.label}
                            </h2>
                            <strong>{item.value}</strong>
                          </article>
                        );
                      })}
                    </section>
                  )}

                  <section
                    className="studio-tile studio-analytics-chart-card studio-ads-trend"
                    data-view={viewMode}
                    aria-labelledby="meta-performance-title"
                  >
                    <header className="studio-overview-card-header">
                      <div>
                        <h2 id="meta-performance-title">
                          <Activity size={17} />
                          Performance over time
                        </h2>
                        <p className="mt-1.5 text-xs text-muted">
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
                      <div
                        className="studio-segments"
                        role="group"
                        aria-label="Campaign performance view"
                      >
                        {(["chart", "table"] as ViewMode[]).map((mode) => (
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
                        <div className="studio-analytics-trend-controls">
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
                                  className="studio-secondary studio-analytics-metric-choice min-h-8 px-2.5 py-1 text-xs"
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
                        {metrics.length > 0 ? (
                          <StudioComparisonChart<TrendMetric>
                            data={metrics}
                            metrics={trendMetrics}
                            colors={CHART_COLORS}
                            labels={metricLabel}
                            axes={[
                              {
                                id: "currency",
                                orientation: "left",
                                width: 72,
                                tickFormatter: formatCurrency,
                              },
                              {
                                id: "standard",
                                orientation: "right",
                                width: 48,
                              },
                            ]}
                            axisForMetric={(metric) =>
                              CURRENCY_TREND_METRICS.includes(metric)
                                ? "currency"
                                : "standard"
                            }
                            formatTick={formatChartDate}
                            formatDate={formatDisplayDate}
                            formatMetric={formatMetric}
                          />
                        ) : (
                          <p className="studio-analytics-chart-empty">
                            No daily performance data for this date range.
                          </p>
                        )}
                      </>
                    ) : (
                      <div className="studio-analytics-trend-controls">
                        <div className="max-w-full overflow-x-auto overscroll-x-contain">
                          <table
                            className="studio-analytics-table w-full text-sm"
                            style={{
                              minWidth: `${Math.max(
                                720,
                                180 + performanceTableColumns.length * 125,
                              )}px`,
                            }}
                          >
                            <thead>
                              <tr className="border-b border-edge text-xs text-muted">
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
                                    className="border-b border-edge last:border-0"
                                  >
                                    <td className="py-3 text-ink">
                                      {formatDisplayDate(dailyMetric.date)}
                                    </td>
                                    {performanceTableColumns.map((column) => (
                                      <td
                                        key={column.key}
                                        className="whitespace-nowrap px-3 py-3 text-right text-ink"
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
                                    className="py-12 text-center text-xs text-muted"
                                  >
                                    No daily performance data for this date
                                    range.
                                  </td>
                                </tr>
                              )}
                            </tbody>
                          </table>
                        </div>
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
                </>
              )}
            </>
          )}
        </div>
      </main>

      {showMetricSettingsModal && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-veil p-4"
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
            className="max-h-[92vh] w-full max-w-4xl overflow-hidden rounded-[22px] border border-edge bg-tile shadow-2xl"
          >
            <div className="flex items-start justify-between border-b border-edge px-5 py-4 sm:px-6 sm:py-5">
              <div>
                <h2
                  id="campaign-metric-settings-title"
                  className="text-lg font-black text-ink"
                >
                  Customize Metrics
                </h2>
                <p className="mt-1 text-xs text-muted">
                  Choose which metrics appear in each campaign section, then
                  save all changes at once.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowMetricSettingsModal(false)}
                aria-label="Close metric settings"
                className="rounded-lg px-2 py-1 text-xl text-muted hover:bg-canvas hover:text-ink"
              >
                ×
              </button>
            </div>

            <div className="max-h-[calc(92vh-150px)] space-y-4 overflow-y-auto px-5 py-4 sm:px-6 sm:py-5">
              {metricSettingSections.map((section) => (
                <section
                  key={section.key}
                  className="rounded-xl border border-edge p-4"
                >
                  <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-black text-ink">
                        {section.title}
                      </h3>
                      <p className="mt-1 text-[11px] text-muted">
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
                    {section.metrics.map((metric) => {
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
                          <span>{BREAKDOWN_METRIC_LABELS[metric]}</span>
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

            <div className="flex flex-col-reverse gap-2 border-t border-edge px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <button
                type="button"
                onClick={resetDashboardMetricSettings}
                className="rounded-full px-4 py-2 text-xs font-semibold text-muted hover:bg-canvas hover:text-ink"
              >
                Reset to default
              </button>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowMetricSettingsModal(false)}
                  className="studio-secondary flex-1 sm:flex-none"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={saveDashboardMetricSettings}
                  className="studio-primary flex-1 sm:flex-none"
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
          className="fixed inset-0 z-[80] flex items-center justify-center bg-veil p-4"
          role="presentation"
          onMouseDown={(event) => {
            if (event.currentTarget === event.target) setShowExportModal(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="campaign-export-title"
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-[22px] border border-edge bg-tile shadow-2xl"
          >
            <div className="flex items-start justify-between border-b border-edge px-6 py-5">
              <div>
                <h2
                  id="campaign-export-title"
                  className="text-lg font-black text-ink"
                >
                  Customize Campaign Report
                </h2>
                <p className="mt-1 text-xs text-muted">
                  Choose the KPIs, performance data, and breakdown tables to
                  include in the PDF.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowExportModal(false)}
                aria-label="Close export options"
                className="rounded-lg px-2 py-1 text-xl text-muted hover:bg-canvas"
              >
                ×
              </button>
            </div>

            <div className="space-y-5 px-6 py-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-muted">
                  {totalReportSelectionCount} report item
                  {totalReportSelectionCount === 1 ? "" : "s"} selected
                </p>
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={applyRecommendedReportSelection}
                    className="text-xs font-semibold text-accent-ink"
                  >
                    Recommended
                  </button>
                  <button
                    type="button"
                    onClick={clearReportSelection}
                    className="text-xs font-semibold text-muted"
                  >
                    Clear
                  </button>
                </div>
              </div>

              <section>
                <h3 className="text-sm font-black text-ink">Metric Format</h3>
                <p className="mb-3 mt-1 text-[11px] text-muted">
                  Choose one or more formats for each metric. Charts are placed
                  one per row in the PDF.
                </p>

                <div className="overflow-x-auto rounded-xl border border-edge">
                  <div className="min-w-[520px]">
                    <div className="grid grid-cols-[minmax(0,1fr)_68px_68px_68px] items-center bg-canvas px-3 py-2 text-[10px] font-bold uppercase tracking-wide text-muted">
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
                          className="grid grid-cols-[minmax(0,1fr)_68px_68px_68px] items-center border-t border-edge px-3 py-2"
                        >
                          <span className="pr-3 text-xs font-semibold text-ink">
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
                                    ? "border-coral bg-action text-on-action"
                                    : "border-edge bg-tile text-transparent hover:border-coral"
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
                <h3 className="text-sm font-black text-ink">
                  Breakdown Tables
                </h3>
                <p className="mb-3 mt-1 text-[11px] text-muted">
                  These use the columns currently selected in each table on the
                  campaign page.
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-edge px-4 py-3 text-sm text-ink hover:bg-canvas">
                    <input
                      type="checkbox"
                      checked={includeAdSetsTable}
                      onChange={(event) =>
                        setIncludeAdSetsTable(event.target.checked)
                      }
                      className="h-4 w-4 accent-coral"
                    />
                    Ad Sets Table
                  </label>
                  <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-edge px-4 py-3 text-sm text-ink hover:bg-canvas">
                    <input
                      type="checkbox"
                      checked={includeAdsTable}
                      onChange={(event) =>
                        setIncludeAdsTable(event.target.checked)
                      }
                      className="h-4 w-4 accent-coral"
                    />
                    Ads Table
                  </label>
                </div>
              </section>
            </div>

            <div className="flex justify-end gap-2 border-t border-edge px-6 py-4">
              <button
                type="button"
                onClick={() => setShowExportModal(false)}
                className="studio-secondary"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={openReportPreview}
                disabled={totalReportSelectionCount === 0}
                className="studio-primary"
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
    <section className="studio-tile studio-analytics-panel min-w-0 p-4 sm:p-5">
      <header className="studio-overview-card-header">
        <h2>
          {title === "Ad Sets" ? (
            <Layers3 size={17} />
          ) : (
            <Megaphone size={17} />
          )}
          {title}
        </h2>
      </header>
      <p className="mb-3 mt-1 text-xs text-muted">{description}</p>

      <div className="space-y-3 sm:hidden">
        {rows.length > 0 ? (
          rows.map((row) => (
            <article
              key={row.id}
              className="rounded-xl border border-edge bg-canvas p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="break-words text-sm font-semibold text-ink">
                    {row.name}
                  </p>
                  <p className="mt-1 break-all text-[10px] text-muted">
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
                    <p className="text-[10px] uppercase tracking-wide text-muted">
                      {column.label}
                    </p>
                    <p className="mt-1 text-ink">{column.render(row)}</p>
                  </div>
                ))}
              </div>
            </article>
          ))
        ) : (
          <p className="py-12 text-center text-xs text-muted">
            No {title.toLowerCase()} found for this date range.
          </p>
        )}
      </div>

      <div className="hidden max-w-full overflow-x-auto sm:block">
        <table
          className="studio-analytics-table w-full text-sm"
          style={{
            minWidth: `${Math.max(720, 380 + visibleColumns.length * 125)}px`,
          }}
        >
          <thead>
            <tr className="border-b border-edge text-xs text-muted">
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
                <tr key={row.id} className="border-b border-edge last:border-0">
                  <td className="max-w-[320px] py-3 pr-4 text-ink">
                    <span className="block truncate font-semibold">
                      {row.name}
                    </span>
                    <span className="mt-0.5 block truncate text-[10px] text-muted">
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
                      className="whitespace-nowrap px-3 py-3 text-right text-ink"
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
                  className="py-12 text-center text-xs text-muted"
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
