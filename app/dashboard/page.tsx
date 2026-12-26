"use client";

import { fetchAnalytics, invalidateAnalytics } from "@/lib/analytics-request-cache";
import { ratePresentation } from "@/lib/meta/engagement-rate";

import DashboardSkeleton from "@/components/skeletons/DashboardSkeleton";
import { useSession } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import Sidebar, { useSidebarCollapse } from "@/components/sidebar";
import { useTopContent } from "@/components/studio-top-content";
import { StudioSparkline } from "@/components/studio-sparkline";
import { StudioDailyChart } from "@/components/studio-daily-chart";
import { OverviewAcquisition, OverviewAudience } from "@/components/studio-overview-tiles";
import { studioCompact, studioNumber, studioParams, useStudioResource, type StudioTraffic } from "@/components/studio-readouts";
import { TikTokTopContent, tiktokInteractionCount, topTikTokCountry, totalTikTokMetric, useTikTokAnalytics, useTikTokConnection } from "@/components/tiktok-organic-analytics";
import { useRef } from "react";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import Link from "next/link";
import { Activity, ArrowUpRight, CalendarDays, Download, Eye, Globe, Heart, Menu, RefreshCw, Sparkles, User, UserPlus, Users, Zap, type LucideIcon } from "lucide-react";

type Platform = "facebook" | "instagram";

const FACEBOOK_ALL_TIME_START = "2025-01-01";

type DailyPoint = Record<string, unknown>;

function metricPoint(row: DailyPoint | undefined, key: string) {
  const value = row?.[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function dayValue(date: string) {
  return Date.parse(`${date}T00:00:00Z`);
}

const dayLength = 86400000;

function OverviewChange({ value }: { value: number }) {
  return <span className={value < 0 ? "studio-trend-negative" : "studio-trend-positive"}>{value < 0 ? "\u25bc" : "\u25b2"} {Math.abs(value).toFixed(1)}%</span>;
}

function OverviewMetric({ icon: Icon, label, value, values, note, hint, color, href }: { icon: LucideIcon; label: string; value: string; values: (number | null)[]; note?: string; hint?: string; color?: string; href?: string }) {
  return (
    <section className="studio-tile studio-overview-metric">
      <header className="studio-overview-card-header w-full">
        <h2><Icon size={16} />{label}</h2>
        {href && <Link className="studio-tile-link" href={href}>Traffic acquisition <ArrowUpRight size={13} /></Link>}
      </header>
      <strong>{value}</strong>
      {hint && <span className="text-xs text-muted">{hint}</span>}
      {note && <span className="studio-trend-positive">{note}</span>}
      <StudioSparkline values={values} color={color} />
    </section>
  );
}

const tiktokOverviewDate = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", dateStyle: "medium" });
const tiktokOverviewTick = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "short", day: "numeric" });
const overviewMetricValue = (value: number | null) => value === null ? "—" : studioNumber.format(value);

function TikTokClientOverview({ clientId, userId, accountVersion, start, end }: {
  clientId: string;
  userId?: string;
  accountVersion: string | null;
  start?: string;
  end?: string;
}) {
  const request = { clientId, userId, accountVersion, start, end };
  const performance = useTikTokAnalytics({ ...request, view: "performance" });
  const audience = useTikTokAnalytics({ ...request, view: "audience" });
  const range = performance?.data ?? audience?.data;
  const trafficQuery = range ? studioParams(clientId, range.start, range.end) : null;
  const { value: traffic } = useStudioResource<StudioTraffic>(trafficQuery ? `/api/ga4/traffic-acquisition?${trafficQuery}` : null);
  if (!performance || !audience) return <DashboardSkeleton contentOnly />;
  if (!range) {
    return (
      <div className="studio-tile p-5">
        <p role="alert" className="text-sm text-muted">{performance.error || audience.error || "TikTok analytics could not be loaded."}</p>
        <Link className="studio-secondary mt-3" href={`/dashboard/connections?${studioParams(clientId)}`}>Open Connections</Link>
      </div>
    );
  }

  const { start: rangeStart, end: rangeEnd } = range;
  const performanceRows = performance.data?.daily ?? [];
  const followerRows = audience.data?.daily ?? [];
  const views = totalTikTokMetric(performanceRows, "views");
  const newFollowers = totalTikTokMetric(followerRows, "newFollowers");
  const country = topTikTokCountry(audience.data?.breakdowns ?? []);
  const interactions = tiktokInteractionCount({
    likes: totalTikTokMetric(performanceRows, "likes"),
    comments: totalTikTokMetric(performanceRows, "comments"),
    shares: totalTikTokMetric(performanceRows, "shares"),
  });
  const analyticsQuery = studioParams(clientId, rangeStart, rangeEnd);
  analyticsQuery.set("platform", "tiktok");
  return (
    <div className="studio-overview-grid studio-social-overview-grid">
      <section className="studio-tile studio-overview-hero" aria-labelledby="tiktok-overview-views">
        <header className="studio-overview-card-header">
          <h2 id="tiktok-overview-views"><Eye size={16} />TikTok post views</h2>
        </header>
        <div className="studio-overview-hero-numbers">
          <strong>{views === null ? "—" : studioCompact.format(views)}</strong>
          <span>{tiktokOverviewDate.formatRange(new Date(rangeStart), new Date(rangeEnd))} (UTC)</span>
        </div>
        {views !== null ? (
          <StudioDailyChart className="studio-hero-chart" data={performanceRows} dataKey="views" label="Post views"
            formatTick={(date) => tiktokOverviewTick.format(new Date(date))}
            formatDate={(date) => tiktokOverviewDate.format(new Date(date))} />
        ) : (
          <p className="studio-overview-empty">TikTok post views are unavailable for this period.</p>
        )}
      </section>

      <div className="studio-overview-kpis" aria-label="Key metrics">
        <OverviewMetric icon={Heart} label="Post interactions" value={overviewMetricValue(interactions)}
          values={performanceRows.map(tiktokInteractionCount)} hint="Likes, comments, and shares" />
        <OverviewMetric icon={User} label="Profile views" value={overviewMetricValue(totalTikTokMetric(performanceRows, "profileViews"))}
          values={performanceRows.map(({ profileViews }) => profileViews)} />
        <OverviewMetric icon={UserPlus} label="New followers" value={overviewMetricValue(newFollowers)}
          values={[]} hint="This period" />
        <OverviewMetric icon={Globe} label="Website sessions - GA4"
          href={`/dashboard/traffic-acquisition?${trafficQuery}`}
          value={overviewMetricValue(traffic?.summary?.sessions ?? null)}
          values={traffic?.dailyTrend?.map(({ sessions }) => sessions) ?? []} color="var(--studio-spark-info)" />
      </div>

      <div className="studio-acquisition-row studio-facebook-row">
        <OverviewAcquisition clientId={clientId} start={rangeStart} end={rangeEnd}
          reachLabel="TikTok post views" reach={views} traffic={traffic} />
      </div>

      <div className="studio-social-details">
        <TikTokTopContent key={performance.query} data={performance.data ?? { posts: [], postsUnavailable: true }} />
        <section className="studio-tile studio-overview-brief" aria-labelledby="tiktok-overview-brief">
          <header className="studio-overview-card-header">
            <h2 id="tiktok-overview-brief"><Sparkles size={16} />TikTok · Period brief</h2>
          </header>
          <p>{newFollowers === null ? "Follower growth unavailable" : <><strong>{studioNumber.format(newFollowers)}</strong> new followers this period</>}</p>
          {country && <ul><li><Globe size={14} />Top follower country · {country.name} ({country.share})</li></ul>}
          <Link className="studio-primary studio-accent-action mt-auto w-full justify-center"
            href={`/dashboard/performance?${analyticsQuery}`}>Open TikTok Analytics</Link>
        </section>
      </div>
    </div>
  );
}

