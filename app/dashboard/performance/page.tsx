"use client";
import PerformanceSkeleton from "@/components/skeletons/PerformanceSkeleton";
import Sidebar from "@/components/sidebar";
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

function PerformancePageContent() {
  const { status } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();

  const clientId = searchParams.get("clientId");

  const [chartData, setChartData] = useState<any[]>([]);
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const [loading, setLoading] = useState(true);
  const [platform, setPlatform] = useState<Platform>("facebook");
const [availablePlatforms, setAvailablePlatforms] = useState<Platform[]>([]);
  const [startDate, setStartDate] = useState(
    new Date(new Date().getFullYear(), new Date().getMonth(), 1)
      .toISOString()
      .split("T")[0]
  );
  const [endDate, setEndDate] = useState(new Date().toISOString().split("T")[0]);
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
  return new Date(dateString).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
};

const formatChartDate = (dateString: string) => {
  return new Date(dateString).toLocaleDateString("en-US", {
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
  if (status !== "authenticated" || !clientId) return;

  setLoading(true);

  Promise.all([
    fetch(
      `/api/meta/page?clientId=${clientId}&platform=${platform}`
    ).then((res) => res.json()),

    fetch(
      `/api/meta/metrics?clientId=${clientId}&platform=${platform}&start=${appliedStartDate}&end=${appliedEndDate}`
    ).then((res) => res.json()),
  ])
    .then(([pageRes, metricsData]) => {
      setAvailablePlatforms((prev) =>
        pageRes?.availablePlatforms?.length ? pageRes.availablePlatforms : prev
      );

      const sorted = [...(metricsData.metrics || [])].sort(
        (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
      );

      setChartData(sorted);
      setLoading(false);
    })
    .catch(() => {
      setChartData([]);
      setLoading(false);
    });
}, [status, clientId, platform, appliedStartDate, appliedEndDate]);

useEffect(() => {
  if (
    availablePlatforms.length > 0 &&
    !availablePlatforms.includes(platform)
  ) {
    setPlatform(availablePlatforms[0]);
  }
}, [availablePlatforms, platform]);

  const metricConfig = useMemo(() => {
    if (platform === "instagram") {
    return {
  engagementKey: "accounts_engaged",
  viewsKey: "reach",
  reachKey: "reach",
  followsKey: "follower_count",
  engagementLabel: "Accounts Engaged",
  viewsLabel: "Reach",
  followsLabel: "Follower Growth",
};
    }

    return {
      engagementKey: "page_post_engagements",
      viewsKey: "page_views_total",
        reachKey: "page_impressions_unique",
      followsKey: "followers_count",
      engagementLabel: "Engagements",
      viewsLabel: "Page Views",
      followsLabel: "New Follows",
    };
  }, [platform]);

  const totalEngagements = chartData.reduce(
    (sum, d) => sum + Number(d[metricConfig.engagementKey] || 0),
    0
  );

  const totalViews = chartData.reduce(
    (sum, d) => sum + Number(d[metricConfig.viewsKey] || 0),
    0
  );

  const totalReach = chartData.reduce(
  (sum, d) => sum + Number(d[metricConfig.reachKey] || 0),
  0
);

  const followRows = chartData.filter((d) =>
  d[metricConfig.followsKey] !== undefined &&
  d[metricConfig.followsKey] !== null
);

const firstFollows =
  followRows.length > 0
    ? Number(followRows[0]?.[metricConfig.followsKey] || 0)
    : 0;

const lastFollows =
  followRows.length > 0
    ? Number(followRows[followRows.length - 1]?.[metricConfig.followsKey] || 0)
    : 0;

const totalFollows =
  followRows.length > 1
    ? Math.max(0, lastFollows - firstFollows)
    : 0;

  const avgEngagements =
    chartData.length > 0 ? Math.round(totalEngagements / chartData.length) : 0;

 const engagementRate =
  totalReach > 0 ? ((totalEngagements / totalReach) * 100).toFixed(2) : "0";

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
                  className={`flex-1 transition-all duration-300 ml-0 ${
  sidebarCollapsed ? "lg:ml-20" : "lg:ml-56"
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
  sidebarCollapsed ? "lg:ml-20" : "lg:ml-56"
}`}
                  >
                    <div className="p-4 sm:p-6">
        <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <h1 className="text-lg font-black text-[var(--text-main)]">
              Dashboard /{" "}
              <span className="text-[var(--text-muted)] font-normal">Performance</span>
            </h1>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Track your page performance over time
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
  Showing performance from{" "}
  <span className="font-semibold text-[var(--text-main)]">
{formatDisplayDate(appliedStartDate)}  </span>{" "}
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
<span className="text-xs text-[var(--text-muted)]">to</span>            <input
              type="date"
              value={endDate}
onChange={(e) => {
  setEndDate(e.target.value);
  setDatePreset("custom");
}}
className="border border-[var(--border-soft)] bg-[var(--app-bg)] text-[var(--text-main)] rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"            />
          </div>

        <div className="flex flex-wrap gap-2 lg:ml-auto">
 <div className="flex flex-wrap gap-2 lg:ml-auto">
  <button
    onClick={() => {
      const end = new Date();
      const start = new Date();
      start.setDate(start.getDate() - 7);

      const startValue = start.toISOString().split("T")[0];
      const endValue = end.toISOString().split("T")[0];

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

      const startValue = start.toISOString().split("T")[0];
      const endValue = end.toISOString().split("T")[0];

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

      const startValue = start.toISOString().split("T")[0];
      const endValue = end.toISOString().split("T")[0];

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
      const endValue = new Date().toISOString().split("T")[0];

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
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
          <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)] mb-1">
              Total {metricConfig.engagementLabel}
            </p>
            <p className="text-2xl font-black text-[var(--text-main)]">
              {totalEngagements.toLocaleString()}
            </p>
            <p className="text-xs text-[var(--text-muted)] mt-1">This period</p>
          </div>

          <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)] mb-1">
              Total {metricConfig.viewsLabel}
            </p>
            <p className="text-2xl font-black text-[var(--text-main)]">
              {totalViews.toLocaleString()}
            </p>
            <p className="text-xs text-[var(--text-muted)] mt-1">This period</p>
          </div>

          <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)] mb-1">
              {metricConfig.followsLabel}
            </p>
            <p className="text-2xl font-black text-[var(--text-main)]">
              {Number(totalFollows || 0).toLocaleString()}
            </p>
            <p className="text-xs text-[var(--text-muted)] mt-1">This period</p>
          </div>

          <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)] mb-1">
              Avg Daily {metricConfig.engagementLabel}
            </p>
            <p className="text-2xl font-black text-[var(--text-main)]">
              {avgEngagements.toLocaleString()}
            </p>
            <p className="text-xs text-[var(--text-muted)] mt-1">Per day</p>
          </div>
        </div>

        <InsightsSummary
          title="Performance Insights"
          items={[
            {
              label: `Total ${metricConfig.engagementLabel}`,
              value: totalEngagements.toLocaleString(),
              subtext: "This period",
            },
            {
              label: `Total ${metricConfig.viewsLabel}`,
              value: totalViews.toLocaleString(),
              subtext: "This period",
            },
            {
              label: "Engagement Rate",
              value: `${engagementRate}%`,
              subtext: `${metricConfig.engagementLabel} divided by Reach`,            
},
          ]}
        />

        <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-5 mb-6">
          <h3 className="text-sm font-black text-[var(--text-main)] mb-1">
            Daily {metricConfig.engagementLabel}
          </h3>
          <p className="text-xs text-[var(--text-muted)] mb-4">
            Daily performance trend for the selected range
          </p>

          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis
  dataKey="date"
  tick={{ fontSize: 10 }}
  tickFormatter={formatChartDate}
/>
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip
  labelFormatter={(label) => formatDisplayDate(String(label))}
/>
                <Legend />
                <Bar
                  dataKey={metricConfig.engagementKey}
                  fill="#f59e0b"
                  name={metricConfig.engagementLabel}
                />
              </BarChart>
            </ResponsiveContainer>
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
                <Tooltip
  labelFormatter={(label) => formatDisplayDate(String(label))}
/>
                <Legend />
                <Line
                  type="monotone"
                  dataKey={metricConfig.viewsKey}
                  stroke="#10b981"
                  strokeWidth={2}
                  dot={false}
                  name={metricConfig.viewsLabel}
                />
              </LineChart>
            </ResponsiveContainer>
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
    <Suspense
    fallback={<PerformanceSkeleton />}
    >
      <PerformancePageContent />
    </Suspense>
  );
}