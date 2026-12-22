"use client";
import { ratePresentation } from "@/lib/meta/engagement-rate";
import { useTopContent } from "@/components/studio-top-content";
import { postEngagement } from "@/components/FacebookPostCard";
import PerformanceSkeleton from "@/components/skeletons/PerformanceSkeleton";
import Sidebar, { useSidebarCollapse } from "@/components/sidebar";
import AnalyticsViewTabs from "@/components/analytics-view-tabs";
import TikTokOrganicAnalytics, { useTikTokConnection } from "@/components/tiktok-organic-analytics";
import { useSession } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import {
  Activity,
  CalendarDays,
  Eye,
  Heart,
  Layers,
  Sparkles,
  UserPlus,
  Zap,
} from "lucide-react";

import type { LucideIcon } from "lucide-react";
import { StudioDailyChart } from "@/components/studio-daily-chart";

function PerformanceMetric({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <section className="studio-tile studio-overview-metric studio-performance-metric">
      <h2>
        <Icon size={16} />
        {label}
      </h2>
      <strong>{value}</strong>
      {hint && <p className="text-xs text-muted">{hint}</p>}
    </section>
  );
}

type DailyPerformance = Record<string, unknown>;

const dayMs = 86_400_000;

function summarizePerformanceTrend(data: DailyPerformance[], dataKey: string) {
  const days = data.flatMap(row => {
    if (typeof row.date !== "string") return [];
    const time = Date.parse(row.date.slice(0, 10));
    if (!Number.isFinite(time)) return [];
    return [{ time, value: row[dataKey] }];
  }).sort((a, b) => a.time - b.time);
  const first = days[0]?.time;
  const last = days.at(-1)?.time;
  const span = first === undefined || last === undefined ? 0 : (last - first) / dayMs + 1;
  if (span <= 45 || first === undefined || last === undefined) {
    return { points: data, interval: "Daily", average: false, dates: new Map<string, [string, string]>() };
  }

  const interval = span > 1095 ? "Quarterly" : span > 180 ? "Monthly" : "Weekly";
  // Adding daily Instagram reach or accounts engaged would count the same accounts multiple times.
  const average = dataKey === "reach" || dataKey === "accounts_engaged";
  const dateKey = (time: number) => new Date(time).toISOString().slice(0, 10);
  const dates = new Map<string, [string, string]>();
  const points: DailyPerformance[] = [];
  let index = 0;
  for (let start = first; start <= last;) {
    const date = new Date(start);
    const month = date.getUTCMonth();
    const next = interval === "Weekly"
      ? start + (7 - (date.getUTCDay() + 6) % 7) * dayMs
      : Date.UTC(date.getUTCFullYear(), interval === "Monthly" ? month + 1 : Math.floor(month / 3) * 3 + 3, 1);
    let sum = 0;
    let reportedDays = 0;
    while (index < days.length && days[index].time < next) {
      const { value } = days[index++];
      if ((typeof value === "number" || (typeof value === "string" && value.trim())) && Number.isFinite(Number(value))) {
        sum += Number(value);
        reportedDays++;
      }
    }
    const key = dateKey(start);
    dates.set(key, [key, dateKey(Math.min(last, next - dayMs))]);
    points.push({ date: key, [dataKey]: reportedDays === 0 ? null : average ? Math.round(sum / reportedDays) : sum });
    start = next;
  }
  return { points, interval, average, dates };
}

