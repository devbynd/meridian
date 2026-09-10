"use client";
export const dynamic = "force-dynamic";
import Sidebar from "@/components/sidebar";
import AudienceSkeleton from "@/components/skeletons/AudienceSkeleton";
import AnalyticsViewTabs from "@/components/analytics-view-tabs";
import { useSession } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import {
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
type MetricDatum = {
  date?: string;
  [key: string]: string | number | null | undefined;
};
type AudienceDatum = {
  city?: string;
  label?: string;
  ageGroup?: string;
  gender?: string;
  value?: string | number | null;
};
type MetricCoverage = {
  availableFrom: string;
  availableTo: string;
  points: number;
};

function AudiencePageContent() {
  const { status } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();

  const clientId = searchParams.get("clientId");
  const requestedPlatform = searchParams.get("platform");
  const requestedStart = searchParams.get("start");
  const requestedEnd = searchParams.get("end");

  const [chartData, setChartData] = useState<MetricDatum[]>([]);
  const [coverageByMetric, setCoverageByMetric] = useState<
    Record<string, MetricCoverage>
  >({});
  const [availabilityByMetric, setAvailabilityByMetric] = useState<
    Record<string, MetricCoverage>
  >({});
  const [ageGenderData, setAgeGenderData] = useState<AudienceDatum[]>([]);
  const [topCitiesData, setTopCitiesData] = useState<AudienceDatum[]>([]);
  const [breakdownMessage, setBreakdownMessage] = useState("");
  const [latestAudienceDate, setLatestAudienceDate] = useState<string | null>(
    null,
  );
  const [latestCityDate, setLatestCityDate] = useState<string | null>(null);
  const [loadError, setLoadError] = useState("");
  const [dateError, setDateError] = useState("");
  const [instagramPeriodTotals, setInstagramPeriodTotals] = useState<any>(null);

  const [loading, setLoading] = useState(true);
  const [platform, setPlatform] = useState<Platform>(
    requestedPlatform === "instagram" ? "instagram" : "facebook",
  );
  const [availablePlatforms, setAvailablePlatforms] = useState<Platform[]>([]);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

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

  const [startDate, setStartDate] = useState(
    requestedStart && /^\d{4}-\d{2}-\d{2}$/.test(requestedStart)
      ? requestedStart
      : formatDateLocal(
          new Date(new Date().getFullYear(), new Date().getMonth(), 1),
        ),
  );
  const [endDate, setEndDate] = useState(
    requestedEnd && /^\d{4}-\d{2}-\d{2}$/.test(requestedEnd)
      ? requestedEnd
      : formatDateLocal(new Date()),
  );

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
    const [year, month, day] = dateString.split("-").map(Number);
    return new Date(year, month - 1, day).toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };
  const [pageData, setPageData] = useState<any>(null);

  const formatChartDate = (dateString: string) => {
    const [year, month, day] = dateString.split("-").map(Number);
    return new Date(year, month - 1, day).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });
  };

  useEffect(() => {
    if (status === "unauthenticated") router.push("/login");
  }, [status, router]);

  useEffect(() => {
    let cancelled = false;

    const loadAudienceData = async () => {
      if (status !== "authenticated") return;

      if (!clientId) {
        setLoading(false);
        return;
      }

      setLoading(true);
      setLoadError("");
      setAvailabilityByMetric({});

      if (new Date(appliedStartDate) > new Date(appliedEndDate)) {
        setChartData([]);
        setDateError("Start date cannot be later than end date.");
        setLoading(false);
        return;
      }

      try {
        const responses = await Promise.all([
          fetch(`/api/meta/page?clientId=${clientId}&platform=${platform}`),
          fetch(
            `/api/meta/metrics?clientId=${clientId}&platform=${platform}&start=${appliedStartDate}&end=${appliedEndDate}`,
          ),
          fetch(
            `/api/audience-breakdowns?clientId=${clientId}&platform=${platform}`,
          ),
          ...(platform === "instagram"
            ? [
                fetch(
                  `/api/meta/instagram-period-totals?clientId=${clientId}&start=${appliedStartDate}&end=${appliedEndDate}`,
                ),
              ]
            : []),
        ]);
        const [pageRes, metricsRes, breakdownRes, periodTotalsRes] = responses;

        const parseResponse = async (response: Response) => {
          const text = await response.text();
          let data: any;
          try {
            data = text ? JSON.parse(text) : {};
          } catch {
            throw new Error("The server returned an invalid response.");
          }
          if (!response.ok) {
            throw new Error(data?.error || "Failed to load audience data.");
          }
          return data;
        };

        const [pagePayload, metricsData, breakdownData, periodTotals] =
          await Promise.all([
          parseResponse(pageRes),
          parseResponse(metricsRes),
          parseResponse(breakdownRes),
          periodTotalsRes
            ? parseResponse(periodTotalsRes).catch(() => null)
            : Promise.resolve(null),
        ]);
        setPageData(pagePayload?.page || null);
        setInstagramPeriodTotals(periodTotals);

        if (cancelled) return;

        setAvailablePlatforms((prev) =>
          pagePayload?.availablePlatforms?.length
            ? pagePayload.availablePlatforms.filter(
                (value: string): value is Platform =>
                  value === "facebook" || value === "instagram",
              )
            : prev,
        );

        const sorted = [...(metricsData.metrics || [])].sort(
          (a: MetricDatum, b: MetricDatum) =>
            new Date(String(a.date || "")).getTime() -
            new Date(String(b.date || "")).getTime(),
        );

        setChartData(sorted);
        setCoverageByMetric(metricsData.coverageByMetric || {});
        setAvailabilityByMetric(metricsData.availabilityByMetric || {});
        setAgeGenderData(breakdownData.ageGenderBreakdown || []);
        setTopCitiesData(breakdownData.topCities || []);
        setBreakdownMessage(breakdownData.message || "");
        setLatestAudienceDate(breakdownData.latestAudienceDate || null);
        setLatestCityDate(breakdownData.latestCityDate || null);
      } catch (error) {
        if (cancelled) return;

        setChartData([]);
        setCoverageByMetric({});
        setAvailabilityByMetric({});
        setAgeGenderData([]);
        setTopCitiesData([]);
        setBreakdownMessage("Failed to load audience breakdown data.");
        setLatestAudienceDate(null);
        setLatestCityDate(null);
        setInstagramPeriodTotals(null);
        setLoadError(
          error instanceof Error
            ? error.message
            : "Failed to load audience data.",
        );
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void loadAudienceData();

    return () => {
      cancelled = true;
    };
  }, [status, clientId, platform, appliedStartDate, appliedEndDate]);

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
    setAgeGenderData([]);
    setTopCitiesData([]);
  }, [platform]);

  const audienceConfig = useMemo(() => {
    if (platform === "instagram") {
      return {
        growthKey: "follower_count",
        totalFollowersLabel: "Followers",
        growthLabel: "Daily New Followers",
      };
    }

    return {
      growthKey: "page_daily_follows",
      totalFollowersLabel: "Followers",
      growthLabel: "Daily New Followers",
    };
  }, [platform]);

  const currentFollowers =
    pageData?.followers_count ?? pageData?.fan_count ?? pageData?.followers ?? 0;

  const latestFollowers =
    currentFollowers !== null && currentFollowers !== undefined
      ? Math.max(0, Number(currentFollowers) || 0)
      : 0;

  const instagramDailyMetrics = Array.isArray(
    instagramPeriodTotals?.dailyMetrics,
  )
    ? instagramPeriodTotals.dailyMetrics
    : [];
  const effectiveFollowerData =
    platform === "instagram" && instagramDailyMetrics.length > 0
      ? instagramDailyMetrics
      : chartData;

  const followerGrowthData = Array.isArray(effectiveFollowerData)
    ? effectiveFollowerData.map((d) => ({
        ...d,
        daily_growth:
          d[audienceConfig.growthKey] !== undefined &&
          d[audienceConfig.growthKey] !== null
            ? Math.max(0, Number(d[audienceConfig.growthKey]) || 0)
            : null,
      }))
    : [];

  const availableGrowthRows = followerGrowthData.filter(
    (row) => row.daily_growth !== null,
  );

  const totalGrowthFromChart = availableGrowthRows.reduce(
    (sum, d) => sum + Number(d.daily_growth || 0),
    0,
  );

  const avgGrowthFromChart = Number(
    (
      totalGrowthFromChart / Math.max(1, availableGrowthRows.length)
    ).toFixed(1),
  );

  const growthCoverage = coverageByMetric[audienceConfig.growthKey] || null;
  const allTimeGrowthCoverage =
    availabilityByMetric[audienceConfig.growthKey] || null;
  const isAllTime = datePreset === "allTime";
  const displayedStartDate =
    isAllTime && allTimeGrowthCoverage
      ? allTimeGrowthCoverage.availableFrom
      : appliedStartDate;
  const displayedEndDate =
    isAllTime && allTimeGrowthCoverage
      ? allTimeGrowthCoverage.availableTo
      : appliedEndDate;
  const platformLabel = platform === "instagram" ? "Instagram" : "Facebook";

  const combinedAgeGenderData = ageGenderData.filter(
    (item: any) => item.ageGroup !== "ALL" && item.gender !== "ALL",
  );
  const ageOnlyData = ageGenderData.filter(
    (item: any) => item.ageGroup !== "ALL" && item.gender === "ALL",
  );
  const genderOnlyData = ageGenderData.filter(
    (item: any) => item.ageGroup === "ALL" && item.gender !== "ALL",
  );
  const ageDistributionData =
    ageOnlyData.length > 0
      ? ageOnlyData
      : Object.values(
          combinedAgeGenderData.reduce(
            (grouped: Record<string, AudienceDatum>, item: any) => {
              const ageGroup = String(item.ageGroup || "Unknown");
              const current = Number(grouped[ageGroup]?.value || 0);
              grouped[ageGroup] = {
                ageGroup,
                value: current + Number(item.value || 0),
              } as AudienceDatum;
              return grouped;
            },
            {},
          ),
        );
  const genderDistributionData =
    genderOnlyData.length > 0
      ? genderOnlyData
      : Object.values(
          combinedAgeGenderData.reduce(
            (grouped: Record<string, AudienceDatum>, item: any) => {
              const gender = String(item.gender || "Unknown");
              const current = Number(grouped[gender]?.value || 0);
              grouped[gender] = {
                gender,
                value: current + Number(item.value || 0),
              } as AudienceDatum;
              return grouped;
            },
            {},
          ),
        );

  if (status === "loading" || loading) {
    return <AudienceSkeleton />;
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
            <h2 className="text-lg font-black text-[var(--text-main)] mb-2">
              No client selected
            </h2>
            <p className="text-sm text-[var(--text-muted)]">
              Select a client from the sidebar to view audience data.
            </p>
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
        className={`min-w-0 flex-1 transition-all duration-300 ml-0 ${
          sidebarCollapsed ? "min-[1201px]:ml-20" : "min-[1201px]:ml-56"
        }`}
      >
        <div className="p-4 sm:p-6">
          <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <h1 className="text-lg font-black text-[var(--text-main)]">
                Dashboard /{" "}
                <span className="text-[var(--text-muted)] font-normal">
                  Audience
                </span>
              </h1>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Audience growth and follower trends
              </p>
            </div>

            <div className="flex items-center gap-2">
              {(availablePlatforms.length === 0 ||
                availablePlatforms.includes("facebook")) && (
                <button
                  onClick={() => setPlatform("facebook")}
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
                  onClick={() => setPlatform("instagram")}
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
            active="audience"
            platform={platform}
            start={displayedStartDate}
            end={displayedEndDate}
          />
          <p className="text-sm text-[var(--text-muted)] mb-4">
            {isAllTime && allTimeGrowthCoverage ? (
              <>
                Showing all available {platformLabel} follower-growth data from{" "}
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
                Showing audience data from{" "}
                <span className="font-semibold text-[var(--text-main)]">
                  {formatDisplayDate(displayedStartDate)}
                </span>{" "}
                to{" "}
                <span className="font-semibold text-[var(--text-main)]">
                  {formatDisplayDate(displayedEndDate)}
                </span>
              </>
            )}
          </p>
          {loadError && (
            <div className="mb-4 rounded-lg border border-red-100 bg-red-50 px-4 py-2.5">
              <p className="text-xs text-red-700">{loadError}</p>
            </div>
          )}
          {(platform === "facebook" || instagramDailyMetrics.length === 0) &&
            growthCoverage &&
            (growthCoverage.availableFrom > appliedStartDate ||
              growthCoverage.availableTo < appliedEndDate) && (
              <div className="mb-4 rounded-lg border border-amber-100 bg-amber-50 px-4 py-2.5">
                <p className="text-xs text-amber-800">
                  Stored follower-growth data currently covers{" "}
                  {formatDisplayDate(growthCoverage.availableFrom)} to{" "}
                  {formatDisplayDate(growthCoverage.availableTo)}. Missing days
                  remain blank and are excluded from the daily average.
                </p>
              </div>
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
              <span className="text-xs text-[var(--text-muted)]">to</span>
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

            <div className="flex flex-wrap gap-2 ml-0 lg:ml-auto">
              <button
                onClick={() => {
                  const end = new Date();
                  const start = new Date();
                  start.setDate(start.getDate() - 6);
                  const startValue = formatDateLocal(start);
                  const endValue = formatDateLocal(end);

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
                  const end = new Date();
                  const start = new Date();
                  start.setDate(start.getDate() - 29);
                  const startValue = formatDateLocal(start);
                  const endValue = formatDateLocal(end);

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
                disabled={!allTimeGrowthCoverage}
                onClick={() => {
                  if (!allTimeGrowthCoverage) return;
                  const { availableFrom: startValue, availableTo: endValue } =
                    allTimeGrowthCoverage;

                  setStartDate(startValue);
                  setEndDate(endValue);
                  setAppliedStartDate(startValue);
                  setAppliedEndDate(endValue);
                  setDatePreset("allTime");
                  setDateError("");
                }}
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
                  if (new Date(startDate) > new Date(endDate)) {
                    setDateError("Start date cannot be later than end date.");
                    return;
                  }
                  setDateError("");
                  setAppliedStartDate(startDate);
                  setAppliedEndDate(endDate);
                  setDatePreset("custom");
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

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 mb-6">
            <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)] mb-1">
                Total {audienceConfig.totalFollowersLabel}
              </p>
              <p className="text-2xl font-black text-[var(--text-main)]">
                {latestFollowers.toLocaleString()}
              </p>
              <p className="text-xs text-[var(--text-muted)] mt-1">
                Current count
              </p>
            </div>

            <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)] mb-1">
                New Followers
              </p>
              <p className="text-2xl font-black text-[var(--text-main)]">
                {totalGrowthFromChart.toLocaleString()}
              </p>
              <p className="text-xs text-[var(--text-muted)] mt-1">
                This period
              </p>
            </div>

            <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)] mb-1">
                Avg Daily Growth
              </p>
              <p className="text-2xl font-black text-[var(--text-main)]">
                {avgGrowthFromChart.toLocaleString()}
              </p>
              <p className="text-xs text-[var(--text-muted)] mt-1">Per day</p>
            </div>
          </div>

          <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-5 mb-6">
            <h3 className="text-sm font-black text-[var(--text-main)] mb-1">
              {audienceConfig.growthLabel}
            </h3>
            <p className="text-xs text-[var(--text-muted)] mb-4">
              Daily growth over the selected period
            </p>

            {availableGrowthRows.length > 0 ? (
              <div className="h-[220px] min-w-0 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={followerGrowthData}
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
                    <Tooltip />
                    <Legend
                      wrapperStyle={{
                        width: "100%",
                        fontSize: "11px",
                      }}
                    />
                    <Bar
                      dataKey="daily_growth"
                      fill="#FF5851"
                      name="New Followers"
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

          {platform === "instagram" && (
            <div className="space-y-4">
              <p className="text-xs text-[var(--text-muted)]">
                Current audience demographics
                {latestAudienceDate
                  ? ` as of ${formatDisplayDate(latestAudienceDate.split("T")[0])}`
                  : ""}
              </p>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-5">
                  <h3 className="text-sm font-black text-[var(--text-main)] mb-1">
                    Age Distribution
                  </h3>
                  <p className="text-xs text-[var(--text-muted)] mb-4">
                    Current followers by age group
                  </p>
                  {ageDistributionData.length > 0 ? (
                    <div className="h-[220px] min-w-0 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={ageDistributionData}
                          margin={{ top: 4, right: 4, left: -8, bottom: 8 }}
                        >
                          <CartesianGrid
                            strokeDasharray="3 3"
                            stroke="#f0f0f0"
                          />
                          <XAxis dataKey="ageGroup" tick={{ fontSize: 10 }} />
                          <YAxis tick={{ fontSize: 10 }} />
                          <Tooltip />
                          <Bar dataKey="value" fill="#A882DD" name="Audience" />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <div className="h-48 flex items-center justify-center bg-[var(--app-bg)] rounded-lg">
                      <p className="text-xs text-[var(--text-muted)]">
                        {breakdownMessage || "No age data available yet"}
                      </p>
                    </div>
                  )}
                </div>

                <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-5">
                  <h3 className="text-sm font-black text-[var(--text-main)] mb-1">
                    Gender Distribution
                  </h3>
                  <p className="text-xs text-[var(--text-muted)] mb-4">
                    Current followers by gender
                  </p>
                  {genderDistributionData.length > 0 ? (
                    <div className="h-[220px] min-w-0 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={genderDistributionData}
                          margin={{ top: 4, right: 4, left: -8, bottom: 8 }}
                        >
                          <CartesianGrid
                            strokeDasharray="3 3"
                            stroke="#f0f0f0"
                          />
                          <XAxis
                            dataKey="gender"
                            tick={{ fontSize: 10 }}
                            tickFormatter={(value: string) =>
                              value === "M"
                                ? "Male"
                                : value === "F"
                                  ? "Female"
                                  : value
                            }
                          />
                          <YAxis tick={{ fontSize: 10 }} />
                          <Tooltip
                            labelFormatter={(value) =>
                              value === "M"
                                ? "Male"
                                : value === "F"
                                  ? "Female"
                                  : String(value)
                            }
                          />
                          <Bar dataKey="value" fill="#FF5851" name="Audience" />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <div className="h-48 flex items-center justify-center bg-[var(--app-bg)] rounded-lg">
                      <p className="text-xs text-[var(--text-muted)]">
                        {breakdownMessage || "No gender data available yet"}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-5">
                <h3 className="text-sm font-black text-[var(--text-main)] mb-1">
                  Top Cities
                </h3>
                <p className="text-xs text-[var(--text-muted)] mb-4">
                  Where your current audience is located
                  {latestCityDate
                    ? ` as of ${formatDisplayDate(latestCityDate.split("T")[0])}`
                    : ""}
                </p>

                {topCitiesData.length > 0 ? (
                  <div className="h-[260px] min-w-0 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={topCitiesData}
                        layout="vertical"
                        margin={{ top: 4, right: 8, bottom: 4, left: 4 }}
                      >
                        <CartesianGrid
                          strokeDasharray="3 3"
                          stroke="#f0f0f0"
                        />
                        <XAxis type="number" tick={{ fontSize: 10 }} />
                        <YAxis
                          dataKey="city"
                          type="category"
                          tick={{ fontSize: 10 }}
                          width={88}
                        />
                        <Tooltip />
                        <Bar dataKey="value" fill="#A882DD" name="Audience" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="h-48 flex items-center justify-center bg-[var(--app-bg)] rounded-lg">
                    <p className="text-xs text-[var(--text-muted)] text-center max-w-sm">
                      {breakdownMessage ||
                        "No city breakdown data available yet"}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
export default function AudiencePage() {
  return (
    <Suspense fallback={<AudienceSkeleton />}>
      <AudiencePageContent />
    </Suspense>
  );
}