type MetricCoverage = {
  availableFrom: string;
  availableTo: string;
  points: number;
};

type ReportOption = {
  id: string;
  label: string;
  instagramOnly?: boolean;
};

type ReportOptionGroup = {
  id: string;
  label: string;
  options: ReportOption[];
};

const REPORT_OPTION_GROUPS: ReportOptionGroup[] = [
  {
    id: "overview",
    label: "Overview",
    options: [
      { id: "overview.totalFollowers", label: "Total Followers" },
      { id: "overview.newFollowers", label: "New Followers" },
      { id: "overview.totalPosts", label: "Total Posts" },
      { id: "overview.views", label: "Page Views / Reach" },
      { id: "overview.audienceGrowth", label: "Audience Growth" },
      { id: "overview.engagementTrend", label: "Engagement Trend" },
      { id: "overview.contentActivity", label: "Content Activity" },
      {
        id: "overview.engagementChart",
        label: "Engagement & Page Views / Reach Chart",
      },
      {
        id: "overview.followersChart",
        label: "Daily New Followers Chart",
      },
    ],
  },
  {
    id: "performance",
    label: "Performance",
    options: [
      {
        id: "performance.totalEngagements",
        label: "Total Engagements",
      },
      { id: "performance.totalViews", label: "Total Page Views / Reach" },
      { id: "performance.newFollows", label: "New Follows" },
      { id: "performance.engagementRate", label: "Engagement rate" },
      {
        id: "performance.engagementChart",
        label: "Daily Engagements Chart",
      },
      {
        id: "performance.viewsChart",
        label: "Daily Page Views / Reach Chart",
      },
    ],
  },
  {
    id: "audience",
    label: "Audience",
    options: [
      { id: "audience.totalFollowers", label: "Total Followers" },
      { id: "audience.newFollowers", label: "New Followers" },
      { id: "audience.avgDailyGrowth", label: "Average Daily Growth" },
      {
        id: "audience.dailyFollowersChart",
        label: "Daily New Followers Chart",
      },
      {
        id: "audience.ageChart",
        label: "Age Distribution Chart",
        instagramOnly: true,
      },
      {
        id: "audience.genderChart",
        label: "Gender Distribution Chart",
        instagramOnly: true,
      },
      {
        id: "audience.citiesChart",
        label: "Top Cities Chart",
        instagramOnly: true,
      },
    ],
  },
];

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
  return { start: formatDateLocal(start), end: formatDateLocal(end) };
};

