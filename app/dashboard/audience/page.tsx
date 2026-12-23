"use client";

import { fetchAnalytics } from "@/lib/analytics-request-cache";
export const dynamic = "force-dynamic";
import Sidebar, { useSidebarCollapse } from "@/components/sidebar";
import AudienceSkeleton from "@/components/skeletons/AudienceSkeleton";
import AnalyticsViewTabs from "@/components/analytics-view-tabs";
import TikTokOrganicAnalytics, { useTikTokConnection } from "@/components/tiktok-organic-analytics";
import { useSession } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  CalendarDays,
  ChartNoAxesColumn,
  MapPin,
  TrendingUp,
  UserPlus,
  Users,
  type LucideIcon,
} from "lucide-react";
import { StudioDailyChart } from "@/components/studio-daily-chart";
import { ageColors } from "@/components/studio-overview-tiles";
import { studioCompact } from "@/components/studio-readouts";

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

function AudienceMetric({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: LucideIcon;
  label: string;
  value: number;
  hint: string;
}) {
  return (
    <section className="studio-tile studio-overview-metric studio-analytics-metric">
      <h2>
        <Icon size={16} />
        {label}
      </h2>
      <strong>{value.toLocaleString()}</strong>
      <p className="text-xs text-muted">{hint}</p>
    </section>
  );
}

type BreakdownRow = { name: string; value: number };

