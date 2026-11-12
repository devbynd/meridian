"use client";

import DashboardSkeleton from "@/components/skeletons/DashboardSkeleton";
import { useSession } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  BarChart,
  Bar,
} from "recharts";
import Sidebar from "@/components/sidebar";
import FacebookPostCard from "@/components/FacebookPostCard";
import PostModal from "@/components/PostModal";
import InsightsSummary from "@/components/insights-summary";
import AnalyticsViewTabs from "@/components/analytics-view-tabs";
import { useRef } from "react";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import { Menu } from "lucide-react";

type Platform = "facebook" | "instagram";

const FACEBOOK_ALL_TIME_START = "2025-01-01";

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
      { id: "performance.engagementRate", label: "Engagement Rate" },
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
  const { status } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();

  const clientId = searchParams.get("clientId");
  const requestedPlatform = searchParams.get("platform");
  const requestedStart = searchParams.get("start");
  const requestedEnd = searchParams.get("end");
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
  const [pageData, setPageData] = useState<any>(null);
  const [posts, setPosts] = useState<any[]>([]);
  const [visiblePosts, setVisiblePosts] = useState(12);
  const [postsNextCursor, setPostsNextCursor] = useState<string | null>(null);
  const [loadingMorePosts, setLoadingMorePosts] = useState(false);
  const [morePostsError, setMorePostsError] = useState("");
  const [periodPostCount, setPeriodPostCount] = useState<number | null>(null);
  const [periodPostCountComplete, setPeriodPostCountComplete] = useState(false);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [connectionIssue, setConnectionIssue] = useState("");
  const [connectionIssueAction, setConnectionIssueAction] = useState("");
  const [dateError, setDateError] = useState("");
  const [dataVersion, setDataVersion] = useState(0);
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
  >("thisMonth");
  const [selectedPost, setSelectedPost] = useState<any>(null);
  const [platform, setPlatform] = useState<Platform>(initialPlatform);
  const postsContext = `${clientId}:${platform}:${appliedStartDate}:${appliedEndDate}`;
  const postsContextRef = useRef(postsContext);
  postsContextRef.current = postsContext;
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

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const reportRef = useRef<HTMLDivElement>(null);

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
    if (status !== "authenticated" || !clientId) return;

    setLoading(true);
    setEarliestAvailableDate(null);
    setLatestAvailableDate(null);
    setConnectionIssue("");
    setConnectionIssueAction("");
    setVisiblePosts(12);
    setPostsNextCursor(null);
    setLoadingMorePosts(false);
    setMorePostsError("");

    const pageParams = new URLSearchParams({
      clientId,
      platform,
      start: appliedStartDate,
      end: appliedEndDate,
    });
    const pageUrl = `/api/meta/page?${pageParams.toString()}`;

    const metricsParams = new URLSearchParams({
      clientId,
      platform,
    });

    if (appliedStartDate && appliedEndDate) {
      metricsParams.set("start", appliedStartDate);
      metricsParams.set("end", appliedEndDate);
    }

    const metricsUrl = `/api/meta/metrics?${metricsParams.toString()}`;

    const requests: Promise<any>[] = [
      fetch(pageUrl).then(readJsonSafe),
      fetch(metricsUrl).then(readJsonSafe),
    ];

    if (platform === "instagram" && appliedStartDate && appliedEndDate) {
      requests.push(
        fetch(
          `/api/meta/instagram-period-totals?clientId=${clientId}&start=${appliedStartDate}&end=${appliedEndDate}`,
        ).then(readJsonOptional),
      );
    }

    Promise.all(requests)
      .then((results) => {
        const [pageRes, metricsRes, igTotalsRes] = results;

        setPageData(pageRes?.page || null);
        setPosts(Array.isArray(pageRes?.posts) ? pageRes.posts : []);
        setPostsNextCursor(typeof pageRes?.nextCursor === "string" ? pageRes.nextCursor : null);
        setPeriodPostCount(
          typeof pageRes?.periodPostCount === "number"
            ? pageRes.periodPostCount
            : null,
        );
        setPeriodPostCountComplete(pageRes?.periodPostCountComplete === true);
        setAvailablePlatforms((prev) => {
          const supported = (pageRes?.availablePlatforms || []).filter(
            (value: string): value is Platform =>
              value === "facebook" || value === "instagram",
          );
          return supported.length ? supported : prev;
        });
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
        setPageData(null);
        setPosts([]);
        setPeriodPostCount(null);
        setPeriodPostCountComplete(false);
        setChartData([]);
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
  }, [
    status,
    clientId,
    platform,
    appliedStartDate,
    appliedEndDate,
    dataVersion,
  ]);

  const isInstagram = platform === "instagram";

  const loadMorePosts = async () => {
    if (!clientId || loadingMorePosts) return;
    const nextVisible = visiblePosts + 12;
    if (posts.length >= nextVisible || !postsNextCursor) {
      setVisiblePosts(nextVisible);
      return;
    }
    const requestContext = postsContext;
    setLoadingMorePosts(true);
    setMorePostsError("");
    try {
      const params = new URLSearchParams({ clientId, platform, postsOnly: "1", after: postsNextCursor });
      const response = await fetch(`/api/meta/page?${params}`, { cache: "no-store" });
      const result = await response.json();
      if (!response.ok || result.error) throw new Error(result.error || "Unable to load more posts.");
      if (postsContextRef.current !== requestContext) return;
      setPosts((current) => {
        const ids = new Set(current.map((post) => post.id));
        return [...current, ...(Array.isArray(result.posts) ? result.posts.filter((post: { id: string }) => !ids.has(post.id)) : [])];
      });
      setPostsNextCursor(typeof result.nextCursor === "string" && result.nextCursor !== postsNextCursor ? result.nextCursor : null);
      setVisiblePosts(nextVisible);
    } catch (error) {
      if (postsContextRef.current === requestContext) setMorePostsError(error instanceof Error ? error.message : "Unable to load more posts.");
    } finally {
      if (postsContextRef.current === requestContext) setLoadingMorePosts(false);
    }
  };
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

  const engagementCoverage = coverageByMetric[engagementKey] || null;
  const viewsCoverage = coverageByMetric[viewsKey] || null;
  const followerCoverage = coverageByMetric[followersKey] || null;
  const viewsAvailability = availabilityByMetric[viewsKey] || null;
  const followerAvailability = availabilityByMetric[followersKey] || null;
  const platformLabel = isInstagram ? "Instagram" : "Facebook";
  const allTimeAvailableStart =
    datePreset === "allTime" ? earliestAvailableDate : null;
  const allTimeAvailableEnd =
    datePreset === "allTime" ? latestAvailableDate : null;
  const displayedStartDate = allTimeAvailableStart || appliedStartDate;
  const displayedEndDate = allTimeAvailableEnd || appliedEndDate;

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
  const hasFollowerActivity = followerChartData.some(
    (row: Record<string, unknown>) => Number(row[followersKey]) !== 0,
  );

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
      <div className="flex min-h-screen bg-[var(--app-bg)]">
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
            <div className="mb-4 flex items-center gap-3 min-[1201px]:hidden">
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                aria-label="Open navigation"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--border-soft)] bg-[var(--card-bg)] text-[var(--text-main)] shadow-sm transition hover:bg-[var(--nav-hover-bg)]"
              >
                <Menu className="h-5 w-5" />
              </button>
              <p className="text-sm font-black text-[var(--text-main)]">
                Meridian Analytics
              </p>
            </div>

            <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-6 text-center sm:p-8">
              <h2 className="text-lg font-black text-[var(--text-main)] mb-2">
                No client selected
              </h2>

              <p className="text-sm text-[var(--text-muted)]">
                Select a client from the sidebar to view their dashboard.
              </p>
            </div>
          </div>
        </main>
      </div>
    );
  }
  if (status === "loading" || loading) {
    return <DashboardSkeleton />;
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
      setDataVersion((version) => version + 1);
    } catch (error) {
      console.error("Meta backfill failed:", error);
    } finally {
      setSyncing(false);
    }
  };

  const handleAllTime = async () => {
    if (syncing) return;
    setDateError("");
    setDatePreset("allTime");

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
      setDataVersion((version) => version + 1);
    } catch (error) {
      console.error("Instagram history backfill failed:", error);
    } finally {
      setSyncing(false);
    }
  };

  const selectedStart = appliedStartDate
    ? parseDateLocal(appliedStartDate)
    : null;
  const selectedEnd = appliedEndDate ? parseDateLocal(appliedEndDate) : null;
  if (selectedEnd) selectedEnd.setHours(23, 59, 59, 999);

  const canShowInstagramFollowerChart =
    !isInstagram ||
    instagramDailyMetrics.length > 0 ||
    followerChartData.length > 0;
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

  const filteredPostsCount =
    selectedStart && selectedEnd
      ? posts.filter((post) => {
          const created = new Date(
            post.created_time || post.timestamp || post.created_at || "",
          );

          return (
            !isNaN(created.getTime()) &&
            created >= selectedStart &&
            created <= selectedEnd
          );
        }).length
      : 0;

  const totalPostsForPeriod =
    platform === "facebook" && periodPostCount !== null
      ? periodPostCount
      : filteredPostsCount;

  const postsCardLabel =
    platform === "facebook" && periodPostCount !== null
      ? periodPostCountComplete
        ? "All published posts in selected date range"
        : "Posts counted up to the pagination limit"
      : "Published among recently loaded posts";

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
  return (
    <div className="flex min-h-screen bg-[var(--app-bg)]">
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
          <div className="mb-6 flex flex-col gap-4 min-[1201px]:flex-row min-[1201px]:items-center min-[1201px]:justify-between">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                aria-label="Open navigation"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--border-soft)] bg-[var(--card-bg)] text-[var(--text-main)] shadow-sm transition hover:bg-[var(--nav-hover-bg)] min-[1201px]:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>

              <h1 className="min-w-0 truncate text-base font-black text-[var(--text-main)] sm:text-lg">
                Dashboard /{" "}
                <span className="text-[var(--text-muted)] font-normal">
                  {pageData?.name || "Client"}
                </span>
              </h1>
            </div>

            <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center min-[1201px]:justify-end">
              {(availablePlatforms.length === 0 ||
                availablePlatforms.includes("facebook")) && (
                <button
                  onClick={() => setPlatform("facebook")}
                  className={`w-full rounded-full px-4 py-2 text-xs font-semibold transition sm:w-auto ${
                    platform === "facebook"
                      ? "bg-[var(--primary)] text-white border border-[var(--primary)]"
                      : "border border-[var(--border-soft)] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--card-bg)]"
                  }`}
                >
                  Facebook
                </button>
              )}

              {(availablePlatforms.length === 0 ||
                availablePlatforms.includes("instagram")) && (
                <button
                  onClick={() => setPlatform("instagram")}
                  className={`w-full rounded-full px-4 py-2 text-xs font-semibold transition sm:w-auto ${
                    platform === "instagram"
                      ? "bg-[var(--primary)] text-white border border-[var(--primary)]"
                      : "border border-[var(--border-soft)] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--card-bg)]"
                  }`}
                >
                  Instagram
                </button>
              )}

              <button
                onClick={handleSync}
                disabled={syncing || connectionIssueAction === "reconnect_meta"}
                className="w-full rounded-full bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[var(--primary-hover)] disabled:opacity-50 sm:w-auto"
              >
                {syncing ? "Syncing..." : "Sync Now"}
              </button>

              <button
                onClick={() => setShowReportModal(true)}
                className="w-full rounded-full border border-[var(--border-soft)] px-4 py-2 text-xs font-semibold text-[var(--text-muted)] transition hover:bg-[var(--card-bg)] hover:text-[var(--text-main)] disabled:opacity-50 sm:w-auto"
              >
                Export Full Report
              </button>

              <button
                onClick={handleBackfill}
                disabled={syncing || connectionIssueAction === "reconnect_meta"}
                className="col-span-2 w-full rounded-full border border-[var(--border-soft)] px-4 py-2 text-xs font-semibold text-[var(--text-muted)] transition hover:bg-[var(--card-bg)] hover:text-[var(--text-main)] disabled:opacity-50 sm:col-span-1 sm:w-auto"
              >
                {syncing ? "Loading..." : "Backfill History"}
              </button>
            </div>
          </div>

          <div className="-mx-4 overflow-x-auto px-4 sm:-mx-6 sm:px-6">
            <div className="min-w-max">
              <AnalyticsViewTabs
                active="overview"
                platform={platform}
                start={displayedStartDate}
                end={displayedEndDate}
              />
            </div>
          </div>

          <div className="mb-6">
            <p className="text-sm text-[var(--text-muted)] mb-4">
              {allTimeAvailableStart && allTimeAvailableEnd ? (
                <>
                  Showing all available {platformLabel} performance from{" "}
                  <span className="font-semibold text-[var(--text-main)]">
                    {formatDisplayDate(allTimeAvailableStart)}
                  </span>{" "}
                  to{" "}
                  <span className="font-semibold text-[var(--text-main)]">
                    {formatDisplayDate(allTimeAvailableEnd)}
                  </span>
                </>
              ) : (
                <>
                  Showing performance from{" "}
                  <span className="font-semibold text-[var(--text-main)]">
                    {formatDisplayDate(appliedStartDate)}
                  </span>{" "}
                  to{" "}
                  <span className="font-semibold text-[var(--text-main)]">
                    {formatDisplayDate(appliedEndDate)}
                  </span>
                </>
              )}
            </p>
          </div>

          {connectionIssue && (
            <div className="mb-6 flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between">
              <p>{connectionIssue}</p>
              {connectionIssueAction === "reconnect_meta" && (
                <button
                  type="button"
                  onClick={openConnections}
                  className="shrink-0 rounded-full bg-amber-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-amber-700"
                >
                  Reconnect in Connections
                </button>
              )}
            </div>
          )}

          <div className="mb-6 flex flex-col gap-4 rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] px-4 py-4 shadow-sm sm:px-5 min-[640px]:flex-row min-[640px]:flex-wrap min-[640px]:items-center min-[1201px]:flex-nowrap">
            <p className="shrink-0 text-xs font-semibold text-[var(--text-main)]">
              Date Range:
            </p>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setDatePreset("custom");
                }}
                className="min-w-0 w-full rounded-lg border border-[var(--border-soft)] bg-[var(--app-bg)] px-3 py-2 text-xs text-[var(--text-main)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)] sm:w-auto"
              />

              <span className="hidden text-xs text-[var(--text-muted)] sm:inline">
                to
              </span>

              <input
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setDatePreset("custom");
                }}
                className="min-w-0 w-full rounded-lg border border-[var(--border-soft)] bg-[var(--app-bg)] px-3 py-2 text-xs text-[var(--text-main)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)] sm:w-auto"
              />
            </div>
            <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:flex-wrap min-[640px]:ml-0 min-[640px]:w-full min-[640px]:justify-start min-[1201px]:ml-auto min-[1201px]:w-auto">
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
                disabled={syncing}
                onClick={handleAllTime}
                className={`${presetButtonClass("allTime")} disabled:cursor-not-allowed disabled:opacity-50`}
              >
                All time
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
                className="col-span-2 w-full rounded-full bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[var(--primary-hover)] sm:col-span-1 sm:w-auto"
              >
                Apply
              </button>
            </div>
          </div>

          {dateError && (
            <p className="-mt-4 mb-6 text-xs text-red-600">{dateError}</p>
          )}

          {allTimeAvailableStart && allTimeAvailableEnd && (
            <p className="-mt-4 mb-6 text-xs text-[var(--text-muted)]">
              Oldest available {platformLabel} data starts on{" "}
              {formatDisplayDate(allTimeAvailableStart)}. All time uses stored
              data through {formatDisplayDate(allTimeAvailableEnd)}.
            </p>
          )}

          <div ref={reportRef}>
            {pageData && (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
                <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)] mb-1">
                    Total Followers
                  </p>
                  <p className="text-xl font-black text-[var(--text-main)]">
                    {totalFollowers.toLocaleString()}
                  </p>
                  <p className="text-xs text-[var(--text-muted)] mt-1">
                    Current follower total
                  </p>
                </div>

                <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)] mb-1">
                    New Followers
                  </p>
                  <p className="text-xl font-black text-[var(--text-main)]">
                    {followerPeriodTotal.toLocaleString()}
                  </p>
                  <p className="text-xs text-[var(--text-muted)] mt-1">
                    {isInstagram
                      ? "Within selected date range"
                      : followerPeriodTotal === 0 &&
                          followerChartData.length > 0
                        ? "Meta reported 0 daily follows in this period"
                        : metricCoverageLabel(
                            followerCoverage,
                            followerAvailability,
                          )}
                  </p>
                </div>

                <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)] mb-1">
                    Total Posts
                  </p>
                  <p className="text-xl font-black text-[var(--text-main)]">
                    {Number(totalPostsForPeriod || 0).toLocaleString()}
                  </p>
                  <p className="text-xs text-[var(--text-muted)] mt-1">
                    {postsCardLabel}
                  </p>
                </div>

                <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)] mb-1">
                    {platform === "instagram" ? "Reach" : "Page Views"}
                  </p>
                  <p className="text-xl font-black text-[var(--text-main)]">
                    {platform === "instagram"
                      ? instagramReachTotal.toLocaleString()
                      : viewsPeriodTotal === null
                        ? "N/A"
                        : viewsPeriodTotal.toLocaleString()}
                  </p>
                  <p className="text-xs text-[var(--text-muted)] mt-1">
                    {isInstagram
                      ? "Within selected date range"
                      : metricCoverageLabel(viewsCoverage, viewsAvailability)}
                  </p>
                </div>
              </div>
            )}

            {insights && (
              <InsightsSummary
                title="Insights Summary"
                items={[
                  {
                    label: "Audience Growth",
                    value:
                      insights.growth === null
                        ? "N/A"
                        : `${insights.growth > 0 ? "+" : ""}${insights.growth.toLocaleString()} followers`,
                    subtext: insights.growthSubtext,
                  },
                  {
                    label: "Engagement Trend",
                    value: insights.engagementTrend,
                  },
                  {
                    label: "Content Activity",
                    value: `${totalPostsForPeriod} posts`,
                  },
                ]}
              />
            )}

            <div className="grid grid-cols-1 gap-4 mb-6">
              <div className="min-w-0 rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] p-3 shadow-sm sm:p-5">
                <h3 className="text-sm font-black text-[var(--text-main)] mb-1">
                  {platform === "instagram"
                    ? "Engagement & Reach"
                    : "Engagement & Page Views"}
                </h3>
                <p className="text-xs text-[var(--text-muted)] mb-4">
                  Recorded days within selected date range
                </p>

                {engagementChartData.length > 0 ? (
                  <div className="min-w-0 px-1">
                    <div className="h-[220px] min-w-0 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart
                          data={engagementChartData}
                          margin={{ top: 4, right: 4, left: -8, bottom: 8 }}
                        >
                          <CartesianGrid
                            strokeDasharray="3 3"
                            stroke="#f0f0f0"
                          />
                          <XAxis
                            dataKey="date"
                            tick={{ fontSize: 10 }}
                            tickFormatter={formatChartDate}
                            minTickGap={28}
                          />
                          <YAxis
                            yAxisId="left"
                            tick={{ fontSize: 10 }}
                            domain={[
                              0,
                              (dataMax: number) => {
                                if (!dataMax) return 1;
                                return Math.max(1, Math.ceil(dataMax * 1.15));
                              },
                            ]}
                            allowDecimals={false}
                          />
                          <YAxis
                            yAxisId="right"
                            orientation="right"
                            tick={{ fontSize: 10 }}
                            domain={[
                              0,
                              (dataMax: number) => {
                                if (!dataMax) return 1;
                                return Math.max(1, Math.ceil(dataMax * 1.15));
                              },
                            ]}
                            allowDecimals={false}
                          />
                          <Tooltip
                            labelFormatter={(label) =>
                              formatDisplayDate(String(label))
                            }
                          />
                          <Legend
                            wrapperStyle={{
                              width: "100%",
                              fontSize: "11px",
                            }}
                          />
                          <Line
                            type="linear"
                            yAxisId="left"
                            dataKey={engagementKey}
                            stroke="#FF5851"
                            strokeWidth={2}
                            dot={
                              engagementChartData.length <= 31
                                ? { r: 2 }
                                : false
                            }
                            connectNulls={false}
                            name={
                              isInstagram ? "Accounts Engaged" : "Engagements"
                            }
                          />
                          <Line
                            type="linear"
                            yAxisId="right"
                            dataKey={viewsKey}
                            stroke="#A882DD"
                            strokeWidth={2}
                            dot={
                              engagementChartData.length <= 31
                                ? { r: 2 }
                                : false
                            }
                            connectNulls={false}
                            name={isInstagram ? "Reach" : "Page Views"}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                ) : (
                  <div className="h-48 flex items-center justify-center bg-[var(--app-bg)] rounded-lg">
                    <p className="text-xs text-[var(--text-muted)]">
                      No data yet. Click Sync Now.
                    </p>
                  </div>
                )}
              </div>

              <div className="min-w-0 rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] p-3 shadow-sm sm:p-5">
                <h3 className="text-sm font-black text-[var(--text-main)] mb-1">
                  Daily New Followers
                </h3>
                <p className="text-xs text-[var(--text-muted)] mb-4">
                  New followers reported for each day in the selected range
                </p>

                {followerChartData.length > 0 &&
                hasFollowerActivity &&
                canShowInstagramFollowerChart ? (
                  <div className="min-w-0 px-1">
                    <div className="h-[220px] min-w-0 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={followerChartData}
                          margin={{ top: 4, right: 4, left: -8, bottom: 8 }}
                        >
                          <CartesianGrid
                            strokeDasharray="3 3"
                            stroke="#f0f0f0"
                          />
                          <XAxis
                            dataKey="date"
                            tick={{ fontSize: 10 }}
                            tickFormatter={formatChartDate}
                            minTickGap={28}
                          />
                          <YAxis tick={{ fontSize: 10 }} />
                          <Tooltip
                            labelFormatter={(label) =>
                              formatDisplayDate(String(label))
                            }
                          />
                          <Bar
                            dataKey={followersKey}
                            fill="#FF5851"
                            name="New Followers"
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                ) : (
                  <div className="h-48 flex items-center justify-center bg-[var(--app-bg)] rounded-lg">
                    <p className="text-xs text-[var(--text-muted)]">
                      {!canShowInstagramFollowerChart
                        ? "Instagram follower growth is only available for the last 30 days."
                        : followerChartData.length > 0
                          ? "No new followers were reported in the selected date range."
                          : "No follower data is stored for the selected date range."}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] p-4 shadow-sm sm:p-5">
            <h3 className="text-sm font-black text-[var(--text-main)] mb-4">
              Recent Posts
            </h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
              {posts.slice(0, visiblePosts).map((post) => (
                <FacebookPostCard
                  key={post.id}
                  post={post}
                  pageData={pageData}
                  onOpen={setSelectedPost}
                />
              ))}
            </div>
            {morePostsError && <p role="alert" className="mt-4 text-center text-xs text-red-600">{morePostsError}</p>}
            {(visiblePosts < posts.length || postsNextCursor) && (
              <div className="mt-4 flex justify-center">
                <button type="button" onClick={() => void loadMorePosts()} disabled={loadingMorePosts} className="rounded-full border border-[var(--border-soft)] px-4 py-2 text-xs font-semibold text-[var(--text-main)] transition hover:bg-[var(--app-bg)] disabled:opacity-50">
                  {loadingMorePosts ? "Loading..." : "See More"}
                </button>
              </div>
            )}
          </div>

          {selectedPost && (
            <PostModal
              post={selectedPost}
              pageData={pageData}
              isOpen={!!selectedPost}
              onClose={() => setSelectedPost(null)}
            />
          )}
        </div>
      </main>

      {showReportModal && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-options-title"
          onMouseDown={(event) => {
            if (event.currentTarget === event.target) setShowReportModal(false);
          }}
        >
          <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[var(--border-soft)] bg-[var(--card-bg)] shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-[var(--border-soft)] px-4 py-4 sm:px-6 sm:py-5">
              <div>
                <h2
                  id="report-options-title"
                  className="text-base font-black text-[var(--text-main)]"
                >
                  Customize PDF Report
                </h2>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Choose the KPI cards and charts you want to include.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowReportModal(false)}
                className="rounded-lg px-2 py-1 text-lg text-[var(--text-muted)] hover:bg-[var(--app-bg)] hover:text-[var(--text-main)]"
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
                  className="rounded-full border border-[var(--border-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--text-main)] hover:bg-[var(--app-bg)]"
                >
                  Select all
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedReportItems(new Set())}
                  className="rounded-full border border-[var(--border-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--text-muted)] hover:bg-[var(--app-bg)]"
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
                      className="rounded-xl border border-[var(--border-soft)] p-4"
                    >
                      <label className="mb-3 flex cursor-pointer items-center gap-2 text-sm font-black text-[var(--text-main)]">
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
                          className="h-4 w-4 accent-[var(--primary)]"
                        />
                        {group.label}
                      </label>

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {visibleOptions.map((option) => (
                          <label
                            key={option.id}
                            className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-2 text-xs text-[var(--text-main)] hover:bg-[var(--app-bg)]"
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
                              className="h-4 w-4 accent-[var(--primary)]"
                            />
                            {option.label}
                          </label>
                        ))}
                      </div>
                    </section>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col items-stretch justify-between gap-3 border-t border-[var(--border-soft)] px-4 py-4 sm:flex-row sm:items-center sm:px-6">
              <p className="text-xs text-[var(--text-muted)]">
                {selectedAvailableReportItems.length} item
                {selectedAvailableReportItems.length === 1 ? "" : "s"} selected
              </p>
              <div className="grid grid-cols-2 gap-2 sm:flex">
                <button
                  type="button"
                  onClick={() => setShowReportModal(false)}
                  className="w-full rounded-full border border-[var(--border-soft)] px-4 py-2 text-xs font-semibold text-[var(--text-muted)] hover:bg-[var(--app-bg)] sm:w-auto"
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
                  className="w-full rounded-full bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--primary-hover)] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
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