function DashboardPageContent() {
  const { data: session, status } = useSession();
  const userId = (session?.user as { id?: string } | undefined)?.id;
  const router = useRouter();
  const searchParams = useSearchParams();

  const clientId = searchParams.get("clientId");
  const requestedPlatform = searchParams.get("platform");
  const requestedStart = searchParams.get("start");
  const requestedEnd = searchParams.get("end");
  const hasRequestedRange = Boolean(requestedStart && requestedEnd &&
    /^\d{4}-\d{2}-\d{2}$/.test(requestedStart) && /^\d{4}-\d{2}-\d{2}$/.test(requestedEnd));
  const initialPlatform: Platform =
    requestedPlatform === "instagram" ? "instagram" : "facebook";
  const initialStartDate =
    requestedStart && /^\d{4}-\d{2}-\d{2}$/.test(requestedStart)
      ? requestedStart
      : formatDateLocal(
          new Date(new Date().getFullYear(), new Date().getMonth(), 1),
        );
  const initialEndDate =
    requestedEnd && /^\d{4}-\d{2}-\d{2}$/.test(requestedEnd)
      ? requestedEnd
      : formatDateLocal(new Date());
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [connectionIssue, setConnectionIssue] = useState("");
  const [connectionIssueAction, setConnectionIssueAction] = useState("");
  const [dateError, setDateError] = useState("");
  const [dataVersion, setDataVersion] = useState(0);
  const [engagementRate, setEngagementRate] = useState<number | null>(null);
  const [chartData, setChartData] = useState<any[]>([]);
  const [coverageByMetric, setCoverageByMetric] = useState<
    Record<string, MetricCoverage>
  >({});
  const [availabilityByMetric, setAvailabilityByMetric] = useState<
    Record<string, MetricCoverage>
  >({});
  const [earliestAvailableDate, setEarliestAvailableDate] = useState<
    string | null
  >(null);
  const [latestAvailableDate, setLatestAvailableDate] = useState<string | null>(
    null,
  );
  const [availablePlatforms, setAvailablePlatforms] = useState<Platform[]>([]);

  const [startDate, setStartDate] = useState(initialStartDate);

  const [endDate, setEndDate] = useState(initialEndDate);

  const [appliedStartDate, setAppliedStartDate] = useState(startDate);
  const [appliedEndDate, setAppliedEndDate] = useState(endDate);
  const [datePreset, setDatePreset] = useState<
    "last7" | "last30" | "thisMonth" | "allTime" | "custom"
  >(hasRequestedRange ? "custom" : "allTime");
  const [platform, setPlatform] = useState<Platform>(initialPlatform);
  const tiktokConnection = useTikTokConnection(status === "authenticated" ? clientId : null)?.connection;
  const [tiktokClient, setTikTokClient] = useState<string | null>(requestedPlatform === "tiktok" ? clientId : null);
  const showTikTok = Boolean(clientId && tiktokClient === clientId && tiktokConnection?.connected);
  const { pageData, periodPostCount, loadedCount, setFeed, content, postModal } =
    useTopContent(clientId, platform, appliedStartDate, appliedEndDate);
  const [instagramPeriodTotals, setInstagramPeriodTotals] = useState<any>(null);
  const [showReportModal, setShowReportModal] = useState(false);
  const [selectedReportItems, setSelectedReportItems] = useState<Set<string>>(
    () =>
      new Set(
        REPORT_OPTION_GROUPS.flatMap((group) =>
          group.options.map((option) => option.id),
        ),
      ),
  );

  const [sidebarCollapsed, setSidebarCollapsed] = useSidebarCollapse();
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const reportRef = useRef<HTMLDivElement>(null);

  const presetButtonClass = (preset: typeof datePreset) =>
    `w-full rounded-full px-3 py-2 text-xs font-semibold transition sm:w-auto ${
      datePreset === preset
        ? "bg-action text-on-action border border-coral"
        : "border border-edge text-muted hover:text-ink hover:bg-tile"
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

  const readJsonSafe = async (res: Response) => {
    const text = await res.text();
    if (!text) {
      throw new Error(`Request failed with status ${res.status}`);
    }

    let data: any;
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error("The server returned an invalid response.");
    }

    if (!res.ok) {
      const error = new Error(
        data?.error || `Request failed with status ${res.status}`,
      ) as Error & { code?: string; action?: string };
      if (typeof data?.code === "string") error.code = data.code;
      if (typeof data?.action === "string") error.action = data.action;
      throw error;
    }

    return data;
  };

  const isReconnectRequiredError = (error: unknown) => {
    if (!error || typeof error !== "object") return false;
    const maybeApiError = error as { code?: unknown; action?: unknown };
    return (
      maybeApiError.code === "META_RECONNECT_REQUIRED" ||
      maybeApiError.action === "reconnect_meta"
    );
  };

  const openConnections = () => {
    if (!clientId) return;
    router.push(`/dashboard/connections?clientId=${encodeURIComponent(clientId)}`);
  };

  const readJsonOptional = async (res: Response) => {
    try {
      return await readJsonSafe(res);
    } catch (error) {
      return {
        error:
          error instanceof Error
            ? error.message
            : "Optional totals are unavailable.",
      };
    }
  };

  const formatDisplayDate = (dateString: string) => {
    return parseDateLocal(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  const formatChartDate = (dateString: string) => {
    return parseDateLocal(dateString).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });
  };

  useEffect(() => {
    if (status === "unauthenticated") router.push("/login");
  }, [status, router]);

  useEffect(() => {
    if (status === "authenticated" && !clientId) {
      setLoading(false);
    }
  }, [status, clientId]);

  useEffect(() => {
    if (
      availablePlatforms.length > 0 &&
      !availablePlatforms.includes(platform)
    ) {
      const nextPlatform = availablePlatforms.find(
        (value): value is Platform =>
          value === "facebook" || value === "instagram",
      );
      if (nextPlatform) setPlatform(nextPlatform);
    }
  }, [availablePlatforms, platform]);

  useEffect(() => {
    if (status !== "authenticated" || !clientId || showTikTok) return;

    setLoading(true);
    setEarliestAvailableDate(null);
    setLatestAvailableDate(null);
    setConnectionIssue("");
    setConnectionIssueAction("");
    let active = true;
    const pageParams = new URLSearchParams({
      clientId,
      platform,
      start: appliedStartDate,
      end: appliedEndDate,
    });
    const pageUrl = `/api/meta/page?${pageParams.toString()}`;

    const metricsParams = new URLSearchParams({
      includeRate: "1",
      clientId,
      platform,
    });

    if (appliedStartDate && appliedEndDate) {
      metricsParams.set("start", appliedStartDate);
      metricsParams.set("end", appliedEndDate);
    }

    const metricsUrl = `/api/meta/metrics?${metricsParams.toString()}`;

    const requests: Promise<any>[] = [
      fetchAnalytics(userId, pageUrl).then(readJsonSafe),
      fetchAnalytics(userId, metricsUrl).then(readJsonSafe),
    ];

    if (platform === "instagram" && appliedStartDate && appliedEndDate) {
      requests.push(
        fetchAnalytics(userId,
          `/api/meta/instagram-period-totals?clientId=${clientId}&start=${appliedStartDate}&end=${appliedEndDate}`,
        ).then(readJsonOptional),
      );
    }

    Promise.all(requests)
      .then((results) => {
        if (!active) return;
        const [pageRes, metricsRes, igTotalsRes] = results;

        const storedRange = datePreset === "allTime" ? { availableFrom: metricsRes?.availableFrom, availableTo: metricsRes?.availableTo } : null;
        const storedStart = storedRange?.availableFrom;
        const storedEnd = storedRange?.availableTo;
        if (storedStart && storedEnd && (storedStart !== appliedStartDate || storedEnd !== appliedEndDate)) {
          setStartDate(storedStart);
          setEndDate(storedEnd);
          setAppliedStartDate(storedStart);
          setAppliedEndDate(storedEnd);
          return;
        }

        setFeed(pageRes);
        setAvailablePlatforms((prev) => {
          const supported = (pageRes?.availablePlatforms || []).filter(
            (value: string): value is Platform =>
              value === "facebook" || value === "instagram",
          );
          return supported.length ? supported : prev;
        });
        const rate = (platform === "instagram" ? igTotalsRes : metricsRes)?.engagementRate;
        setEngagementRate(typeof rate === "number" ? rate : null);
        setChartData(
          [...(metricsRes?.metrics || [])].sort(
            (a, b) =>
              parseDateLocal(String(a.date)).getTime() -
              parseDateLocal(String(b.date)).getTime(),
          ),
        );
        setCoverageByMetric(metricsRes?.coverageByMetric || {});
        setAvailabilityByMetric(metricsRes?.availabilityByMetric || {});

        const relevantMetrics =
          platform === "instagram"
            ? ["accounts_engaged", "reach", "follower_count"]
            : [
                "page_post_engagements",
                "page_views_total",
                "page_daily_follows",
              ];
        const relevantAvailability = relevantMetrics
          .map((metricName) => metricsRes?.availabilityByMetric?.[metricName])
          .filter(
            (coverage: any) => coverage?.availableFrom && coverage?.availableTo,
          );
        const availableFromDates = relevantAvailability.map(
          (coverage: any) => coverage.availableFrom as string,
        );
        const availableToDates = relevantAvailability.map(
          (coverage: any) => coverage.availableTo as string,
        );

        setEarliestAvailableDate(
          availableFromDates.length
            ? availableFromDates.sort()[0]
            : metricsRes?.availableFrom || null,
        );
        setLatestAvailableDate(
          availableToDates.length
            ? availableToDates.sort().at(-1) || null
            : metricsRes?.availableTo || null,
        );
        setInstagramPeriodTotals(
          igTotalsRes && !igTotalsRes.error ? igTotalsRes : null,
        );
        const warnings = [
          pageRes?.error,
          pageRes?.periodPostCountError,
          igTotalsRes?.error,
        ]
          .filter(Boolean)
          .join(" ");
        if (warnings) console.warn("Analytics data warning:", warnings);
        setLoading(false);
      })
      .catch((error) => {
        if (!active) return;
        setFeed(null);
        setChartData([]);
        setEngagementRate(null);
        setCoverageByMetric({});
        setAvailabilityByMetric({});
        setEarliestAvailableDate(null);
        setLatestAvailableDate(null);
        setInstagramPeriodTotals(null);
        setConnectionIssue(
          error instanceof Error
            ? error.message
            : "Failed to load dashboard data.",
        );
        setConnectionIssueAction(
          isReconnectRequiredError(error) ? "reconnect_meta" : "",
        );
        console.error("Failed to load dashboard data:", error);
        setLoading(false);
      });
    return () => { active = false; };
  }, [
    status,
    clientId,
    platform,
    appliedStartDate,
    appliedEndDate,
    datePreset,
    dataVersion,
    userId,
    setFeed,
    showTikTok,
  ]);

  const isInstagram = platform === "instagram";

  const engagementKey = isInstagram
    ? "accounts_engaged"
    : "page_post_engagements";
  const viewsKey = isInstagram ? "reach" : "page_views_total";
  const followersKey = isInstagram ? "follower_count" : "page_daily_follows";
  const instagramDailyMetrics = Array.isArray(
    instagramPeriodTotals?.dailyMetrics,
  )
    ? instagramPeriodTotals.dailyMetrics
    : [];
  const effectiveChartData =
    isInstagram && instagramDailyMetrics.length > 0
      ? instagramDailyMetrics
      : chartData;

  const viewsCoverage = coverageByMetric[viewsKey] || null;
  const viewsAvailability = availabilityByMetric[viewsKey] || null;
  const platformLabel = isInstagram ? "Instagram" : "Facebook";
  const allTimeAvailableStart =
    datePreset === "allTime" ? earliestAvailableDate : null;
  const allTimeAvailableEnd =
    datePreset === "allTime" ? latestAvailableDate : null;
  const displayedStartDate = allTimeAvailableStart || appliedStartDate;
  const displayedEndDate = allTimeAvailableEnd || appliedEndDate;
  const readoutQuery = clientId && status === "authenticated" && !showTikTok ? studioParams(clientId, displayedStartDate, displayedEndDate) : null;
  const chartStart = dayValue(displayedStartDate);
  const chartEnd = dayValue(displayedEndDate);
  const comparisonLength = chartEnd - chartStart + dayLength;
  const compare = readoutQuery && Number.isFinite(comparisonLength) && comparisonLength > 0 && comparisonLength <= 366 * dayLength;
  const previousStart = compare ? new Date(chartStart - comparisonLength).toISOString().slice(0, 10) : "";
  const previousEnd = compare ? new Date(chartStart - dayLength).toISOString().slice(0, 10) : "";
  const { value: previousMetrics } = useStudioResource<{ metrics: DailyPoint[] }>(compare && clientId ? `/api/meta/metrics?${studioParams(clientId, previousStart, previousEnd)}&platform=${platform}` : null, dataVersion);
  const { value: traffic } = useStudioResource<StudioTraffic>(readoutQuery ? `/api/ga4/traffic-acquisition?${readoutQuery}` : null, dataVersion);


  const selectedRangeDays =
    Math.floor(
      (parseDateLocal(appliedEndDate).getTime() -
        parseDateLocal(appliedStartDate).getTime()) /
        (1000 * 60 * 60 * 24),
    ) + 1;

  const coverageIsComplete = (coverage: MetricCoverage | null) =>
    Boolean(
      coverage &&
        coverage.availableFrom <= appliedStartDate &&
        coverage.availableTo >= appliedEndDate &&
        coverage.points >= selectedRangeDays,
    );

  const metricCoverageLabel = (
    selectedCoverage: MetricCoverage | null,
    availability: MetricCoverage | null,
  ) => {
    if (!availability) return "No stored data yet";

    if (!selectedCoverage) {
      return `No data in this range. Stored data covers ${formatDisplayDate(
        availability.availableFrom,
      )} to ${formatDisplayDate(availability.availableTo)}`;
    }

    return coverageIsComplete(selectedCoverage)
      ? "Complete for selected date range"
      : `Available ${formatDisplayDate(
          selectedCoverage.availableFrom,
        )} to ${formatDisplayDate(selectedCoverage.availableTo)}`;
  };

  // Total Followers is a current snapshot and is intentionally independent
  // from the selected date range on every analytics view.
  const totalFollowers = Math.max(
    0,
    Number(pageData?.followers_count ?? pageData?.fan_count ?? 0),
  );

  const engagementChartData = effectiveChartData.filter(
    (row: Record<string, unknown>) =>
      row[engagementKey] !== undefined || row[viewsKey] !== undefined,
  );
  const followerChartData = effectiveChartData
    .filter(
      (row: Record<string, unknown>) =>
        row[followersKey] !== undefined && row[followersKey] !== null,
    )
    .map((row: Record<string, unknown>) => ({
      ...row,
      [followersKey]: Math.max(0, Number(row[followersKey]) || 0),
    }));

  // New Followers is always the sum of the exact nonnegative values plotted
  // in Daily New Followers. It never uses a cumulative follower total.
  const followerPeriodTotal = followerChartData.reduce(
    (sum: number, row: any) => sum + Number(row[followersKey] || 0),
    0,
  );

  const insights = useMemo(() => {
    if (!effectiveChartData.length) return null;

    const engagementRows = engagementChartData.filter(
      (row: Record<string, unknown>) =>
        row[engagementKey] !== undefined && row[engagementKey] !== null,
    );
    const splitIndex = Math.max(1, Math.floor(engagementRows.length / 2));
    const firstHalf = engagementRows.slice(0, splitIndex);
    const secondHalf = engagementRows.slice(splitIndex);
    const average = (rows: any[]) =>
      rows.length
        ? rows.reduce((sum, row) => sum + Number(row[engagementKey] || 0), 0) /
          rows.length
        : 0;
    const engagementStart = average(firstHalf);
    const engagementEnd = average(secondHalf);

    let engagementTrend = "Insufficient data";
    if (engagementRows.length >= 4 && firstHalf.length && secondHalf.length) {
      const changePercent =
        engagementStart > 0
          ? ((engagementEnd - engagementStart) / engagementStart) * 100
          : engagementEnd > 0
            ? 100
            : 0;
      engagementTrend = "stable";
      if (changePercent > 5) engagementTrend = "increasing";
      if (changePercent < -5) engagementTrend = "decreasing";
    }

    return {
      growth: Math.max(0, followerPeriodTotal),
      growthSubtext: "Within the selected period",
      engagementTrend,
    };
  }, [
    effectiveChartData,
    engagementChartData,
    engagementKey,
    followerPeriodTotal,
  ]);

  if (status === "authenticated" && !clientId) {
    return (
      <div className="flex min-h-screen bg-canvas">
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
          <div className="studio-page">
            <div className="min-[1201px]:hidden">
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                aria-label="Open navigation"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-edge bg-tile text-ink shadow-sm transition hover:bg-sunken"
              >
                <Menu className="h-5 w-5" />
              </button>
            </div>

            <section className="studio-tile max-w-2xl p-6 sm:p-8">
              <h1 className="studio-heading">Client Overview</h1>
              <p className="mt-3 text-sm text-muted">Select a workspace from the top bar to view its analytics.</p>
              <Link href="/dashboard/clients" className="studio-primary mt-5">View all clients<ArrowUpRight size={16} /></Link>
            </section>
          </div>
        </main>
      </div>
    );
  }
  const handleSync = async () => {
    setSyncing(true);
    setConnectionIssue("");
    setConnectionIssueAction("");

    try {
      const res = await fetch("/api/meta/sync", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ clientId, platform }),
      });

      const data = await readJsonSafe(res);
      if (data.error) {
        setConnectionIssue(data.error);
        setConnectionIssueAction(
          data.action === "reconnect_meta" ||
            data.code === "META_RECONNECT_REQUIRED"
            ? "reconnect_meta"
            : "",
        );
        console.error("Meta sync failed:", data.error || data);
        return;
      }
      invalidateAnalytics(clientId);
      setDataVersion((version) => version + 1);
    } catch (error) {
      setConnectionIssue(
        error instanceof Error ? error.message : "Meta sync failed.",
      );
      setConnectionIssueAction(
        isReconnectRequiredError(error) ? "reconnect_meta" : "",
      );
      console.error("Meta sync failed:", error);
    } finally {
      setSyncing(false);
    }
  };

  const handleBackfill = async () => {
    setSyncing(true);

    try {
      let requests: Promise<Response>[] = [];

      if (platform === "facebook") {
        requests = [
          fetch("/api/meta/backfill", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              clientId,
              platform: "facebook",
              start: appliedStartDate,
              end: appliedEndDate,
            }),
          }),
        ];
      }

      if (platform === "instagram") {
        const end = new Date();
        end.setDate(end.getDate() - 1);

        const start = new Date(end);
        start.setDate(start.getDate() - 89);

        requests = [
          fetch("/api/meta/backfill", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              clientId,
              platform: "instagram",
              start: formatDateLocal(start),
              end: formatDateLocal(end),
            }),
          }),
        ];
      }

      const responses = await Promise.all(requests);
      const results = await Promise.all(responses.map(readJsonSafe));
      results.forEach((result, index) => {
        if (!responses[index]?.ok || result.error) {
          console.error("Meta backfill failed:", result.error || result);
        }
      });
      invalidateAnalytics(clientId);
      setDataVersion((version) => version + 1);
    } catch (error) {
      console.error("Meta backfill failed:", error);
    } finally {
      setSyncing(false);
    }
  };

  const handleAllTime = async () => {
    if (syncing && !showTikTok) return;
    setDateError("");
    setDatePreset("allTime");
    if (showTikTok) return;

    if (platform === "facebook") {
      if (earliestAvailableDate && latestAvailableDate) {
        const startValue = earliestAvailableDate;
        const endValue = latestAvailableDate;

        setStartDate(startValue);
        setEndDate(endValue);
        setAppliedStartDate(startValue);
        setAppliedEndDate(endValue);
        return;
      }

      const completedEnd = new Date();
      completedEnd.setDate(completedEnd.getDate() - 1);

      const startValue = FACEBOOK_ALL_TIME_START;
      const endValue = formatDateLocal(completedEnd);

      setStartDate(startValue);
      setEndDate(endValue);
      setAppliedStartDate(startValue);
      setAppliedEndDate(endValue);

      const fullHistoryIsStored = Boolean(
        earliestAvailableDate &&
          latestAvailableDate &&
          earliestAvailableDate <= startValue &&
          latestAvailableDate >= endValue,
      );
      if (fullHistoryIsStored) return;

      setSyncing(true);
      try {
        const response = await fetch("/api/meta/backfill", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            clientId,
            platform: "facebook",
            start: startValue,
            end: endValue,
          }),
        });
        await readJsonSafe(response);
        invalidateAnalytics(clientId);
        setDataVersion((version) => version + 1);
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : "Facebook history backfill failed.";
        console.error("Facebook history backfill failed:", error);
        setDateError(message);
      } finally {
        setSyncing(false);
      }
      return;
    }

    const completedEnd = new Date();
    if (earliestAvailableDate && latestAvailableDate) {
      const startValue = earliestAvailableDate;
      const endValue = latestAvailableDate;

      setStartDate(startValue);
      setEndDate(endValue);
      setAppliedStartDate(startValue);
      setAppliedEndDate(endValue);
      return;
    }

    completedEnd.setDate(completedEnd.getDate() - 1);
    const maximumStart = new Date(completedEnd);
    maximumStart.setDate(maximumStart.getDate() - 89);

    const startValue = formatDateLocal(maximumStart);
    const endValue = formatDateLocal(completedEnd);

    setStartDate(startValue);
    setEndDate(endValue);
    setAppliedStartDate(startValue);
    setAppliedEndDate(endValue);

    const maximumHistoryIsStored = Boolean(
      earliestAvailableDate &&
        latestAvailableDate &&
        earliestAvailableDate <= startValue &&
        latestAvailableDate >= endValue,
    );
    if (maximumHistoryIsStored) return;

    setSyncing(true);
    try {
      const response = await fetch("/api/meta/backfill", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId,
          platform: "instagram",
          start: startValue,
          end: endValue,
        }),
      });
      await readJsonSafe(response);
      invalidateAnalytics(clientId);
      setDataVersion((version) => version + 1);
    } catch (error) {
      console.error("Instagram history backfill failed:", error);
    } finally {
      setSyncing(false);
    }
  };

  const availableReportOptionIds = REPORT_OPTION_GROUPS.flatMap((group) =>
    group.options
      .filter((option) => !option.instagramOnly || platform === "instagram")
      .map((option) => option.id),
  );
  const selectedAvailableReportItems = availableReportOptionIds.filter(
    (itemId) => selectedReportItems.has(itemId),
  );

  const viewsPeriodTotal = viewsCoverage
    ? chartData.reduce(
        (sum: number, d: any) => sum + Number(d[viewsKey] || 0),
        0,
      )
    : null;
  const instagramReachTotal = Math.max(
    0,
    typeof instagramPeriodTotals?.reach === "number"
      ? instagramPeriodTotals.reach
      : effectiveChartData.reduce(
          (sum: number, row: any) => sum + Number(row.reach || 0),
          0,
        ),
  );

  const totalPostsForPeriod =
    platform === "facebook" && periodPostCount !== null
      ? periodPostCount
      : loadedCount;


  const handleExportPDF = async () => {
    if (!reportRef.current) return;

    const target = reportRef.current;

    const originalStyles = target.getAttribute("style");

    target.setAttribute(
      "style",
      `
      background-color: #ffffff !important;
      color: #111827 !important;
      font-family: Arial, sans-serif !important;
    `,
    );

    const canvas = await html2canvas(target, {
      scale: 2,
      useCORS: true,
      backgroundColor: "#ffffff",
      ignoreElements: (element: Element) =>
        element.classList?.contains("no-export"),
      onclone: (clonedDocument: Document) => {
        const style = clonedDocument.createElement("style");

        style.innerHTML = `
        * {
          color: #111827 !important;
          border-color: #e5e7eb !important;
          box-shadow: none !important;
          text-shadow: none !important;
        }

        body, div, section, article, main {
          background-color: #ffffff !important;
        }

        p, span, text, h1, h2, h3, h4, h5, h6 {
          color: #111827 !important;
          fill: #111827 !important;
        }

        .recharts-cartesian-grid line {
          stroke: #e5e7eb !important;
        }

        .recharts-line path {
          stroke: inherit !important;
        }

        svg text {
          fill: #111827 !important;
        }
      `;

        clonedDocument.head.appendChild(style);
      },
    });

    if (originalStyles) {
      target.setAttribute("style", originalStyles);
    } else {
      target.removeAttribute("style");
    }

    const imgData = canvas.toDataURL("image/png");

    const pdf = new jsPDF("p", "mm", "a4");
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();

    const imgWidth = pageWidth;
    const imgHeight = (canvas.height * imgWidth) / canvas.width;

    let heightLeft = imgHeight;
    let position = 0;

    pdf.addImage(imgData, "PNG", 0, position, imgWidth, imgHeight);
    heightLeft -= pageHeight;

    while (heightLeft > 0) {
      position = heightLeft - imgHeight;
      pdf.addPage();
      pdf.addImage(imgData, "PNG", 0, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;
    }

    pdf.save(`BYND-${pageData?.name || "Report"}-${platform}.pdf`);
  };
  const periodLabel = `${formatChartDate(displayedStartDate)} \u2013 ${formatChartDate(displayedEndDate)}`;
  const presetLabel = datePreset === "last7" ? "Last 7 days" : datePreset === "last30" ? "Last 30 days" : datePreset === "thisMonth" ? "This month" : datePreset === "allTime" ? (showTikTok ? "Latest 60 days" : "All time") : periodLabel;
  const analyticsQuery = new URLSearchParams({ clientId: clientId ?? "", platform });
  if (datePreset !== "allTime") {
    analyticsQuery.set("start", displayedStartDate);
    analyticsQuery.set("end", displayedEndDate);
  }
  const visibilityTotal = isInstagram ? (instagramPeriodTotals || viewsCoverage ? instagramReachTotal : null) : viewsPeriodTotal;
  const previousByDate = new Map((previousMetrics?.metrics ?? []).map((row) => [String(row.date), metricPoint(row, viewsKey)]));
  const heroData: { date: string; value: number | null; previous: number | null }[] = engagementChartData.map((row: DailyPoint) => {
    const date = String(row.date);
    const prior = dayValue(date) - comparisonLength;
    const previous = compare && Number.isFinite(prior) ? previousByDate.get(new Date(prior).toISOString().slice(0, 10)) ?? null : null;
    return { date, value: metricPoint(row, viewsKey), previous };
  });
  const previousTotal = heroData.reduce((sum: number, row: { previous: number | null }) => sum + (row.previous ?? 0), 0);
  const completeComparison = compare && heroData.length === comparisonLength / dayLength && heroData.every((row: { value: number | null; previous: number | null }) => row.value !== null && row.previous !== null);
  const visibilityChange = !isInstagram && completeComparison && visibilityTotal !== null && previousTotal > 0 ? (visibilityTotal - previousTotal) / previousTotal * 100 : null;
  const engagementSeries = engagementChartData.map((row: DailyPoint) => metricPoint(row, engagementKey));
  const engagementTotal = isInstagram ? metricPoint(instagramPeriodTotals ?? undefined, "accountsEngaged") : engagementSeries.some((value: number | null) => value !== null) ? engagementSeries.reduce((sum: number, value: number | null) => sum + (value ?? 0), 0) : null;
  const rateInfo = ratePresentation(platform, engagementRate, effectiveChartData);
  const followerSeries = followerChartData.map((row: DailyPoint) => metricPoint(row, followersKey));
  const monthlyBrief = (
              <section className="studio-tile studio-overview-brief" aria-labelledby="monthly-brief">
                <header className="studio-overview-card-header">
                  <h2 id="monthly-brief">
                    <Sparkles size={16} />
                    {platformLabel} {"\u00b7"} Monthly brief
                  </h2>
                </header>
                {insights ? (
                  <>
                    <p>
                      <strong>{totalPostsForPeriod.toLocaleString()} {totalPostsForPeriod === 1 ? "post" : "posts"}</strong>{" "}
                      {!isInstagram && periodPostCount !== null ? "published" : "loaded"} this period
                    </p>
                    <ul>
                      <li>
                        <ArrowUpRight size={14} />
                        {insights.growth.toLocaleString()} new followers
                      </li>
                      <li>
                        <Activity size={14} />
                        Engagement trend · {insights.engagementTrend}
                      </li>
                    </ul>
                  </>
                ) : (
                  <p>No activity to summarize for this period.</p>
                )}
                <button
                  type="button"
                  onClick={() => setShowReportModal(true)}
                  className="studio-primary studio-accent-action"
                >
                  Open report options
                </button>
              </section>
  );

  const toolbarActions = (
    <>
      <details className="studio-range-control">
        <summary className="studio-secondary">
          <CalendarDays size={16} />
          {presetLabel}
        </summary>
        <div className="studio-tile studio-range-panel">
          <p className="shrink-0 text-xs font-semibold text-ink">Date Range:</p>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setDatePreset("custom");
              }}
              className="min-w-0 w-full rounded-lg border border-edge bg-canvas px-3 py-2 text-xs text-ink focus:outline-none focus:ring-2 focus:ring-coral sm:w-auto"
            />

            <span className="hidden text-xs text-muted sm:inline">to</span>

            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setDatePreset("custom");
              }}
              className="min-w-0 w-full rounded-lg border border-edge bg-canvas px-3 py-2 text-xs text-ink focus:outline-none focus:ring-2 focus:ring-coral sm:w-auto"
            />
          </div>
          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:flex-wrap min-[640px]:ml-0 min-[640px]:w-full min-[640px]:justify-start lg:w-auto">
            <button
              onClick={() => {
                const { start: startValue, end: endValue } = getPresetRange(7);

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
                const { start: startValue, end: endValue } = getPresetRange(30);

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
              className={presetButtonClass("thisMonth")}
            >
              This month
            </button>

            <button
              disabled={syncing && !showTikTok}
              onClick={handleAllTime}
              className={`${presetButtonClass("allTime")} disabled:cursor-not-allowed disabled:opacity-50`}
            >
              {showTikTok ? "Latest 60 days" : "All time"}
            </button>

            <button
              onClick={() => {
                if (!startDate || !endDate) {
                  setDateError("Choose both a start and end date.");
                  return;
                }
                if (parseDateLocal(startDate) > parseDateLocal(endDate)) {
                  setDateError("Start date cannot be later than end date.");
                  return;
                }
                setDateError("");
                setAppliedStartDate(startDate);
                setAppliedEndDate(endDate);
                setDatePreset("custom");
              }}
              className="col-span-2 w-full rounded-full bg-action px-4 py-2 text-xs font-semibold text-on-action transition hover:bg-action-hover sm:col-span-1 sm:w-auto"
            >
              Apply
            </button>
          </div>
          {!showTikTok && <div className="mt-3 flex flex-wrap gap-2 border-t border-edge pt-3">
            <button
              type="button"
              className="studio-secondary"
              onClick={handleSync}
              disabled={syncing || connectionIssueAction === "reconnect_meta"}
            >
              <RefreshCw size={15} />
              {syncing ? "Syncing..." : "Sync now"}
            </button>
            <button
              type="button"
              className="studio-secondary"
              onClick={handleBackfill}
              disabled={syncing || connectionIssueAction === "reconnect_meta"}
            >
              Backfill history
            </button>
          </div>}
        </div>
      </details>

      {!showTikTok && <button type="button" onClick={() => setShowReportModal(true)} className="studio-primary">
        <Download size={15} />
        Export social report
      </button>}
    </>
  );
  return (
    <div className="flex min-h-screen bg-canvas">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed((prev) => !prev)}
        mobileOpen={mobileSidebarOpen}
        onMobileClose={() => setMobileSidebarOpen(false)}
        headerActions={toolbarActions}
      />
      <main className="min-w-0 flex-1">
        <div className="studio-page studio-overview-page">
          <h1 className="sr-only">Client overview</h1>
          <div className="studio-compact-toolbar">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={18} />
            </button>
            <div className="flex flex-wrap gap-2">{toolbarActions}</div>
          </div>

          {!showTikTok && connectionIssue && (
            <div className="mb-6 flex flex-col gap-3 rounded-xl border border-edge bg-warning-wash px-4 py-3 text-sm text-warning sm:flex-row sm:items-center sm:justify-between">
              <p>{connectionIssue}</p>
              {connectionIssueAction === "reconnect_meta" && (
                <button
                  type="button"
                  onClick={openConnections}
                  className="shrink-0 rounded-full bg-action px-4 py-2 text-xs font-semibold text-on-action transition hover:bg-action"
                >
                  Reconnect in Connections
                </button>
              )}
            </div>
          )}

          {dateError && (
            <p role="alert" className="mb-4 text-xs leading-relaxed text-accent-ink">
              {dateError}
            </p>
          )}

          {!showTikTok && allTimeAvailableStart && allTimeAvailableEnd && (
            <p className="mb-4 text-xs leading-relaxed text-muted">
              Oldest available {platformLabel} data starts on{" "}
              {formatDisplayDate(allTimeAvailableStart)}. All time uses stored data through{" "}
              {formatDisplayDate(allTimeAvailableEnd)}.
            </p>
          )}

          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-ink">Social performance</h2>
              <p className="mt-1 text-xs text-muted">{showTikTok ? "Showing TikTok organic metrics, content, and audience." : isInstagram ? "Showing Instagram metrics, content, and audience." : "Showing Facebook metrics and content."}</p>
            </div>
                            <div className="studio-segments" aria-label="Social platform">
                  {(availablePlatforms.length === 0 || availablePlatforms.includes("facebook")) && (
                    <button
                      type="button"
                      aria-pressed={!showTikTok && !isInstagram}
                      onClick={() => {
                        if (showTikTok || platform !== "facebook") setLoading(true);
                        setTikTokClient(null);
                        setPlatform("facebook");
                      }}
                    >
                      Facebook
                    </button>
                  )}
                  {(availablePlatforms.length === 0 ||
                    availablePlatforms.includes("instagram")) && (
                    <button
                      type="button"
                      aria-pressed={!showTikTok && isInstagram}
                      onClick={() => {
                        if (showTikTok || platform !== "instagram") setLoading(true);
                        setTikTokClient(null);
                        setPlatform("instagram");
                      }}
                    >
                      Instagram
                    </button>
                  )}
                  {tiktokConnection?.connected && (
                    <button type="button" aria-pressed={showTikTok} onClick={() => setTikTokClient(clientId)}>TikTok</button>
                  )}
                </div>
          </div>
          {showTikTok && clientId ? (
            <TikTokClientOverview key={clientId} clientId={clientId} userId={userId}
              accountVersion={tiktokConnection?.account?.updatedAt ?? null}
              start={datePreset === "allTime" ? undefined : appliedStartDate}
              end={datePreset === "allTime" ? undefined : appliedEndDate} />
          ) : status === "loading" || loading ? <DashboardSkeleton contentOnly showAudience={isInstagram} /> : (
          <div ref={reportRef} className="studio-overview-grid studio-social-overview-grid">
            <section
              className="studio-tile studio-overview-hero"
              aria-labelledby="visibility-title"
            >
              <header className="studio-overview-card-header">
                <h2 id="visibility-title">
                  <Eye size={16} />
                  {isInstagram ? "Total reach \u00b7 organic" : "Page views \u00b7 Facebook"}
                </h2>

              </header>
              <div className="studio-overview-hero-numbers">
                <strong>
                  {visibilityTotal === null ? "\u2014" : studioCompact.format(visibilityTotal)}
                </strong>
                {visibilityChange !== null ? (
                  <>
                    <OverviewChange value={visibilityChange} />
                    <span>vs previous period</span>
                  </>
                ) : (
                  <span>
                    {isInstagram
                      ? "Selected period"
                      : metricCoverageLabel(viewsCoverage, viewsAvailability)}
                  </span>
                )}
              </div>
              {heroData.some((row) => row.value !== null) ? (
                <div className="studio-hero-chart">
                  <ResponsiveContainer
                    width="100%"
                    height="100%"
                    initialDimension={{ width: 700, height: 250 }}
                  >
                    <AreaChart data={heroData} margin={{ top: 7, right: 0, bottom: 0, left: 0 }}>
                      <defs>
                        <linearGradient id="overview-reach-fill" x1="0" y1="0" x2="0" y2="1">
                          <stop stopColor="var(--studio-accent)" stopOpacity={0.31} />
                          <stop
                            offset="1"
                            stopColor="var(--studio-accent-end)"
                            stopOpacity={0.025}
                          />
                        </linearGradient>
                      </defs>
                      <CartesianGrid vertical={false} />
                      <XAxis dataKey="date" hide />
                      <YAxis hide domain={[0, "auto"]} />
                      <Tooltip labelFormatter={(label) => formatDisplayDate(String(label))} />
                      {heroData.some((row) => row.previous !== null) && (
                        <Area
                          type="monotone"
                          dataKey="previous"
                          name="Previous period"
                          stroke="var(--studio-muted)"
                          strokeOpacity={0.58}
                          strokeDasharray="3 5"
                          fill="none"
                          isAnimationActive={false}
                        />
                      )}
                      <Area
                        type="monotone"
                        dataKey="value"
                        name={isInstagram ? "Reach" : "Page views"}
                        stroke="var(--studio-accent)"
                        fill="url(#overview-reach-fill)"
                        strokeWidth={2.5}
                        isAnimationActive={false}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="studio-overview-empty mt-auto">
                  No visibility data in this date range.
                </p>
              )}
            </section>

            <div className="studio-overview-kpis" aria-label="Key metrics">
              <OverviewMetric
                icon={Heart}
                label={isInstagram ? "Accounts engaged" : "Post engagements"}
                value={engagementTotal === null ? "—" : studioNumber.format(engagementTotal)}
                values={engagementSeries}
              />
              <OverviewMetric
                icon={Zap}
                label={rateInfo.label}
                value={rateInfo.value}
                hint={rateInfo.hint}
                values={rateInfo.series}
                color="var(--studio-accent-ink)"
              />
              <OverviewMetric
                icon={Users}
                label="Followers"
                value={pageData ? studioNumber.format(totalFollowers) : "—"}
                values={followerSeries}
                note={
                  followerChartData.length
                    ? `+${studioNumber.format(followerPeriodTotal)} new`
                    : undefined
                }
              />
                <OverviewMetric
                  icon={Globe}
                  label="Website sessions - GA4"
                  href={clientId ? `/dashboard/traffic-acquisition?${studioParams(clientId, displayedStartDate, displayedEndDate)}` : undefined}
                  value={traffic?.summary ? studioNumber.format(traffic.summary.sessions) : "\u2014"}
                  values={traffic?.dailyTrend?.map((row) => row.sessions) ?? []}
                  color="var(--studio-spark-info)"
                />
            </div>

            <div className={`studio-acquisition-row ${isInstagram ? "" : "studio-facebook-row"}`}>
            {clientId && (
              <OverviewAcquisition
                clientId={clientId}
                start={displayedStartDate}
                end={displayedEndDate}
                reachLabel={isInstagram ? "Instagram organic reach" : "Facebook page views"}
                reach={loading ? null : visibilityTotal}
                traffic={traffic}
              />
            )}
              {isInstagram && monthlyBrief}
            </div>

            <div className="studio-social-details">
              {content}
              {!isInstagram && monthlyBrief}

              {isInstagram && clientId && (
                <OverviewAudience
                  clientId={clientId}
                  platform={platform}
                  followers={pageData ? totalFollowers : null}
                  audienceHref={`/dashboard/audience?${analyticsQuery}`}
                />
              )}


            </div>
          </div>
          )}

          {!showTikTok && postModal}
        </div>
      </main>

      {!showTikTok && showReportModal && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-veil p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-options-title"
          onMouseDown={(event) => {
            if (event.currentTarget === event.target) setShowReportModal(false);
          }}
        >
          <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-edge bg-tile shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-edge px-4 py-4 sm:px-6 sm:py-5">
              <div>
                <h2
                  id="report-options-title"
                  className="text-base font-black text-ink"
                >
                  Customize PDF Report
                </h2>
                <p className="mt-1 text-xs text-muted">
                  Choose the KPI cards and charts you want to include.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowReportModal(false)}
                className="rounded-lg px-2 py-1 text-lg text-muted hover:bg-canvas hover:text-ink"
                aria-label="Close report options"
              >
                ×
              </button>
            </div>

            <div className="overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
              <div className="mb-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setSelectedReportItems(
                      new Set(
                        REPORT_OPTION_GROUPS.flatMap((group) =>
                          group.options
                            .filter(
                              (option) =>
                                !option.instagramOnly ||
                                platform === "instagram",
                            )
                            .map((option) => option.id),
                        ),
                      ),
                    )
                  }
                  className="rounded-full border border-edge px-3 py-1.5 text-xs font-semibold text-ink hover:bg-canvas"
                >
                  Select all
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedReportItems(new Set())}
                  className="rounded-full border border-edge px-3 py-1.5 text-xs font-semibold text-muted hover:bg-canvas"
                >
                  Clear all
                </button>
              </div>

              <div className="space-y-4">
                {REPORT_OPTION_GROUPS.map((group) => {
                  const visibleOptions = group.options.filter(
                    (option) =>
                      !option.instagramOnly || platform === "instagram",
                  );
                  const groupSelected = visibleOptions.every((option) =>
                    selectedReportItems.has(option.id),
                  );

                  return (
                    <section
                      key={group.id}
                      className="rounded-xl border border-edge p-4"
                    >
                      <label className="mb-3 flex cursor-pointer items-center gap-2 text-sm font-black text-ink">
                        <input
                          type="checkbox"
                          checked={groupSelected}
                          onChange={(event) => {
                            setSelectedReportItems((current) => {
                              const next = new Set(current);
                              visibleOptions.forEach((option) => {
                                if (event.target.checked) next.add(option.id);
                                else next.delete(option.id);
                              });
                              return next;
                            });
                          }}
                          className="h-4 w-4 accent-coral"
                        />
                        {group.label}
                      </label>

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {visibleOptions.map((option) => (
                          <label
                            key={option.id}
                            className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-2 text-xs text-ink hover:bg-canvas"
                          >
                            <input
                              type="checkbox"
                              checked={selectedReportItems.has(option.id)}
                              onChange={(event) => {
                                setSelectedReportItems((current) => {
                                  const next = new Set(current);
                                  if (event.target.checked) next.add(option.id);
                                  else next.delete(option.id);
                                  return next;
                                });
                              }}
                              className="h-4 w-4 accent-coral"
                            />
                            {option.id === "performance.engagementRate" ? rateInfo.label : option.label}
                          </label>
                        ))}
                      </div>
                    </section>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col items-stretch justify-between gap-3 border-t border-edge px-4 py-4 sm:flex-row sm:items-center sm:px-6">
              <p className="text-xs text-muted">
                {selectedAvailableReportItems.length} item
                {selectedAvailableReportItems.length === 1 ? "" : "s"} selected
              </p>
              <div className="grid grid-cols-2 gap-2 sm:flex">
                <button
                  type="button"
                  onClick={() => setShowReportModal(false)}
                  className="w-full rounded-full border border-edge px-4 py-2 text-xs font-semibold text-muted hover:bg-canvas sm:w-auto"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={selectedAvailableReportItems.length === 0}
                  onClick={() => {
                    const params = new URLSearchParams({
                      clientId: clientId || "",
                      platform,
                      start: appliedStartDate,
                      end: appliedEndDate,
                      include: selectedAvailableReportItems.join(","),
                    });

                    window.open(
                      `/dashboard/report?${params.toString()}`,
                      "_blank",
                    );
                    setShowReportModal(false);
                  }}
                  className="w-full rounded-full bg-action px-4 py-2 text-xs font-semibold text-on-action hover:bg-action-hover disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                >
                  Create Report
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <DashboardPageContent />
    </Suspense>
  );
}
