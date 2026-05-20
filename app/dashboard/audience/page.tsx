"use client";
export const dynamic = "force-dynamic";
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

    if (new Date(startDate) > new Date(endDate)) {
      setChartData([]);
      setLoading(false);
      return;
    }

    try {
      const [metricsRes, breakdownRes] = await Promise.all([
        fetch(
          `/api/meta/metrics?clientId=${clientId}&platform=${platform}&start=${startDate}&end=${endDate}`
        ),
        fetch(`/api/audience-breakdowns?clientId=${clientId}&platform=${platform}`),
      ]);

      const metricsData = await metricsRes.json();
      const breakdownData = await breakdownRes.json();

      if (cancelled) return;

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
}, [status, clientId, platform, startDate, endDate]);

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
      growthKey: "fan_count",
      totalFollowersLabel: "Followers",
      growthLabel: "Fan Growth",
    };
  }, [platform]);

  const latestFollowers =
    chartData.length > 0
      ? Number(chartData[chartData.length - 1]?.[audienceConfig.totalFollowersKey] || 0)
      : 0;

  const firstGrowthValue =
    chartData.length > 0 ? Number(chartData[0]?.[audienceConfig.growthKey] || 0) : 0;

  const lastGrowthValue =
    chartData.length > 0
      ? Number(chartData[chartData.length - 1]?.[audienceConfig.growthKey] || 0)
      : 0;

  const totalNewFollows = Math.max(0, lastGrowthValue - firstGrowthValue);

  const avgDailyGrowth =
    chartData.length > 0 ? Math.round(totalNewFollows / chartData.length) : 0;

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

  if (status === "loading" || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <div className="text-center">
          <div className="text-3xl font-black text-gray-900 mb-2">BYND</div>
          <div className="text-gray-400 text-sm">Loading...</div>
        </div>
      </div>
    );
  }

  if (!clientId) {
    return (
      <div className="flex min-h-screen bg-gray-50">
        <Sidebar
          collapsed={sidebarCollapsed}
          onToggle={() => setSidebarCollapsed((prev) => !prev)}
        />
        <main className="ml-56 flex-1 p-6">
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-8 text-center">
            <h2 className="text-lg font-black text-gray-900 mb-2">
              No client selected
            </h2>
            <p className="text-sm text-gray-500">
              Select a client from the sidebar to view audience data.
            </p>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-gray-50">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed((prev) => !prev)}
      />

      <main className="ml-56 flex-1 p-6">
        <div className="mb-6 flex items-start justify-between">
          <div>
            <h1 className="text-lg font-black text-gray-900">
              Dashboard / <span className="text-gray-400 font-normal">Audience</span>
            </h1>
            <p className="text-xs text-gray-400 mt-0.5">
              Audience growth and follower trends
            </p>
          </div>

         <div className="flex items-center gap-2">
  <button
    onClick={() => setPlatform("facebook")}
    className={`px-4 py-1.5 rounded-full text-xs font-semibold ${
      platform === "facebook"
        ? "bg-gray-900 text-white"
        : "border border-gray-200 text-gray-600"
    }`}
  >
    Facebook
  </button>

  <button
    onClick={() => setPlatform("instagram")}
    className={`px-4 py-1.5 rounded-full text-xs font-semibold ${
      platform === "instagram"
        ? "bg-gray-900 text-white"
        : "border border-gray-200 text-gray-600"
    }`}
  >
    Instagram
  </button>
</div>
        </div>

        <div className="bg-white rounded-xl border border-gray-100 shadow-sm px-5 py-3 mb-6 flex items-center gap-4">
          <p className="text-xs font-semibold text-gray-500">Date Range:</p>

          <div className="flex items-center gap-2">
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="border border-gray-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-red-500"
            />
            <span className="text-xs text-gray-400">to</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="border border-gray-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-red-500"
            />
          </div>

          <div className="flex gap-2 ml-auto">
            <button
              onClick={() => {
                const end = new Date();
                const start = new Date();
                start.setDate(start.getDate() - 7);
                setStartDate(formatDateLocal(start));
                setEndDate(formatDateLocal(end));
              }}
              className="px-3 py-1.5 rounded-full text-xs font-semibold border border-gray-200 text-gray-500 hover:bg-gray-50"
            >
              Last 7 days
            </button>

            <button
              onClick={() => {
                const end = new Date();
                const start = new Date();
                start.setDate(start.getDate() - 30);
                setStartDate(formatDateLocal(start));
                setEndDate(formatDateLocal(end));
              }}
              className="px-3 py-1.5 rounded-full text-xs font-semibold border border-gray-200 text-gray-500 hover:bg-gray-50"
            >
              Last 30 days
            </button>

            <button
              onClick={() => {
                const end = new Date();
                const start = new Date(end.getFullYear(), end.getMonth(), 1);
                setStartDate(formatDateLocal(start));
                setEndDate(formatDateLocal(end));
              }}
              className="px-3 py-1.5 rounded-full text-xs font-semibold bg-red-500 text-white"
            >
              This month
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-6">
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-400 mb-1">
              Total {audienceConfig.totalFollowersLabel}
            </p>
            <p className="text-2xl font-black text-gray-900">
              {latestFollowers.toLocaleString()}
            </p>
            <p className="text-xs text-gray-400 mt-1">Current count</p>
          </div>

          <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-400 mb-1">
              New {platform === "instagram" ? "Followers" : "Fans"}
            </p>
            <p className="text-2xl font-black text-gray-900">
              {totalNewFollows.toLocaleString()}
            </p>
            <p className="text-xs text-gray-400 mt-1">This period</p>
          </div>

          <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-400 mb-1">
              Avg Daily Growth
            </p>
            <p className="text-2xl font-black text-gray-900">
              {avgDailyGrowth.toLocaleString()}
            </p>
            <p className="text-xs text-gray-400 mt-1">Per day</p>
          </div>
        </div>

        <InsightsSummary
          title="Audience Insights"
          items={[
            {
              label: "Current Audience",
              value: latestFollowers.toLocaleString(),
              subtext: `Total ${audienceConfig.totalFollowersLabel.toLowerCase()}`,
            },
            {
              label: "Audience Growth",
              value: `+${totalNewFollows.toLocaleString()}`,
              subtext: `New ${
                platform === "instagram" ? "followers" : "fans"
              } this period`,
            },
            {
              label: "Avg Daily Growth",
              value: avgDailyGrowth.toLocaleString(),
              subtext: "Per day",
            },
          ]}
        />

        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 mb-6">
          <h3 className="text-sm font-black text-gray-900 mb-1">
            {audienceConfig.growthLabel}
          </h3>
          <p className="text-xs text-gray-400 mb-4">
            Daily growth over the selected period
          </p>

          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={followerGrowthData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="date" tick={{ fontSize: 10 }} />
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
            <div className="h-48 flex items-center justify-center bg-gray-50 rounded-lg">
              <p className="text-xs text-gray-400">No data yet</p>
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 mb-6">
          <h3 className="text-sm font-black text-gray-900 mb-1">
            Total {audienceConfig.totalFollowersLabel} Over Time
          </h3>
          <p className="text-xs text-gray-400 mb-4">
            Cumulative audience count
          </p>

          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="date" tick={{ fontSize: 10 }} />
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
            <div className="h-48 flex items-center justify-center bg-gray-50 rounded-lg">
              <p className="text-xs text-gray-400">No data yet</p>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
            <h3 className="text-sm font-black text-gray-900 mb-1">
              Age & Gender Breakdown
            </h3>
            <p className="text-xs text-gray-400 mb-4">
              Audience demographics
            </p>

            {ageGenderData.length > 0 ? (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={ageGenderData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Bar dataKey="value" fill="#6B2D8B" name="Audience" />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-48 flex items-center justify-center bg-gray-50 rounded-lg">
                <p className="text-xs text-gray-400">
                  {breakdownMessage ||
                    "No audience breakdown data available yet"}
                </p>
              </div>
            )}
          </div>

          <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
            <h3 className="text-sm font-black text-gray-900 mb-1">Top Cities</h3>
            <p className="text-xs text-gray-400 mb-4">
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
              <div className="h-48 flex items-center justify-center bg-gray-50 rounded-lg">
                <p className="text-xs text-gray-400">
                  {breakdownMessage ||
                    "No city breakdown data available yet"}
                </p>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
export default function AudiencePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-white">
          <div className="text-sm text-gray-400">Loading audience...</div>
        </div>
      }
    >
      <AudiencePageContent />
    </Suspense>
  );
}