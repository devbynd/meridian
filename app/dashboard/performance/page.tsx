"use client";

import Sidebar from "@/components/sidebar";
import InsightsSummary from "@/components/insights-summary";
import { useSession } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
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

export default function PerformancePage() {
  const { status } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();

  const clientId = searchParams.get("clientId");

  const [chartData, setChartData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [platform, setPlatform] = useState<Platform>("facebook");
  const [availablePlatforms, setAvailablePlatforms] = useState<Platform[]>([]);
  const [platformsLoaded, setPlatformsLoaded] = useState(false);

  const [startDate, setStartDate] = useState(
    new Date(new Date().getFullYear(), new Date().getMonth(), 1)
      .toISOString()
      .split("T")[0]
  );
  const [endDate, setEndDate] = useState(new Date().toISOString().split("T")[0]);
  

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

    setPlatformsLoaded(false);

    fetch("/api/clients")
      .then((res) => res.json())
      .then((data) => {
        const activeClient = data.clients?.find(
          (client: any) => client.id === clientId
        );

        const platforms = [
          ...new Set(
            activeClient?.assets?.map((asset: any) => asset.platform) || []
          ),
        ].filter((item): item is Platform =>
          ["facebook", "instagram"].includes(item)
        );

        setAvailablePlatforms(platforms);

        if (platforms.length > 0 && !platforms.includes(platform)) {
          setPlatform(platforms[0]);
        }

        setPlatformsLoaded(true);
      })
      .catch(() => {
        setAvailablePlatforms([]);
        setPlatformsLoaded(true);
      });
  }, [status, clientId]);

  useEffect(() => {
    if (status !== "authenticated" || !clientId || !platformsLoaded) return;

    if (availablePlatforms.length === 0) {
      setChartData([]);
      setLoading(false);
      return;
    }

    if (!availablePlatforms.includes(platform)) return;

    setLoading(true);

    fetch(
      `/api/meta/metrics?clientId=${clientId}&platform=${platform}&start=${startDate}&end=${endDate}`
    )
      .then((res) => res.json())
      .then((data) => {
        const sorted = [...(data.metrics || [])].sort(
          (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
        );

        setChartData(sorted);
        setLoading(false);
      })
      .catch(() => {
        setChartData([]);
        setLoading(false);
      });
  }, [
    status,
    clientId,
    platform,
    startDate,
    endDate,
    platformsLoaded,
    availablePlatforms,
  ]);

  const metricConfig = useMemo(() => {
    if (platform === "instagram") {
      return {
        engagementKey: "accounts_engaged",
        viewsKey: "reach",
        followsKey: "follower_count",
        engagementLabel: "Accounts Engaged",
        viewsLabel: "Reach",
        followsLabel: "Follower Growth",
      };
    }

    return {
      engagementKey: "page_post_engagements",
      viewsKey: "page_views_total",
      followsKey: "page_follows",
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

  const firstFollows =
    chartData.length > 0 ? Number(chartData[0]?.[metricConfig.followsKey] || 0) : 0;

  const lastFollows =
    chartData.length > 0
      ? Number(chartData[chartData.length - 1]?.[metricConfig.followsKey] || 0)
      : 0;

  const totalFollows = Math.max(0, lastFollows - firstFollows);

  const avgEngagements =
    chartData.length > 0 ? Math.round(totalEngagements / chartData.length) : 0;

  const engagementRate =
    totalViews > 0 ? ((totalEngagements / totalViews) * 100).toFixed(1) : "0";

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
        <Sidebar />
        <main className="ml-56 flex-1 p-6">
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-8 text-center">
            <h2 className="text-lg font-black text-gray-900 mb-2">
              No client selected
            </h2>
            <p className="text-sm text-gray-500">
              Select a client from the sidebar to view performance data.
            </p>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-gray-50">
      <Sidebar />

      <main className="ml-56 flex-1 p-6">
        <div className="mb-6 flex items-start justify-between">
          <div>
            <h1 className="text-lg font-black text-gray-900">
              Dashboard /{" "}
              <span className="text-gray-400 font-normal">Performance</span>
            </h1>
            <p className="text-xs text-gray-400 mt-0.5">
              Track your page performance over time
            </p>
          </div>

          <div className="flex items-center gap-2">
            {availablePlatforms.length > 0 ? (
              availablePlatforms.map((item) => (
                <button
                  key={item}
                  onClick={() => setPlatform(item)}
                  className={`px-4 py-1.5 rounded-full text-xs font-semibold capitalize ${
                    platform === item
                      ? "bg-gray-900 text-white"
                      : "border border-gray-200 text-gray-600"
                  }`}
                >
                  {item}
                </button>
              ))
            ) : (
              <span className="text-xs text-gray-400">
                No connected platforms
              </span>
            )}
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
                setStartDate(start.toISOString().split("T")[0]);
                setEndDate(end.toISOString().split("T")[0]);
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
                setStartDate(start.toISOString().split("T")[0]);
                setEndDate(end.toISOString().split("T")[0]);
              }}
              className="px-3 py-1.5 rounded-full text-xs font-semibold border border-gray-200 text-gray-500 hover:bg-gray-50"
            >
              Last 30 days
            </button>

            <button
              onClick={() => {
                const end = new Date();
                const start = new Date(end.getFullYear(), end.getMonth(), 1);
                setStartDate(start.toISOString().split("T")[0]);
                setEndDate(end.toISOString().split("T")[0]);
              }}
              className="px-3 py-1.5 rounded-full text-xs font-semibold bg-red-500 text-white"
            >
              This month
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-400 mb-1">
              Total {metricConfig.engagementLabel}
            </p>
            <p className="text-2xl font-black text-gray-900">
              {totalEngagements.toLocaleString()}
            </p>
            <p className="text-xs text-gray-400 mt-1">This period</p>
          </div>

          <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-400 mb-1">
              Total {metricConfig.viewsLabel}
            </p>
            <p className="text-2xl font-black text-gray-900">
              {totalViews.toLocaleString()}
            </p>
            <p className="text-xs text-gray-400 mt-1">This period</p>
          </div>

          <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-400 mb-1">
              {metricConfig.followsLabel}
            </p>
            <p className="text-2xl font-black text-gray-900">
              {Number(totalFollows || 0).toLocaleString()}
            </p>
            <p className="text-xs text-gray-400 mt-1">This period</p>
          </div>

          <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-400 mb-1">
              Avg Daily {metricConfig.engagementLabel}
            </p>
            <p className="text-2xl font-black text-gray-900">
              {avgEngagements.toLocaleString()}
            </p>
            <p className="text-xs text-gray-400 mt-1">Per day</p>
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
              subtext: `${metricConfig.engagementLabel} divided by ${metricConfig.viewsLabel}`,
            },
          ]}
        />

        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 mb-6">
          <h3 className="text-sm font-black text-gray-900 mb-1">
            Daily {metricConfig.engagementLabel}
          </h3>
          <p className="text-xs text-gray-400 mb-4">
            Daily performance trend for the selected range
          </p>

          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip />
                <Legend />
                <Bar
                  dataKey={metricConfig.engagementKey}
                  fill="#f59e0b"
                  name={metricConfig.engagementLabel}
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
            Daily {metricConfig.viewsLabel}
          </h3>
          <p className="text-xs text-gray-400 mb-4">
            Daily trend for the selected range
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
                  dataKey={metricConfig.viewsKey}
                  stroke="#10b981"
                  strokeWidth={2}
                  dot={false}
                  name={metricConfig.viewsLabel}
                />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-48 flex items-center justify-center bg-gray-50 rounded-lg">
              <p className="text-xs text-gray-400">No data yet</p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}