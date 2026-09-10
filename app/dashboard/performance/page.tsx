"use client";
import PerformanceSkeleton from "@/components/skeletons/PerformanceSkeleton";
import Sidebar from "@/components/sidebar";
import AnalyticsViewTabs from "@/components/analytics-view-tabs";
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

type Platform = "facebook" | "instagram";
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
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [dataVersion, setDataVersion] = useState(0);

  const [loading, setLoading] = useState(true);
  const [platform, setPlatform] = useState<Platform>(initialPlatform);
  const [availablePlatforms, setAvailablePlatforms] = useState<Platform[]>([]);
  const [startDate, setStartDate] = useState(initialStartDate);
  const [endDate, setEndDate] = useState(initialEndDate);
  const [appliedStartDate, setAppliedStartDate] = useState(startDate);
  const [appliedEndDate, setAppliedEndDate] = useState(endDate);

  const [datePreset, setDatePreset] = useState<
    "last7" | "last30" | "thisMonth" | "allTime" | "custom"
  >("thisMonth");

  const presetButtonClass = (preset: typeof datePreset) =>
    `px-3 py-1.5 rounded-full text-xs font-semibold transition ${
      datePreset === preset
        ? "bg-[var(--primary)] text-white border border-[var(--primary)]"
        : "border border-[var(--border-soft)] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--card-bg)]"
    }`;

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
    nextPlatform = platform,
    nextStart = appliedStartDate,
    nextEnd = appliedEndDate,
  }: {
    nextPlatform?: Platform;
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
    if (status !== "authenticated" || !clientId) return;

    setLoading(true);
    setLoadError("");
    setEarliestAvailableDate(null);
    setLatestAvailableDate(null);
    setAvailabilityByMetric({});

    const requests: Promise<Response>[] = [
      fetch(`/api/meta/page?clientId=${clientId}&platform=${platform}`),

      fetch(
        `/api/meta/metrics?clientId=${clientId}&platform=${platform}&start=${appliedStartDate}&end=${appliedEndDate}`,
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
        const [pageRes, metricsData, periodTotals] = payloads;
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
        setChartData([]);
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
  }, [
    status,
    clientId,
    platform,
    appliedStartDate,
    appliedEndDate,
    dataVersion,
  ]);

  useEffect(() => {
    if (
      availablePlatforms.length > 0 &&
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
  }, [availablePlatforms, platform]);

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

  const hasReachData = effectiveChartData.some(
    (d: Record<string, unknown>) =>
      metricConfig.reachKeys.some(
        (key) => d[key] !== undefined && d[key] !== null,
      ),
  );
  const totalReach = effectiveChartData.reduce(
    (sum: number, d: Record<string, unknown>) => {
      const value = metricConfig.reachKeys
        .map((key) => d[key])
        .find((item) => item !== undefined && item !== null);
      return sum + Number(value || 0);
    },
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
  const periodReach =
    platform === "instagram"
      ? instagramPeriodTotals
        ? Number(instagramPeriodTotals.reach || 0)
        : null
      : hasReachData
        ? totalReach
        : null;
  const engagementRateDenominator =
    platform === "instagram" ? periodReach : periodViews;
  const engagementRateDenominatorLabel =
    platform === "instagram" ? metricConfig.reachLabel : metricConfig.viewsLabel;
  const engagementRate =
    engagementRateDenominator !== null &&
    periodEngagements !== null &&
    engagementRateDenominator > 0
      ? ((periodEngagements / engagementRateDenominator) * 100).toFixed(2)
      : engagementRateDenominator === 0
        ? "0.00"
        : null;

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

  if (status === "loading" || loading) {
    return <PerformanceSkeleton />;
  }

  if (!clientId) {
    return (
      <div className="flex min-h-screen bg-[var(--app-bg)]">
        <Sidebar
          collapsed={sidebarCollapsed}
          onToggle={() => setSidebarCollapsed((prev) => !prev)}
        />

        <main
          className={`min-w-0 flex-1 transition-all duration-300 ml-0 ${
            sidebarCollapsed ? "min-[1201px]:ml-20" : "min-[1201px]:ml-56"
          }`}
        >
          <div className="p-4 sm:p-6">
            <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-8 text-center">
              <h2 className="text-lg font-black text-[var(--text-main)] mb-2">
                No client selected
              </h2>
              <p className="text-sm text-[var(--text-muted)]">
                Select a client from the sidebar to view performance data.
              </p>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-[var(--app-bg)]">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed((prev) => !prev)}
      />

      <main
        className={`flex-1 transition-all duration-300 ml-0 ${
          sidebarCollapsed ? "min-[1201px]:ml-20" : "min-[1201px]:ml-56"
        }`}
      >
        <div className="p-4 sm:p-6">
          <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <h1 className="text-lg font-black text-[var(--text-main)]">
                Dashboard /{" "}
                <span className="text-[var(--text-muted)] font-normal">
                  Performance
                </span>
              </h1>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Track your page performance over time
              </p>
            </div>

            <div className="flex items-center gap-2">
              {(availablePlatforms.length === 0 ||
                availablePlatforms.includes("facebook")) && (
                <button
                  onClick={() => {
                    setPlatform("facebook");
                    updatePerformanceUrl({ nextPlatform: "facebook" });
                  }}
                  className={`px-4 py-1.5 rounded-full text-xs font-semibold transition ${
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
                  onClick={() => {
                    setPlatform("instagram");
                    updatePerformanceUrl({ nextPlatform: "instagram" });
                  }}
                  className={`px-4 py-1.5 rounded-full text-xs font-semibold transition ${
                    platform === "instagram"
                      ? "bg-[var(--primary)] text-white border border-[var(--primary)]"
                      : "border border-[var(--border-soft)] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--card-bg)]"
                  }`}
                >
                  Instagram
                </button>
              )}
            </div>
          </div>
          <AnalyticsViewTabs
            active="performance"
            platform={platform}
            start={displayedStartDate}
            end={displayedEndDate}
          />
          <p className="text-sm text-[var(--text-muted)] mb-4">
            {isAllTime && allTimePerformanceCoverage ? (
              <>
                Showing all available {platformLabel} performance from{" "}
                <span className="font-semibold text-[var(--text-main)]">
                  {formatDisplayDate(displayedStartDate)}
                </span>{" "}
                to{" "}
                <span className="font-semibold text-[var(--text-main)]">
                  {formatDisplayDate(displayedEndDate)}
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
          {loadError && (
            <div className="mb-4 rounded-lg border border-red-100 bg-red-50 px-4 py-2.5">
              <p className="text-xs text-red-700">{loadError}</p>
            </div>
          )}
          {isAllTime && allTimePerformanceCoverage ? (
            <div className="mb-4 rounded-lg border border-amber-100 bg-amber-50 px-4 py-2.5">
              <p className="text-xs text-amber-800">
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
              <div className="mb-4 rounded-lg border border-amber-100 bg-amber-50 px-4 py-2.5">
                <p className="text-xs text-amber-800">
                  Stored {platform} chart data currently covers{" "}
                  {formatDisplayDate(primaryCoverage.availableFrom)} to{" "}
                  {formatDisplayDate(primaryCoverage.availableTo)}. Missing days
                  remain blank rather than being counted as zero.
                </p>
              </div>
            )
          )}
          <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm px-5 py-3 mb-6 flex flex-col gap-4 lg:flex-row lg:items-center">
            <p className="text-xs font-semibold text-[var(--text-main)]">
              Date Range:
            </p>
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setDatePreset("custom");
                }}
                className="border border-[var(--border-soft)] bg-[var(--app-bg)] text-[var(--text-main)] rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
              />
              <span className="text-xs text-[var(--text-muted)]">to</span>{" "}
              <input
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setDatePreset("custom");
                }}
                className="border border-[var(--border-soft)] bg-[var(--app-bg)] text-[var(--text-main)] rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
              />
            </div>

            <div className="flex flex-wrap gap-2 lg:ml-auto">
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
                  updatePerformanceUrl({
                    nextStart: startValue,
                    nextEnd: endValue,
                  });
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
                  updatePerformanceUrl({
                    nextStart: startValue,
                    nextEnd: endValue,
                  });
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
                  updatePerformanceUrl({
                    nextStart: startValue,
                    nextEnd: endValue,
                  });
                }}
                className={presetButtonClass("thisMonth")}
              >
                This month
              </button>

              <button
                disabled={
                  syncing ||
                  (platform === "instagram" &&
                    !allTimePerformanceCoverage)
                }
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
                  updatePerformanceUrl({
                    nextStart: startDate,
                    nextEnd: endDate,
                  });
                }}
                className="px-4 py-1.5 rounded-full text-xs font-semibold bg-[var(--primary)] text-white hover:bg-[var(--primary-hover)] transition"
              >
                Apply
              </button>
            </div>
          </div>

          {dateError && (
            <p className="-mt-4 mb-6 text-xs text-red-600">{dateError}</p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
            <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)] mb-1">
                Total {metricConfig.engagementLabel}
              </p>
              <p className="text-2xl font-black text-[var(--text-main)]">
                {periodEngagements === null
                  ? "N/A"
                  : periodEngagements.toLocaleString()}
              </p>
              <p className="text-xs text-[var(--text-muted)] mt-1">
                This period
              </p>
            </div>

            <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)] mb-1">
                Total {metricConfig.viewsLabel}
              </p>
              <p className="text-2xl font-black text-[var(--text-main)]">
                {periodViews === null ? "N/A" : periodViews.toLocaleString()}
              </p>
              <p className="text-xs text-[var(--text-muted)] mt-1">
                This period
              </p>
            </div>

            <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)] mb-1">
                {metricConfig.followsLabel}
              </p>
              <p className="text-2xl font-black text-[var(--text-main)]">
                {totalFollows.toLocaleString()}
              </p>
              <p className="text-xs text-[var(--text-muted)] mt-1">
                This period
              </p>
            </div>

            <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)] mb-1">
                Engagement Rate
              </p>
              <p className="text-2xl font-black text-[var(--text-main)]">
                {engagementRate === null
                  ? "Not available"
                  : `${engagementRate}%`}
              </p>
              <p className="text-xs text-[var(--text-muted)] mt-1">
                {metricConfig.engagementLabel} divided by{" "}
                {engagementRateDenominatorLabel.toLowerCase()}
              </p>
            </div>
          </div>

          <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-5 mb-6">
            <h3 className="text-sm font-black text-[var(--text-main)] mb-1">
              Daily {metricConfig.engagementLabel}
            </h3>
            <p className="text-xs text-[var(--text-muted)] mb-4">
              Daily performance trend for the selected range
            </p>

            {effectiveChartData.some(
              (row: Record<string, unknown>) =>
                row[metricConfig.engagementKey] !== undefined &&
                row[metricConfig.engagementKey] !== null,
            ) ? (
              <div className="min-w-0 h-[220px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={effectiveChartData}
                    margin={{ top: 4, right: 4, left: -8, bottom: 8 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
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
                    <Legend
                      wrapperStyle={{
                        width: "100%",
                        fontSize: "11px",
                      }}
                    />
                    <Bar
                      dataKey={metricConfig.engagementKey}
                      fill="#FF5851"
                      name={metricConfig.engagementLabel}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-48 flex items-center justify-center bg-[var(--app-bg)] rounded-lg">
                <p className="text-xs text-[var(--text-muted)]">No data yet</p>
              </div>
            )}
          </div>

          <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-5 mb-6">
            <h3 className="text-sm font-black text-[var(--text-main)] mb-1">
              Daily {metricConfig.viewsLabel}
            </h3>
            <p className="text-xs text-[var(--text-muted)] mb-4">
              Daily trend for the selected range
            </p>

            {effectiveChartData.some(
              (row: Record<string, unknown>) =>
                row[metricConfig.viewsKey] !== undefined &&
                row[metricConfig.viewsKey] !== null,
            ) ? (
              <div className="min-w-0 h-[220px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={effectiveChartData}
                    margin={{ top: 4, right: 4, left: -8, bottom: 8 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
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
                    <Legend
                      wrapperStyle={{
                        width: "100%",
                        fontSize: "11px",
                      }}
                    />
                    <Line
                      type="linear"
                      dataKey={metricConfig.viewsKey}
                      stroke="#A882DD"
                      strokeWidth={2}
                      dot={false}
                      connectNulls={false}
                      name={metricConfig.viewsLabel}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-48 flex items-center justify-center bg-[var(--app-bg)] rounded-lg">
                <p className="text-xs text-[var(--text-muted)]">No data yet</p>
              </div>
            )}
          </div>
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
