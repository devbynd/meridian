"use client";
export const dynamic = "force-dynamic";
import Sidebar from "@/components/sidebar";
import AudienceSkeleton from "@/components/skeletons/AudienceSkeleton";
import InsightsSummary from "@/components/insights-summary";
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
type MetricDatum = {
  date?: string;
  [key: string]: string | number | null | undefined;
};
type AudienceDatum = {
  city?: string;
  label?: string;
  value?: string | number | null;
};

function AudiencePageContent() {
  const { status } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();

  const clientId = searchParams.get("clientId");

  const [chartData, setChartData] = useState<MetricDatum[]>([]);
  const [ageGenderData, setAgeGenderData] = useState<AudienceDatum[]>([]);
  const [topCitiesData, setTopCitiesData] = useState<AudienceDatum[]>([]);
  const [breakdownMessage, setBreakdownMessage] = useState("");

  const [loading, setLoading] = useState(true);
  const [platform, setPlatform] = useState<Platform>("facebook");
  const [availablePlatforms, setAvailablePlatforms] = useState<Platform[]>([]);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);


  const formatDateLocal = (date: Date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  const [startDate, setStartDate] = useState(
    formatDateLocal(new Date(new Date().getFullYear(), new Date().getMonth(), 1))
  );
  const [endDate, setEndDate] = useState(formatDateLocal(new Date()));

  const [appliedStartDate, setAppliedStartDate] = useState(startDate);
const [appliedEndDate, setAppliedEndDate] = useState(endDate);

  const [datePreset, setDatePreset] = useState< "last7" | "last30" | "thisMonth" | "allTime" | "custom" >("thisMonth");

const presetButtonClass = (preset: typeof datePreset) =>
  `px-3 py-1.5 rounded-full text-xs font-semibold transition ${
    datePreset === preset
      ? "bg-[var(--primary)] text-white border border-[var(--primary)]"
      : "border border-[var(--border-soft)] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--card-bg)]"
  }`;

  const formatDisplayDate = (dateString: string) => {
  return new Date(dateString).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
};
const [pageData, setPageData] = useState<any>(null);

const formatChartDate = (dateString: string) => {
  return new Date(dateString).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
};

const formatGenderLabel = (label?: string) => {
  if (!label) return "";

  const [gender, age] = label.split(".");

  const genderText =
    gender === "M" ? "Male" : gender === "F" ? "Female" : "Unknown";

  return `${genderText} ${age || ""}`;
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

    if (new Date(appliedStartDate) > new Date(appliedEndDate)) {
      setChartData([]);
      setLoading(false);
      return;
    }

    

    try {
     const [pageRes, metricsRes, breakdownRes] = await Promise.all([
  fetch(`/api/meta/page?clientId=${clientId}&platform=${platform}`),
  fetch(
  `/api/meta/metrics?clientId=${clientId}&platform=${platform}&start=${appliedStartDate}&end=${appliedEndDate}`
),
  fetch(`/api/audience-breakdowns?clientId=${clientId}&platform=${platform}`),
]);

     const pageData = await pageRes.json();
     setPageData(pageData?.page || pageData);
const metricsData = await metricsRes.json();
const breakdownData = await breakdownRes.json();

      if (cancelled) return;

      setAvailablePlatforms((prev) =>
  pageData?.availablePlatforms?.length ? pageData.availablePlatforms : prev
);

      const sorted = [...(metricsData.metrics || [])].sort(
        (a: MetricDatum, b: MetricDatum) =>
          new Date(String(a.date || "")).getTime() -
          new Date(String(b.date || "")).getTime()
      );
      
      setChartData(sorted);
      setAgeGenderData(breakdownData.ageGenderBreakdown || []);
      setTopCitiesData(breakdownData.topCities || []);
      setBreakdownMessage(breakdownData.message || "");
    } catch {
      if (cancelled) return;

      setChartData([]);
      setAgeGenderData([]);
      setTopCitiesData([]);
      setBreakdownMessage("Failed to load audience breakdown data.");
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
    setPlatform(availablePlatforms[0]);
  }
}, [availablePlatforms, platform]);

useEffect(() => {
  setAgeGenderData([]);
  setTopCitiesData([]);
}, [platform]);


  const audienceConfig = useMemo(() => {
    if (platform === "instagram") {
      return {
        totalFollowersKey: "follower_count",
        growthKey: "follower_count",
        totalFollowersLabel: "Followers",
        growthLabel: "Follower Growth",
      };
    }

 return {
  totalFollowersKey: "followers_count",
  growthKey: "followers_count",
  totalFollowersLabel: "Followers",
  growthLabel: "Follower Growth",
};
  }, [platform]);


  const currentFollowers = pageData?.followers_count ?? pageData?.followers ?? null;

const latestFollowers =
  currentFollowers !== null && currentFollowers !== undefined
    ? Number(currentFollowers)
    : null;