function TopCitiesChart({ rows }: { rows: BreakdownRow[] }) {
  const height = Math.max(116, rows.length * 34 + 32);

  return (
    <div className="mt-4 min-w-0" style={{ height }}>
      <ResponsiveContainer
        width="100%"
        height="100%"
        initialDimension={{ width: 540, height }}
      >
        <BarChart
          data={rows}
          layout="vertical"
          margin={{ top: 0, right: 16, bottom: 0, left: 0 }}
        >
          <CartesianGrid horizontal={false} />
          <XAxis
            type="number"
            domain={[0, rows[0]?.value ? "auto" : 1]}
            allowDecimals={false}
            tick={{ fontSize: 11 }}
            tickFormatter={(value: number) => studioCompact.format(value)}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            type="category"
            dataKey="name"
            width="auto"
            interval={0}
            tick={{ fontSize: 11 }}
            tickFormatter={(name: string) =>
              name.length > 20 ? `${name.slice(0, 19)}…` : name
            }
            tickLine={false}
            axisLine={false}
          />
          <Tooltip
            cursor={{ fill: "var(--studio-sunken)" }}
            formatter={(value) => Number(value).toLocaleString()}
          />
          <Bar
            dataKey="value"
            name="Followers"
            fill="var(--studio-accent)"
            radius={[0, 6, 6, 0]}
            maxBarSize={16}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

const formatShare = new Intl.NumberFormat(undefined, {
  style: "percent",
  maximumFractionDigits: 1,
});

function GenderSplit({ rows }: { rows: BreakdownRow[] }) {
  const total = rows.reduce((sum, { value }) => sum + Math.max(0, value), 0);
  const segments = rows.map((row, index) => ({
    ...row,
    share: total > 0 ? Math.max(0, row.value) / total : 0,
    color: ageColors[index % ageColors.length],
  }));

  return (
    <div className="studio-audience-split">
      <div className="studio-audience-split-track" aria-hidden="true">
        {segments.map(({ name, share, color }, index) =>
          share > 0 ? (
            <span
              key={`${name}-${index}`}
              style={{ flexGrow: share, background: color }}
            />
          ) : null,
        )}
      </div>
      <ul className="studio-audience-split-legend" role="list">
        {segments.map(({ name, value, share, color }, index) => (
          <li key={`${name}-${index}`}>
            <span className="studio-audience-split-label">
              <i style={{ background: color }} aria-hidden="true" />
              {name}
            </span>
            <strong>{total > 0 ? formatShare.format(share) : "—"}</strong>
            <span className="text-muted">{value.toLocaleString()}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function AudiencePageContent() {
  const { data: session, status } = useSession();
  const userId = (session?.user as { id?: string } | undefined)?.id;
  const router = useRouter();
  const searchParams = useSearchParams();

  const clientId = searchParams.get("clientId");
  const requestedPlatform = searchParams.get("platform");
  const showTikTok = requestedPlatform === "tiktok";
  const tiktokStatus = useTikTokConnection(clientId);
  const tiktokConnection = tiktokStatus?.connection;
  const requestedStart = searchParams.get("start");
  const requestedEnd = searchParams.get("end");
  const hasRequestedRange = Boolean(requestedStart && requestedEnd &&
    /^\d{4}-\d{2}-\d{2}$/.test(requestedStart) && /^\d{4}-\d{2}-\d{2}$/.test(requestedEnd));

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
  const [sidebarCollapsed, setSidebarCollapsed] = useSidebarCollapse();

  function selectSocialPlatform(next: Platform | "tiktok") {
    if (next !== "tiktok") {
      if (platform !== next) setLoading(true);
      setPlatform(next);
    }
    if (showTikTok || next === "tiktok") {
      const params = new URLSearchParams(searchParams.toString());
      params.set("platform", next);
      router.replace(`/dashboard/audience?${params}`, { scroll: false });
    }
  }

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
  >(hasRequestedRange ? "custom" : "allTime");

  const formatDisplayDate = (dateString: string) => {
    const [year, month, day] = dateString.split("-").map(Number);
    return new Date(year, month - 1, day).toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };
  const [pageData, setPageData] = useState<any>(null);
  const [citiesView, setCitiesView] = useState<"numbers" | "chart">("numbers");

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

    let changingRange = false;
    const loadAudienceData = async () => {
      if (status !== "authenticated" || showTikTok) return;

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
          fetchAnalytics(userId, `/api/meta/page?clientId=${clientId}&platform=${platform}`),
          fetchAnalytics(userId,
            `/api/meta/metrics?clientId=${clientId}&platform=${platform}&start=${appliedStartDate}&end=${appliedEndDate}`,
          ),
          fetchAnalytics(userId,
            `/api/audience-breakdowns?clientId=${clientId}&platform=${platform}`,
          ),
          ...(platform === "instagram"
            ? [
                fetchAnalytics(userId,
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
        if (cancelled) return;

        const growthKey = platform === "instagram" ? "follower_count" : "page_daily_follows";
        const storedRange = datePreset === "allTime"
          ? metricsData.availabilityByMetric?.[growthKey] ?? metricsData
          : null;
        const storedStart = storedRange?.availableFrom;
        const storedEnd = storedRange?.availableTo;
        if (storedStart && storedEnd && (storedStart !== appliedStartDate || storedEnd !== appliedEndDate)) {
          setStartDate(storedStart);
          setEndDate(storedEnd);
          setAppliedStartDate(storedStart);
          setAppliedEndDate(storedEnd);
          changingRange = true;
          return;
        }

        setPageData(pagePayload?.page || null);
        setInstagramPeriodTotals(periodTotals);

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
        if (!cancelled && !changingRange) {
          setLoading(false);
        }
      }
    };

    void loadAudienceData();

    return () => {
      cancelled = true;
    };
  }, [status, clientId, platform, appliedStartDate, appliedEndDate, datePreset, showTikTok, userId]);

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
    pageData?.followers_count ??
    pageData?.fan_count ??
    pageData?.followers ??
    0;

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
    (totalGrowthFromChart / Math.max(1, availableGrowthRows.length)).toFixed(1),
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

  const today = new Date();
  const isCurrentMonth =
    displayedStartDate ===
      formatDateLocal(new Date(today.getFullYear(), today.getMonth(), 1)) &&
    displayedEndDate === formatDateLocal(today);
  const activePreset =
    datePreset === "thisMonth" && !isCurrentMonth ? "custom" : datePreset;
  const viewTabs = (
    <AnalyticsViewTabs
      active="audience"
      platform={showTikTok ? "tiktok" : platform}
      allTime={isAllTime}
      start={displayedStartDate}
      end={displayedEndDate}
    />
  );


  if (!clientId) {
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
              <h1 className="studio-heading">Audience</h1>
              <p className="mt-3 text-sm text-muted">
                Select a workspace from the top bar to view audience data.
              </p>
            </section>
          </div>
        </main>
      </div>
    );
  }

  const dateToolbar = (
    <details className="studio-range-control studio-analytics-range">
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
        <div className="studio-analytics-presets flex flex-wrap gap-1.5">
          <button
            type="button"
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
            aria-pressed={activePreset === "last7"}
            className="studio-secondary min-h-8 px-2.5 py-1 text-xs"
          >
            Last 7 days
          </button>

          <button
            type="button"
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
            }}
            aria-pressed={activePreset === "thisMonth"}
            className="studio-secondary min-h-8 px-2.5 py-1 text-xs"
          >
            This month
          </button>
          <button
            type="button"
            disabled={!showTikTok && !allTimeGrowthCoverage}
            onClick={() => {
              if (showTikTok) {
                setDatePreset("allTime");
                setDateError("");
                return;
              }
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
              if (new Date(startDate) > new Date(endDate)) {
                setDateError("Start date cannot be later than end date.");
                return;
              }
              setDateError("");
              setAppliedStartDate(startDate);
              setAppliedEndDate(endDate);
              setDatePreset("custom");
            }}
            className="studio-primary ml-auto min-h-8 px-3 py-1 text-xs"
          >
            Apply
          </button>
        </div>
      </div>
    </details>
  );

  const ages = ageDistributionData.map(({ ageGroup, value }) => ({
    name: (ageGroup || "Unknown").replace("-", "\u2013"),
    value: Number(value) || 0,
  }));
  const ageTotal = ages.reduce((sum, { value }) => sum + value, 0);
  const genders = genderDistributionData.map(({ gender, value }) => ({
    name:
      gender === "M" ? "Male" : gender === "F" ? "Female" : gender || "Unknown",
    value: Number(value) || 0,
  }));
  const cities = topCitiesData
    .map(({ city, label, value }) => ({
      name: city || label || "Unknown",
      value: Number(value) || 0,
    }))
    .sort((a, b) => b.value - a.value);

  return (
    <div className="flex min-h-screen bg-canvas">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed((prev) => !prev)}
        headerTabs={viewTabs}
        headerActions={dateToolbar}
      />
      <main className="min-w-0 flex-1">
        <div className="studio-page studio-analytics-page">
          <div className="studio-compact-toolbar">
            {viewTabs}
            {dateToolbar}
          </div>
          <header className="studio-analytics-heading">
            <div>
              <h1 className="studio-heading">Audience</h1>
              <p className="mt-1.5 text-sm text-muted">
                {showTikTok ? "TikTok · Organic account" : <>{platformLabel}
                {isAllTime && allTimeGrowthCoverage && " \u00b7 All available data"}
                {" \u00b7 "}
                <time dateTime={displayedStartDate}>
                  {formatDisplayDate(displayedStartDate)}
                </time>
                {" \u2013 "}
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
                  type="button"
                  aria-pressed={!showTikTok && platform === "facebook"}
                  onClick={() => selectSocialPlatform("facebook")}
                >
                  Facebook
                </button>
              )}
              {(availablePlatforms.length === 0 ||
                availablePlatforms.includes("instagram")) && (
                <button
                  type="button"
                  aria-pressed={!showTikTok && platform === "instagram"}
                  onClick={() => selectSocialPlatform("instagram")}
                >
                  Instagram
                </button>
              )}
              {(showTikTok || tiktokConnection?.connected || tiktokConnection?.reconnect) && (
                <button type="button" aria-pressed={showTikTok} onClick={() => selectSocialPlatform("tiktok")}>TikTok</button>
              )}
            </div>
          </header>

          {showTikTok && clientId ? (
            <TikTokOrganicAnalytics clientId={clientId} userId={userId}
              accountVersion={tiktokStatus && (tiktokConnection?.connected ? tiktokConnection.account?.updatedAt ?? null : null)} view="audience"
              start={isAllTime ? undefined : appliedStartDate} end={isAllTime ? undefined : appliedEndDate} />
          ) : status === "loading" || loading ? <AudienceSkeleton contentOnly /> : (
          <>

          {loadError && (
            <p
              role="alert"
              className="studio-analytics-notice bg-accent-wash text-accent-ink"
            >
              {loadError}
            </p>
          )}
          {(platform === "facebook" || instagramDailyMetrics.length === 0) &&
            growthCoverage &&
            (growthCoverage.availableFrom > appliedStartDate ||
              growthCoverage.availableTo < appliedEndDate) && (
              <p className="studio-analytics-notice bg-warning-wash text-warning">
                Stored follower-growth data currently covers{" "}
                {formatDisplayDate(growthCoverage.availableFrom)} to{" "}
                {formatDisplayDate(growthCoverage.availableTo)}. Missing days
                remain blank and are excluded from the daily average.
              </p>
            )}
          {dateError && (
            <p
              role="alert"
              className="studio-analytics-notice bg-accent-wash text-accent-ink"
            >
              {dateError}
            </p>
          )}

          <div className="studio-audience-kpis" aria-label="Audience metrics">
            <AudienceMetric
              icon={Users}
              label={`Total ${audienceConfig.totalFollowersLabel}`}
              value={latestFollowers}
              hint="Current count"
            />
            <AudienceMetric
              icon={UserPlus}
              label="New followers"
              value={totalGrowthFromChart}
              hint="This period"
            />
            <AudienceMetric
              icon={TrendingUp}
              label="Average daily growth"
              value={avgGrowthFromChart}
              hint="Per day"
            />
          </div>

          <section
            className="studio-tile studio-analytics-chart-card studio-audience-growth"
            aria-labelledby="audience-growth-title"
          >
            <header className="studio-overview-card-header">
              <h2 id="audience-growth-title">
                <TrendingUp size={17} />
                {audienceConfig.growthLabel}
              </h2>
            </header>
            {availableGrowthRows.length > 0 ? (
              <StudioDailyChart
                data={followerGrowthData}
                dataKey="daily_growth"
                label="New Followers"
                formatTick={formatChartDate}
                formatDate={formatDisplayDate}
              />
            ) : (
              <p className="studio-analytics-chart-empty">
                No follower growth data in this range.
              </p>
            )}
          </section>

          {platform === "instagram" && (
            <section
              className="studio-audience-demographics"
              aria-labelledby="audience-demographics-heading"
            >
              <header>
                <h2
                  id="audience-demographics-heading"
                  className="text-sm font-semibold"
                >
                  Current audience demographics
                </h2>
                {latestAudienceDate && (
                  <p className="mt-1 text-xs text-muted">
                    As of {formatDisplayDate(latestAudienceDate.split("T")[0])}
                  </p>
                )}
              </header>
              <div className="studio-audience-breakdowns">
                <section
                  className="studio-tile studio-audience-breakdown"
                  aria-labelledby="audience-age-heading"
                >
                  <header className="studio-overview-card-header">
                    <h3 id="audience-age-heading">
                      <ChartNoAxesColumn size={17} />
                      Age distribution
                    </h3>
                  </header>
                  {ages.length > 0 ? (
                    <div className="studio-demographics">
                      {ageTotal > 0 && (
                        <div className="studio-donut">
                          <ResponsiveContainer
                            width="100%"
                            height="100%"
                            initialDimension={{ width: 140, height: 140 }}
                          >
                            <PieChart>
                              <Tooltip />
                              <Pie
                                data={ages}
                                dataKey="value"
                                innerRadius="68%"
                                outerRadius="99%"
                                stroke="var(--studio-tile)"
                                strokeWidth={2}
                                isAnimationActive={false}
                              >
                                {ages.map(({ name }, index) => (
                                  <Cell
                                    key={`${name}-${index}`}
                                    fill={ageColors[index % ageColors.length]}
                                  />
                                ))}
                              </Pie>
                            </PieChart>
                          </ResponsiveContainer>
                        </div>
                      )}
                      <ul>
                        {ages.map(({ name, value }, index) => (
                          <li key={`${name}-${index}`}>
                            <i
                              style={{
                                background: ageColors[index % ageColors.length],
                              }}
                              aria-hidden="true"
                            />
                            <span>
                              {name} &middot; {value.toLocaleString()}
                              {ageTotal > 0 &&
                                ` (${Math.round((value / ageTotal) * 100)}%)`}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : (
                    <p className="studio-audience-breakdown-empty">
                      {breakdownMessage || "No age data available yet."}
                    </p>
                  )}
                </section>

                <section
                  className="studio-tile studio-audience-breakdown"
                  aria-labelledby="audience-gender-heading"
                >
                  <header className="studio-overview-card-header">
                    <h3 id="audience-gender-heading">
                      <Users size={17} />
                      Gender distribution
                    </h3>
                  </header>
                  {genders.length > 0 ? (
                    <GenderSplit rows={genders} />
                  ) : (
                    <p className="studio-audience-breakdown-empty">
                      {breakdownMessage || "No gender data available yet."}
                    </p>
                  )}
                </section>
              </div>

              <section
                className="studio-tile studio-audience-breakdown"
                aria-labelledby="audience-cities-heading"
              >
                <header className="studio-overview-card-header">
                  <h3 id="audience-cities-heading">
                    <MapPin size={17} />
                    Top cities
                  </h3>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                    {latestCityDate && (
                      <p className="text-xs text-muted">
                        As of {formatDisplayDate(latestCityDate.split("T")[0])}
                      </p>
                    )}
                    {cities.length > 0 && (
                      <div
                        className="studio-segments"
                        role="group"
                        aria-label="Top cities view"
                      >
                        <button
                          type="button"
                          aria-pressed={citiesView === "numbers"}
                          aria-controls="audience-cities-view"
                          onClick={() => setCitiesView("numbers")}
                        >
                          Numbers
                        </button>
                        <button
                          type="button"
                          aria-pressed={citiesView === "chart"}
                          aria-controls="audience-cities-view"
                          onClick={() => setCitiesView("chart")}
                        >
                          Chart
                        </button>
                      </div>
                    )}
                  </div>
                </header>
                {cities.length > 0 ? (
                  <div id="audience-cities-view">
                    {citiesView === "chart" ? (
                      <TopCitiesChart rows={cities} />
                    ) : (
                      <ol className="studio-audience-city-list" role="list">
                        {cities.map(({ name, value }, index) => (
                          <li key={`${name}-${index}`}>
                            <span
                              className="studio-audience-city-rank"
                              aria-hidden="true"
                            >
                              {index + 1}
                            </span>
                            <span>{name}</span>
                            <strong>{value.toLocaleString()}</strong>
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>
                ) : (
                  <p className="studio-audience-breakdown-empty">
                    {breakdownMessage ||
                      "No city breakdown data available yet."}
                  </p>
                )}
              </section>
            </section>
          )}
          </>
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
