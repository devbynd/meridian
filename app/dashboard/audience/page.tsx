"use client";

import Sidebar from "@/components/sidebar";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Legend, BarChart, Bar
} from "recharts";

export default function AudiencePage() {
  const { status } = useSession();
  const router = useRouter();
  const [chartData, setChartData] = useState<any[]>([]);
const [loading, setLoading] = useState(true);
const [ageGenderData, setAgeGenderData] = useState<any[]>([]);
const [topCitiesData, setTopCitiesData] = useState<any[]>([]);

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
  if (status === "authenticated") {
    setLoading(true);

    if (new Date(startDate) > new Date(endDate)) {
      setChartData([]);
      setLoading(false);
      return;
    }

    fetch(`/api/meta/metrics?start=${startDate}&end=${endDate}`)
      .then((res) => res.json())
     .then((data) => {
  const sorted = [...(data.metrics || [])].sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
  );

  setChartData(sorted);
  setAgeGenderData(data.ageGenderBreakdown || []);
  setTopCitiesData(data.topCities || []);
  setLoading(false);
})
      .catch(() => setLoading(false));
  }
}, [status, startDate, endDate]);

const firstFollows = chartData[0]?.page_follows || 0;
const lastFollows = chartData[chartData.length - 1]?.page_follows || 0;
const totalNewFollows = Math.max(0, lastFollows - firstFollows);
  const totalPageViews = chartData.reduce((sum, d) => sum + (d.page_views_total || 0), 0);
  const latestFollowers = chartData.length > 0 ? chartData[chartData.length - 1]?.followers_count || 0 : 0;
  const followerGrowthData = chartData.map((d, i) => {
  const prev = i > 0 ? chartData[i - 1] : null;
  const diff = prev ? (d.page_follows || 0) - (prev.page_follows || 0) : 0;

  return {
    ...d,
    daily_new_follows: diff > 0 ? diff : null, // 👈 KEY FIX
  };
});
const totalEngagements = chartData.reduce(
  (sum, d) => sum + (d.page_post_engagements || 0),
  0
);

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

  return (
    <div className="flex min-h-screen bg-gray-50">
      <Sidebar />
      <main className="ml-56 flex-1 p-6">
        <div className="mb-6">
          <h1 className="text-lg font-black text-gray-900">
            Dashboard / <span className="text-gray-400 font-normal">Audience</span>
          </h1>
          <p className="text-xs text-gray-400 mt-0.5">Audience growth and demographics</p>
        </div>

        {/* Date Filter */}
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

        {/* Summary Numbers */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-400 mb-1">Total Followers</p>
            <p className="text-2xl font-black text-gray-900">{latestFollowers.toLocaleString()}</p>
            <p className="text-xs text-gray-400 mt-1">Current count</p>
          </div>
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-400 mb-1">New Follows</p>
            <p className="text-2xl font-black text-gray-900">{totalNewFollows.toLocaleString()}</p>
            <p className="text-xs text-gray-400 mt-1">This period</p>
          </div>
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-400 mb-1">Engagements</p>
            <p className="text-2xl font-black text-gray-900">{totalEngagements.toLocaleString()}</p>
            <p className="text-xs text-gray-400 mt-1">This period</p>
          </div>
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-400 mb-1">Page Views</p>
            <p className="text-2xl font-black text-gray-900">{totalPageViews.toLocaleString()}</p>
            <p className="text-xs text-gray-400 mt-1">This period</p>
          </div>
        </div>

        {/* Follower Growth Chart */}
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 mb-6">
          <h3 className="text-sm font-black text-gray-900 mb-1">Follower Growth</h3>
          <p className="text-xs text-gray-400 mb-4">Daily new follows over time</p>
          {chartData.length > 0 ? (
        <ResponsiveContainer width="100%" height={220}>
  <BarChart data={followerGrowthData}>
    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
    <XAxis dataKey="date" tick={{ fontSize: 10 }} />
    <YAxis tick={{ fontSize: 10 }} />
    <Tooltip />
    <Legend />
    <Bar
      dataKey="daily_new_follows"
      fill="#6B2D8B"
      name="New Follows"
    />
  </BarChart>
</ResponsiveContainer>
          ) : (
            <div className="h-48 flex items-center justify-center bg-gray-50 rounded-lg">
              <p className="text-xs text-gray-400">No data yet</p>
            </div>
          )}
        </div>

        {/* Total Followers Chart */}
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 mb-6">
          <h3 className="text-sm font-black text-gray-900 mb-1">Total Followers Over Time</h3>
          <p className="text-xs text-gray-400 mb-4">Cumulative follower count</p>
          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="followers_count" stroke="#6B2D8B" strokeWidth={2} dot={false} name="Followers" />
                <Line type="monotone" dataKey="fan_count" stroke="#ef4444" strokeWidth={2} dot={false} name="Fan Count" />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-48 flex items-center justify-center bg-gray-50 rounded-lg">
              <p className="text-xs text-gray-400">No data yet</p>
            </div>
          )}
        </div>

        {/* Locked Metrics */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
            <h3 className="text-sm font-black text-gray-900 mb-1">Age & Gender Breakdown</h3>
            <p className="text-xs text-gray-400 mb-4">Audience demographics</p>
            <div className="h-48 flex items-center justify-center bg-gray-50 rounded-lg border-2 border-dashed border-gray-200">
              <div className="text-center">
                <p className="text-xs font-semibold text-gray-400">🔒 Requires App Review</p>
                <p className="text-xs text-gray-300 mt-1">Age and gender data will appear here</p>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
            <h3 className="text-sm font-black text-gray-900 mb-1">Top Cities</h3>
            <p className="text-xs text-gray-400 mb-4">Where your audience is located</p>
            <div className="h-48 flex items-center justify-center bg-gray-50 rounded-lg border-2 border-dashed border-gray-200">
              <div className="text-center">
                <p className="text-xs font-semibold text-gray-400">🔒 Requires App Review</p>
                <p className="text-xs text-gray-300 mt-1">Top cities data will appear here</p>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}