const followerGrowthData = Array.isArray(chartData)
  ? chartData.map((d, i) => {
      const prev = i > 0 ? chartData[i - 1] : null;
      const currentValue = Number(d[audienceConfig.growthKey] || 0);
      const previousValue = prev
        ? Number(prev[audienceConfig.growthKey] || 0)
        : 0;

      const diff = i > 0 ? currentValue - previousValue : 0;

      return {
        ...d,
        daily_growth: diff > 0 ? diff : 0,
      };
    })
  : [];

const totalGrowthFromChart = followerGrowthData.reduce(
  (sum, d) => sum + Number(d.daily_growth || 0),
  0
);

const avgGrowthFromChart =
  followerGrowthData.length > 0
    ? Math.round(totalGrowthFromChart / followerGrowthData.length)
    : 0;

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
  className={`flex-1 transition-all duration-300 ml-0 ${
    sidebarCollapsed ? "lg:ml-20" : "lg:ml-56"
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
  className={`flex-1 transition-all duration-300 ml-0 ${
    sidebarCollapsed ? "lg:ml-20" : "lg:ml-56"
  }`}
>
 <div className="p-4 sm:p-6">
  <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
    <div>
      <h1 className="text-lg font-black text-[var(--text-main)]">
        Dashboard / <span className="text-[var(--text-muted)] font-normal">Audience</span>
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
<p className="text-sm text-[var(--text-muted)] mb-4">
  Showing audience data from{" "}
  <span className="font-semibold text-[var(--text-main)]">
    {formatDisplayDate(appliedStartDate)}
  </span>{" "}
  to{" "}
  <span className="font-semibold text-[var(--text-main)]">
    {formatDisplayDate(appliedEndDate)}
  </span>
</p>
        <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm px-5 py-3 mb-6 flex flex-col gap-4 lg:flex-row lg:items-center">
          <p className="text-xs font-semibold text-[var(--text-main)]">Date Range:</p>

          <div className="flex items-center gap-2">
            <input
              type="date"
              value={startDate}
onChange={(e) => {
  setStartDate(e.target.value);
  setDatePreset("custom");
}}             className="border border-[var(--border-soft)] bg-[var(--app-bg)] text-[var(--text-main)] rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
            />
            <span className="text-xs text-[var(--text-muted)]">to</span>
            <input
              type="date"
              value={endDate}
onChange={(e) => {
  setEndDate(e.target.value);
  setDatePreset("custom");
}}className="border border-[var(--border-soft)] bg-[var(--app-bg)] text-[var(--text-main)] rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"               />
          </div>

          <div className="flex flex-wrap gap-2 ml-auto">
            <button
              onClick={() => {
                const end = new Date();
                const start = new Date();
                start.setDate(start.getDate() - 7);
              const startValue = formatDateLocal(start);
const endValue = formatDateLocal(end);

setStartDate(startValue);
setEndDate(endValue);

setAppliedStartDate(startValue);
setAppliedEndDate(endValue);

setDatePreset("last7");
              }}
              className={presetButtonClass("last7")}
              
            >
              Last 7 days
            </button>

            <button
              onClick={() => {
                const end = new Date();
                const start = new Date();
                start.setDate(start.getDate() - 30);
              const startValue = formatDateLocal(start);
const endValue = formatDateLocal(end);

setStartDate(startValue);
setEndDate(endValue);

setAppliedStartDate(startValue);
setAppliedEndDate(endValue);

setDatePreset("last30");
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
              }}
              className={presetButtonClass("thisMonth")}
            >
              This month
            </button>
<button
  onClick={() => {
    const startValue = "2025-01-01";
    const endValue = formatDateLocal(new Date());

    setStartDate(startValue);
    setEndDate(endValue);

    setAppliedStartDate(startValue);
    setAppliedEndDate(endValue);

    setDatePreset("allTime");
  }}
  className={presetButtonClass("allTime")}
>
  All Time
</button>
<button
  onClick={() => {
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

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 mb-6">
          <div className="bg-[var(--app-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)] mb-1">
              Total {audienceConfig.totalFollowersLabel}
            </p>
            <p className="text-2xl font-black text-[var(--text-main)]">
{latestFollowers !== null ? latestFollowers.toLocaleString() : "N/A"}            </p>
            <p className="text-xs text-[var(--text-muted)] mt-1">Current count</p>
          </div>

          <div className="bg-[var(--app-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)] mb-1">
              New {platform === "instagram" ? "Followers" : "Fans"}
            </p>
            <p className="text-2xl font-black text-[var(--text-main)]">
              {totalGrowthFromChart.toLocaleString()}
            </p>
            <p className="text-xs text-[var(--text-muted)] mt-1">This period</p>
          </div>

          <div className="bg-[var(--app-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)] mb-1">
              Avg Daily Growth
            </p>
            <p className="text-2xl font-black text-[var(--text-main)]">
              {avgGrowthFromChart.toLocaleString()}
            </p>
            <p className="text-xs text-[var(--text-muted)] mt-1">Per day</p>
          </div>
        </div>

        <InsightsSummary
          title="Audience Insights"
          items={[
            {
              label: "Current Audience",
              value: latestFollowers !== null ? latestFollowers.toLocaleString() : "N/A",
              subtext: `Total ${audienceConfig.totalFollowersLabel.toLowerCase()}`,
            },
            {
              label: "Audience Growth",
              value: `+${totalGrowthFromChart.toLocaleString()}`,
              subtext: `New ${
                platform === "instagram" ? "followers" : "fans"
              } this period`,
            },
            {
              label: "Avg Daily Growth",
              value: avgGrowthFromChart.toLocaleString(),
              subtext: "Per day",
            },
          ]}
        />

        <div className="bg-[var(--app-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-5 mb-6">
          <h3 className="text-sm font-black text-[var(--text-main)] mb-1">
            {audienceConfig.growthLabel}
          </h3>
          <p className="text-xs text-[var(--text-muted)] mb-4">
            Daily growth over the selected period
          </p>

          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={followerGrowthData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis
  dataKey="date"
  tick={{ fontSize: 10 }}
  tickFormatter={formatChartDate}
/>
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip />
                <Legend />
                <Bar
                  dataKey="daily_growth"
                  fill="#6B2D8B"
                  name={platform === "instagram" ? "New Followers" : "New Fans"}
                />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-48 flex items-center justify-center bg-[var(--app-bg)] rounded-lg">
              <p className="text-xs text-[var(--text-muted)]">No data yet</p>
            </div>
          )}
        </div>

        <div className="bg-[var(--app-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-5 mb-6">
          <h3 className="text-sm font-black text-[var(--text-main)] mb-1">
            Total {audienceConfig.totalFollowersLabel} Over Time
          </h3>
          <p className="text-xs text-[var(--text-muted)] mb-4">
            Cumulative audience count
          </p>

          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis
  dataKey="date"
  tick={{ fontSize: 10 }}
  tickFormatter={formatChartDate}
/>
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip />
                <Legend />
                <Line
                  type="monotone"
                  dataKey={audienceConfig.totalFollowersKey}
                  stroke="#6B2D8B"
                  strokeWidth={2}
                  dot={false}
                  name={audienceConfig.totalFollowersLabel}
                />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-48 flex items-center justify-center bg-[var(--app-bg)] rounded-lg">
              <p className="text-xs text-[var(--text-muted)]">No data yet</p>
            </div>
          )}
        </div>
{platform === "instagram" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-[var(--app-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-5">
            <h3 className="text-sm font-black text-[var(--text-main)] mb-1">
              Age & Gender Breakdown
            </h3>
            <p className="text-xs text-[var(--text-muted)] mb-4">
              Audience demographics
            </p>

            {ageGenderData.length > 0 ? (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={ageGenderData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
<XAxis
  dataKey="label"
  tick={{ fontSize: 10 }}
  tickFormatter={formatGenderLabel}
/>                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip
  labelFormatter={(label) => formatGenderLabel(String(label))}
/>
                  <Bar dataKey="value" fill="#6B2D8B" name="Audience" />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-48 flex items-center justify-center bg-[var(--app-bg)] rounded-lg">
               <p className="text-xs text-[var(--text-muted)]">
  {platform === "facebook"
  ? "Facebook demographic data is not available through Meta's API for this Page."
  : breakdownMessage || "No audience breakdown data available yet"}
</p>
              </div>
            )}
          </div>

          <div className="bg-[var(--app-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-5">
            <h3 className="text-sm font-black text-[var(--text-main)] mb-1">Top Cities</h3>
            <p className="text-xs text-[var(--text-muted)] mb-4">
              Where your audience is located
            </p>

            {topCitiesData.length > 0 ? (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart
                  data={topCitiesData}
                  layout="vertical"
                  margin={{ top: 4, right: 16, bottom: 4, left: 96 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis type="number" tick={{ fontSize: 10 }} />
                  <YAxis
                    dataKey="city"
                    type="category"
                    tick={{ fontSize: 10 }}
                    width={96}
                  />
                <Tooltip />
                  <Bar dataKey="value" fill="#10B981" name="Audience" />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-48 flex items-center justify-center bg-[var(--app-bg)] rounded-lg">
               <p className="text-xs text-[var(--text-muted)] text-center max-w-sm">
  {platform === "facebook"
    ? "Facebook city demographics are not available through Meta's API for this Page."
    : breakdownMessage ||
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
    <Suspense
      fallback={<AudienceSkeleton />}
    >
      <AudiencePageContent />
    </Suspense>
  );
}