function PerformanceTrend({
  data,
  dataKey,
  label,
  kind,
  formatTick,
  formatDate,
}: {
  data: DailyPerformance[];
  dataKey: string;
  label: string;
  kind: "engagements" | "visibility";
  formatTick: (date: string) => string;
  formatDate: (date: string) => string;
}) {
  const isEngagement = kind === "engagements";
  const Icon = isEngagement ? Activity : Eye;
  const trend = useMemo(() => summarizePerformanceTrend(data, dataKey), [data, dataKey]);
  const hasValues = trend.points.some((row) => row[dataKey] != null);
  const title = trend.average ? `${label} · Daily average` : `${trend.interval} ${label}`;

  return (
    <section
      className="studio-tile studio-performance-trend"
      data-kind={kind}
      aria-labelledby={`performance-${kind}`}
    >
      <header className="studio-overview-card-header">
        <h2 id={`performance-${kind}`}>
          <Icon size={17} />
          {title}
        </h2>
        {trend.average && <span className="studio-trend-interval">{trend.interval} · Reported days</span>}
      </header>
      {hasValues ? (
        <StudioDailyChart
          className="studio-performance-chart"
          data={trend.points}
          dataKey={dataKey}
          label={trend.average ? "Avg. daily " + label.toLowerCase() : label}
          formatTick={trend.interval === "Monthly" || trend.interval === "Quarterly"
            ? date => parseDateLocal(date).toLocaleDateString("en-US", { month: "short", year: "2-digit" })
            : formatTick}
          formatDate={date => {
            const range = trend.dates.get(date);
            return range && range[0] !== range[1]
              ? `${formatDate(range[0])} – ${formatDate(range[1])}`
              : formatDate(date);
          }}
        />
      ) : (
        <p className="studio-performance-chart-empty">
          No daily data in this range.
        </p>
      )}
    </section>
  );
}

type Platform = "facebook" | "instagram";

function ContentInsights({ posts, daily, metric }: {
  posts: ReturnType<typeof useTopContent>["periodPosts"];
  daily: Record<string, unknown>[];
  metric: string;
}) {
  const days = daily.flatMap(row => {
    const value = row[metric];
    if (typeof row.date !== "string" || value == null || value === "" || !Number.isFinite(Number(value))) return [];
    return [{ date: row.date.slice(0, 10), value: Number(value) }];
  });
  const peak = days.reduce<typeof days[number] | undefined>(
    (best, day) => !best || day.value > best.value ? day : best, undefined,
  );
  const hasActions = posts.length > 0 && posts.every(post =>
    post.reactions?.summary?.total_count != null && post.comments?.summary?.total_count != null,
  );
  const formats = new Map<string, { count: number; actions: number }>();
  let total = 0;
  for (const post of posts) {
    const type = (post.media_type || post.attachments?.data?.[0]?.type || "").toLowerCase();
    const format = /video|reel/.test(type) ? "Video" : /carousel|album/.test(type) ? "Carousel"
      : /photo|image/.test(type) ? "Photo" : "Other";
    const group = formats.get(format) ?? { count: 0, actions: 0 };
    group.count++;
    const actions = hasActions ? postEngagement(post) : 0;
    group.actions += actions;
    total += actions;
    formats.set(format, group);
  }
  const scores = Array.from(formats, ([name, group]) => ({
    name, score: hasActions ? group.actions / group.count : group.count,
  })).sort((a, b) => b.score - a.score);
  const top = scores[0];
  const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
  const rows = [
    { icon: Layers, name: "Posts loaded", value: number.format(posts.length) },
    { icon: Heart, name: hasActions ? "Avg. interactions per post" :
        metric === "accounts_engaged" ? "Avg. daily accounts engaged" : "Avg. daily engagements",
      value: hasActions ? number.format(total / posts.length) :
        days.length ? number.format(days.reduce((sum, day) => sum + day.value, 0) / days.length) : "—" },
    { icon: Activity, name: hasActions ? "Top format by avg. interactions" : "Most common format",
      value: !top || !top.score ? "—" : top.score === scores[1]?.score ? "Tie" : top.name },
    { icon: CalendarDays, name: "Peak engagement day",
      value: peak && peak.value > 0 ? parseDateLocal(peak.date).toLocaleDateString("en-US", {
        month: "short", day: "numeric", year: "numeric",
      }) + " · " + number.format(peak.value) : "—" },
  ];
  return (
    <section className="studio-tile studio-content-insights">
      <header className="studio-overview-card-header">
        <h2><Sparkles size={16} /> Content insights</h2>
      </header>
      <dl>
        {rows.map(({ icon: Icon, name, value }) => (
          <div key={name}>
            <dt><Icon size={15} aria-hidden />{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
type MetricCoverage = {
  availableFrom: string;
  availableTo: string;
  points: number;
};

const FACEBOOK_ALL_TIME_START = "2025-01-01";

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

const getSharedCoverage = (
  availabilityByMetric: Record<string, MetricCoverage>,
  metricKeys: string[],
) => {
  const metricCoverage = metricKeys.map(
    (metricKey) => availabilityByMetric[metricKey],
  );

  if (metricCoverage.some((coverage) => !coverage)) return null;

  const availableFrom = metricCoverage.reduce(
    (latest, coverage) =>
      coverage.availableFrom > latest ? coverage.availableFrom : latest,
    metricCoverage[0].availableFrom,
  );
  const availableTo = metricCoverage.reduce(
    (earliest, coverage) =>
      coverage.availableTo < earliest ? coverage.availableTo : earliest,
    metricCoverage[0].availableTo,
  );

  return availableFrom <= availableTo
    ? { availableFrom, availableTo }
    : null;
};

function PerformancePageContent() {
  const { status } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();

  const clientId = searchParams.get("clientId");
  const requestedPlatform = searchParams.get("platform");
  const showTikTok = requestedPlatform === "tiktok";
  const tiktokConnection = useTikTokConnection(clientId)?.connection;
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

  const [engagementRate, setEngagementRate] = useState<number | null>(null);
  const [chartData, setChartData] = useState<any[]>([]);
  const [instagramPeriodTotals, setInstagramPeriodTotals] = useState<any>(null);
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
  const [loadError, setLoadError] = useState("");
  const [dateError, setDateError] = useState("");
  const [sidebarCollapsed, setSidebarCollapsed] = useSidebarCollapse();
  const [syncing, setSyncing] = useState(false);
  const [dataVersion, setDataVersion] = useState(0);

  const [loading, setLoading] = useState(true);
  const [platform, setPlatform] = useState<Platform>(initialPlatform);
  const [availablePlatforms, setAvailablePlatforms] = useState<Platform[]>([]);
  const [startDate, setStartDate] = useState(initialStartDate);
  const [endDate, setEndDate] = useState(initialEndDate);
  const [appliedStartDate, setAppliedStartDate] = useState(startDate);
  const [appliedEndDate, setAppliedEndDate] = useState(endDate);
  const { setFeed, content, postModal, periodPosts } = useTopContent(
    clientId, platform, appliedStartDate, appliedEndDate,
  );

  const [datePreset, setDatePreset] = useState<
    "last7" | "last30" | "thisMonth" | "allTime" | "custom"
  >(hasRequestedRange ? "custom" : "allTime");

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

  const updatePerformanceUrl = ({
    nextPlatform = showTikTok ? "tiktok" : platform,
    nextStart = appliedStartDate,
    nextEnd = appliedEndDate,
  }: {
    nextPlatform?: Platform | "tiktok";
    nextStart?: string;
    nextEnd?: string;
  }) => {
    if (!clientId) return;

    const params = new URLSearchParams(searchParams.toString());
    params.set("clientId", clientId);
    params.set("platform", nextPlatform);
    params.set("start", nextStart);
    params.set("end", nextEnd);

    router.replace(`/dashboard/performance?${params.toString()}`, {
      scroll: false,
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
    if (status !== "authenticated" || !clientId || showTikTok) return;

    let active = true;
    setLoading(true);
    setLoadError("");
    setEarliestAvailableDate(null);
    setLatestAvailableDate(null);
    setAvailabilityByMetric({});

    const requests: Promise<Response>[] = [
      fetch(`/api/meta/page?clientId=${clientId}&platform=${platform}`),

      fetch(
        `/api/meta/metrics?includeRate=1&clientId=${clientId}&platform=${platform}&start=${appliedStartDate}&end=${appliedEndDate}`,
      ),
    ];

    if (platform === "instagram") {
      requests.push(
        fetch(
          `/api/meta/instagram-period-totals?clientId=${clientId}&start=${appliedStartDate}&end=${appliedEndDate}`,
        ),
      );
    }

    Promise.all(requests)
      .then(async (responses) => {
        const payloads = await Promise.all(
          responses.map(async (response, index) => {
            const text = await response.text();
            let data: any;
            try {
              data = text ? JSON.parse(text) : {};
            } catch {
              throw new Error("The server returned an invalid response.");
            }
            if (!response.ok) {
              if (platform === "instagram" && index === 2) {
                return {
                  error:
                    data?.error || "Instagram period totals are unavailable.",
                };
              }
              throw new Error(
                data?.error || "Failed to load performance data.",
              );
            }
            return data;
          }),
        );
        if (!active) return;
        const [pageRes, metricsData, periodTotals] = payloads;
        const metricKeys = platform === "instagram"
          ? ["accounts_engaged", "reach"]
          : ["page_post_engagements", "page_views_total"];
        const storedRange = datePreset === "allTime"
          ? getSharedCoverage(metricsData.availabilityByMetric || {}, metricKeys) ?? metricsData
          : null;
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
        setAvailablePlatforms((prev) =>
          pageRes?.availablePlatforms?.length
            ? pageRes.availablePlatforms.filter(
                (value: string): value is Platform =>
                  value === "facebook" || value === "instagram",
              )
            : prev,
        );

        const sorted = [...(metricsData.metrics || [])].sort(
          (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime(),
        );

        const rate = (platform === "instagram" ? periodTotals : metricsData)?.engagementRate;
        setEngagementRate(typeof rate === "number" ? rate : null);
        setChartData(sorted);
        setCoverageByMetric(metricsData.coverageByMetric || {});
        setAvailabilityByMetric(metricsData.availabilityByMetric || {});
        setEarliestAvailableDate(metricsData.availableFrom || null);
        setLatestAvailableDate(metricsData.availableTo || null);
        setInstagramPeriodTotals(
          periodTotals && !periodTotals.error ? periodTotals : null,
        );
        if (periodTotals?.error) setLoadError(periodTotals.error);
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
        setLoadError(
          error instanceof Error
            ? error.message
            : "Failed to load performance data.",
        );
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
    setFeed,
    showTikTok,
  ]);

  useEffect(() => {
    if (
      !showTikTok && availablePlatforms.length > 0 &&
      !availablePlatforms.includes(platform)
    ) {
      const nextPlatform = availablePlatforms.find(
        (value): value is Platform =>
          value === "facebook" || value === "instagram",
      );
      if (nextPlatform) {
        setPlatform(nextPlatform);
        updatePerformanceUrl({ nextPlatform });
      }
    }
  }, [availablePlatforms, platform, showTikTok]);

  const metricConfig = useMemo(() => {
    if (platform === "instagram") {
      return {
        engagementKey: "accounts_engaged",
        viewsKey: "reach",
        reachKeys: ["reach"],
        reachLabel: "Reach",
        followsKey: "follower_count",
        engagementLabel: "Accounts Engaged",
        viewsLabel: "Reach",
        followsLabel: "New Followers",
      };
    }

    return {
      engagementKey: "page_post_engagements",
      viewsKey: "page_views_total",
      // page_impressions_unique was deprecated by Meta in June 2026.
      // Keep it as a historical fallback for already-saved records.
      reachKeys: ["page_total_media_view_unique", "page_impressions_unique"],
      reachLabel: "Unique Media Viewers",
      followsKey: "page_daily_follows",
      engagementLabel: "Engagements",
      viewsLabel: "Page Views",
      followsLabel: "New Follows",
    };
  }, [platform]);

  const allTimePerformanceCoverage = getSharedCoverage(
    availabilityByMetric,
    [metricConfig.engagementKey, metricConfig.viewsKey],
  );

  const handleAllTime = async () => {
    setDatePreset("allTime");
    setDateError("");
    if (showTikTok) return;

    if (allTimePerformanceCoverage) {
      const { availableFrom: startValue, availableTo: endValue } =
        allTimePerformanceCoverage;
      setStartDate(startValue);
      setEndDate(endValue);
      setAppliedStartDate(startValue);
      setAppliedEndDate(endValue);
      updatePerformanceUrl({
        nextStart: startValue,
        nextEnd: endValue,
      });
      return;
    }

    if (platform === "instagram") return;

    if (syncing) return;

    if (earliestAvailableDate && latestAvailableDate) {
      const startValue = earliestAvailableDate;
      const endValue = latestAvailableDate;

      setStartDate(startValue);
      setEndDate(endValue);
      setAppliedStartDate(startValue);
      setAppliedEndDate(endValue);
      updatePerformanceUrl({ nextStart: startValue, nextEnd: endValue });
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
    updatePerformanceUrl({ nextStart: startValue, nextEnd: endValue });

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
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data?.error || "Facebook history backfill failed.");
      }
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
  };

  const instagramDailyMetrics = Array.isArray(
    instagramPeriodTotals?.dailyMetrics,
  )
    ? instagramPeriodTotals.dailyMetrics
    : [];
  const effectiveChartData =
    platform === "instagram" && instagramDailyMetrics.length > 0
      ? instagramDailyMetrics
      : chartData;

  const totalEngagements = effectiveChartData.reduce(
    (sum: number, d: Record<string, unknown>) =>
      sum + Number(d[metricConfig.engagementKey] || 0),
    0,
  );

  const totalViews = effectiveChartData.reduce(
    (sum: number, d: Record<string, unknown>) =>
      sum + Number(d[metricConfig.viewsKey] || 0),
    0,
  );

  const followRows = effectiveChartData.filter(
    (d: Record<string, unknown>) =>
      d[metricConfig.followsKey] !== undefined &&
      d[metricConfig.followsKey] !== null,
  );

  const totalFollowsFromChart = followRows.reduce(
    (sum: number, row: Record<string, unknown>) =>
      sum + Math.max(0, Number(row[metricConfig.followsKey] || 0)),
    0,
  );
  const totalFollows = totalFollowsFromChart;

  const periodEngagements =
    platform === "instagram"
      ? instagramPeriodTotals
        ? Number(instagramPeriodTotals.accountsEngaged || 0)
        : null
      : totalEngagements;
  const periodViews =
    platform === "instagram"
      ? instagramPeriodTotals
        ? Number(instagramPeriodTotals.reach || 0)
        : null
      : totalViews;
  const rateInfo = ratePresentation(platform, engagementRate, effectiveChartData);
  const primaryCoverage =
    coverageByMetric[metricConfig.engagementKey] ||
    coverageByMetric[metricConfig.viewsKey] ||
    metricConfig.reachKeys.map((key) => coverageByMetric[key]).find(Boolean) ||
    null;
  const platformLabel = platform === "instagram" ? "Instagram" : "Facebook";
  const isAllTime = datePreset === "allTime";
  const displayedStartDate =
    isAllTime && allTimePerformanceCoverage
      ? allTimePerformanceCoverage.availableFrom
      : appliedStartDate;
  const displayedEndDate =
    isAllTime && allTimePerformanceCoverage
      ? allTimePerformanceCoverage.availableTo
      : appliedEndDate;

  const today = new Date();
  const isCurrentMonth =
    displayedStartDate ===
      formatDateLocal(new Date(today.getFullYear(), today.getMonth(), 1)) &&
    displayedEndDate === formatDateLocal(today);
  const activePreset =
    datePreset === "thisMonth" && !isCurrentMonth ? "custom" : datePreset;

  const viewTabs = (
    <AnalyticsViewTabs
      active="performance"
      platform={showTikTok ? "tiktok" : platform}
      allTime={isAllTime}
      start={displayedStartDate}
      end={displayedEndDate}
    />
  );


  if (!clientId && status !== "loading") {
    return (
      <div className="flex min-h-screen bg-canvas">
        <Sidebar
          collapsed={sidebarCollapsed}
          onToggle={() => setSidebarCollapsed((prev) => !prev)}
          headerTabs={viewTabs}
        />
        <main className="min-w-0 flex-1">
          <div className="studio-page">
            <div className="studio-compact-toolbar">{viewTabs}</div>
            <section className="studio-tile max-w-xl p-6 sm:p-8">
              <h1 className="studio-heading">Performance</h1>
              <p className="mt-3 text-sm text-muted">
                Select a workspace from the top bar to view performance data.
              </p>
            </section>
          </div>
        </main>
      </div>
    );
  }

  const dateToolbar = (
    <details className="studio-range-control studio-performance-range">
      <summary
        className="studio-secondary"
        aria-label={`Date range, ${formatDisplayDate(displayedStartDate)} to ${formatDisplayDate(displayedEndDate)}`}
      >
        <CalendarDays size={16} />
        {isAllTime ? (showTikTok ? "Latest 60 days" : "All time") : `${formatChartDate(displayedStartDate)} – ${formatChartDate(displayedEndDate)}`}
      </summary>
      <div className="studio-tile studio-range-panel">
        <p className="text-sm font-semibold">Date range</p>
        <div className="grid min-w-0 grid-cols-2 gap-2">
          <label className="grid gap-1 text-xs text-muted">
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
          <label className="grid gap-1 text-xs text-muted">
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

        <div className="studio-performance-presets flex flex-wrap gap-1.5">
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
              updatePerformanceUrl({
                nextStart: startValue,
                nextEnd: endValue,
              });
            }}
            aria-pressed={activePreset === "last7"}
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
              updatePerformanceUrl({
                nextStart: startValue,
                nextEnd: endValue,
              });
            }}
            aria-pressed={activePreset === "last30"}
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
              updatePerformanceUrl({
                nextStart: startValue,
                nextEnd: endValue,
              });
            }}
            aria-pressed={activePreset === "thisMonth"}
            className="studio-secondary min-h-8 px-2.5 py-1 text-xs"
          >
            This month
          </button>

          <button
            type="button"
            disabled={
              syncing ||
              (!showTikTok && platform === "instagram" && !allTimePerformanceCoverage)
            }
            onClick={handleAllTime}
            aria-pressed={activePreset === "allTime"}
            className="studio-secondary min-h-8 px-2.5 py-1 text-xs"
          >
            {showTikTok ? "Latest 60 days" : "All time"}
          </button>

          <button
            type="button"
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
              updatePerformanceUrl({
                nextStart: startDate,
                nextEnd: endDate,
              });
            }}
            className="studio-primary ml-auto min-h-8 px-3 py-1 text-xs"
          >
            Apply
          </button>
        </div>
      </div>
    </details>
  );

  const valueLabel = (value: number | null) =>
    value === null ? "—" : value.toLocaleString();

  return (
    <div className="flex min-h-screen bg-canvas">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed((prev) => !prev)}
        headerTabs={viewTabs}
        headerActions={dateToolbar}
      />
      <main className="min-w-0 flex-1">
        <div className="studio-page studio-performance-page">
          <div className="studio-compact-toolbar">
            {viewTabs}
            {dateToolbar}
          </div>
          <header className="studio-performance-heading">
            <div>
              <h1 className="studio-heading">Performance</h1>
              <p className="mt-1.5 text-sm text-muted">
                {showTikTok ? "TikTok · Organic account" : <>{platformLabel} ·{" "}
                <time dateTime={displayedStartDate}>
                  {formatDisplayDate(displayedStartDate)}
                </time>
                {" – "}
                <time dateTime={displayedEndDate}>
                  {formatDisplayDate(displayedEndDate)}
                </time>
                </>}
              </p>
            </div>
            <div className="studio-segments" aria-label="Social platform">
              {(availablePlatforms.length === 0 ||
                availablePlatforms.includes("facebook")) && (
                <button
                  onClick={() => {
                    if (platform !== "facebook") setLoading(true);
                    setPlatform("facebook");
                    updatePerformanceUrl({ nextPlatform: "facebook" });
                  }}
                  type="button"
                  aria-pressed={!showTikTok && platform === "facebook"}
                >
                  Facebook
                </button>
              )}

              {(availablePlatforms.length === 0 ||
                availablePlatforms.includes("instagram")) && (
                <button
                  onClick={() => {
                    if (platform !== "instagram") setLoading(true);
                    setPlatform("instagram");
                    updatePerformanceUrl({ nextPlatform: "instagram" });
                  }}
                  type="button"
                  aria-pressed={!showTikTok && platform === "instagram"}
                >
                  Instagram
                </button>
              )}
              {(showTikTok || tiktokConnection?.connected || tiktokConnection?.reconnect) && (
                <button type="button" aria-pressed={showTikTok} onClick={() => updatePerformanceUrl({ nextPlatform: "tiktok" })}>
                  TikTok
                </button>
              )}
            </div>
          </header>

          {showTikTok && clientId ? (
            <TikTokOrganicAnalytics clientId={clientId} view="performance"
              start={isAllTime ? undefined : appliedStartDate} end={isAllTime ? undefined : appliedEndDate} />
          ) : status === "loading" || loading ? <PerformanceSkeleton contentOnly /> : (
          <>

          {loadError && (
            <div
              role="alert"
              className="studio-performance-notice bg-accent-wash text-accent-ink"
            >
              <p>{loadError}</p>
            </div>
          )}
          {isAllTime && allTimePerformanceCoverage ? (
            <div className="studio-performance-notice bg-warning-wash text-warning">
              <p>
                All Time starts on {formatDisplayDate(displayedStartDate)}, when{" "}
                {metricConfig.engagementLabel.toLowerCase()} and{" "}
                {metricConfig.viewsLabel.toLowerCase()} data are both available.
                Data is available through {formatDisplayDate(displayedEndDate)}.
              </p>
            </div>
          ) : (
            platform === "facebook" &&
            primaryCoverage &&
            (primaryCoverage.availableFrom > appliedStartDate ||
              primaryCoverage.availableTo < appliedEndDate) && (
              <div className="studio-performance-notice bg-warning-wash text-warning">
                <p>
                  Stored {platform} chart data currently covers{" "}
                  {formatDisplayDate(primaryCoverage.availableFrom)} to{" "}
                  {formatDisplayDate(primaryCoverage.availableTo)}. Days without
                  stored data are blank.
                </p>
              </div>
            )
          )}
          {dateError && (
            <p
              role="alert"
              className="studio-performance-notice bg-accent-wash text-accent-ink"
            >
              {dateError}
            </p>
          )}

          <div
            className="studio-performance-kpis"
            aria-label="Performance metrics"
          >
            <PerformanceMetric
              icon={Heart}
              label={`Total ${metricConfig.engagementLabel}`}
              value={valueLabel(periodEngagements)}
            />
            <PerformanceMetric
              icon={Eye}
              label={`Total ${metricConfig.viewsLabel}`}
              value={valueLabel(periodViews)}
            />
            <PerformanceMetric
              icon={UserPlus}
              label={metricConfig.followsLabel}
              value={valueLabel(totalFollows)}
            />
            <PerformanceMetric
              icon={Zap}
              label={rateInfo.label}
              value={rateInfo.value}
              hint={rateInfo.hint}
            />
          </div>

          <div className="studio-performance-trends">
            <PerformanceTrend
              data={effectiveChartData}
              dataKey={metricConfig.engagementKey}
              label={metricConfig.engagementLabel}
              kind="engagements"
              formatTick={formatChartDate}
              formatDate={formatDisplayDate}
            />
            <PerformanceTrend
              data={effectiveChartData}
              dataKey={metricConfig.viewsKey}
              label={metricConfig.viewsLabel}
              kind="visibility"
              formatTick={formatChartDate}
              formatDate={formatDisplayDate}
            />
          </div>
          <div className="studio-performance-content">
            {content}
            <ContentInsights posts={periodPosts} daily={effectiveChartData} metric={metricConfig.engagementKey} />
          </div>
          {postModal}
          </>
          )}
        </div>
      </main>
    </div>
  );
}

export default function PerformancePage() {
  return (
    <Suspense fallback={<PerformanceSkeleton />}>
      <PerformancePageContent />
    </Suspense>
  );
}
