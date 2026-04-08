"use client";

import { useSession, signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Legend
} from "recharts";
import Sidebar from "@/components/sidebar";

export default function DashboardPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [pageData, setPageData] = useState<any>(null);
  const [posts, setPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeNav, setActiveNav] = useState("Overview");
  const [syncing, setSyncing] = useState(false);
const [syncMessage, setSyncMessage] = useState("");
const [chartData, setChartData] = useState<any[]>([]);
const [startDate, setStartDate] = useState("2026-01-01");
const [endDate, setEndDate] = useState(new Date().toISOString().split("T")[0]);

  useEffect(() => {
    if (status === "unauthenticated") router.push("/login");
  }, [status, router]);

 useEffect(() => {
    if (status === "authenticated") {
      Promise.all([
        fetch("/api/meta/page").then((res) => res.json()),
        fetch(`/api/meta/metrics?start=${startDate}&end=${endDate}`).then((res) => res.json()),
      ]).then(([pageRes, metricsRes]) => {
        setPageData(pageRes.page);
        setPosts(pageRes.posts);
        setChartData(metricsRes.metrics || []);
        setLoading(false);
      });
    }
  }, [status, startDate, endDate]);

  if (status === "loading" || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <div className="text-center">
          <div className="text-3xl font-black text-gray-900 mb-2">BYND</div>
          <div className="text-gray-400 text-sm">Loading dashboard...</div>
        </div>
      </div>
    );
  }

  const mockChartData = [
    { date: "Mar 1", impressions: 1200, reach: 900 },
    { date: "Mar 5", impressions: 1800, reach: 1200 },
    { date: "Mar 10", impressions: 1500, reach: 1100 },
    { date: "Mar 15", impressions: 2200, reach: 1600 },
    { date: "Mar 20", impressions: 1900, reach: 1400 },
    { date: "Mar 25", impressions: 2500, reach: 1800 },
    { date: "Mar 30", impressions: 2100, reach: 1500 },
  ];

  const navItems = ["Overview", "Performance", "Audience", "Connections", "Sync Logs"];
  const managementItems = ["All Clients", "Settings"];

  const handleSync = async () => {
  setSyncing(true);
  setSyncMessage("");
  try {
    const res = await fetch("/api/meta/sync", { method: "POST" });
    const data = await res.json();
    setSyncMessage(data.message || "Sync complete!");
  } catch {
    setSyncMessage("Sync failed. Please try again.");
  } finally {
    setSyncing(false);
  }
};

  return (
    <div className="flex min-h-screen bg-gray-50">
     <Sidebar />

      {/* Main Content */}
      <main className="ml-56 flex-1 p-6">
        {/* Top bar */}
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-lg font-black text-gray-900">
              Dashboard / <span className="text-gray-400 font-normal">BYND Digital</span>
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <button className="px-4 py-1.5 rounded-full bg-gray-900 text-white text-xs font-semibold">
              Combined
            </button>
            <button className="px-4 py-1.5 rounded-full border border-gray-200 text-xs font-semibold text-gray-600">
              Facebook
            </button>
            <button className="px-4 py-1.5 rounded-full border border-gray-200 text-xs font-semibold text-gray-600">
              Instagram
            </button>

            
           <button
  onClick={handleSync}
  disabled={syncing}
  className="px-4 py-1.5 rounded-full bg-red-500 text-white text-xs font-semibold disabled:opacity-50"
>
  {syncing ? "Syncing..." : "Sync Now"}
</button>
          </div>
        </div>

        {/* Sync status bar */}
        <div className="bg-green-50 border border-green-100 rounded-lg px-4 py-2.5 mb-6 flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-green-400"></div>
          <p className="text-xs text-green-700">
            Connected to Meta Graph API — Data pulled successfully
          </p>
        </div>
{syncMessage && (
  <div className="bg-blue-50 border border-blue-100 rounded-lg px-4 py-2.5 mb-6">
    <p className="text-xs text-blue-700">{syncMessage}</p>
  </div>
)}

{/* Date Range Filter */}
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
                setStartDate(new Date(new Date().setDate(new Date().getDate() - 7)).toISOString().split("T")[0]);
                setEndDate(new Date().toISOString().split("T")[0]);
              }}
              className="px-3 py-1.5 rounded-full text-xs font-semibold border border-gray-200 text-gray-500 hover:bg-gray-50"
            >
              Last 7 days
            </button>
            <button
              onClick={() => {
                setStartDate(new Date(new Date().setDate(new Date().getDate() - 30)).toISOString().split("T")[0]);
                setEndDate(new Date().toISOString().split("T")[0]);
              }}
              className="px-3 py-1.5 rounded-full text-xs font-semibold border border-gray-200 text-gray-500 hover:bg-gray-50"
            >
              Last 30 days
            </button>
            <button
              onClick={() => {
                setStartDate(new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split("T")[0]);
                setEndDate(new Date().toISOString().split("T")[0]);
              }}
              className="px-3 py-1.5 rounded-full text-xs font-semibold bg-red-500 text-white hover:bg-red-600"
            >
              This month
            </button>
          </div>
        </div>
        
        {/* Metric Cards */}
        {pageData && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-400 mb-1">Page Name</p>
              <p className="text-xl font-black text-gray-900">{pageData.name}</p>
            </div>
            <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-400 mb-1">Followers</p>
              <p className="text-xl font-black text-gray-900">{pageData.followers_count?.toLocaleString()}</p>
              <p className="text-xs text-green-500 mt-1">↑ Active</p>
            </div>
            <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-400 mb-1">Fan Count</p>
              <p className="text-xl font-black text-gray-900">{pageData.fan_count?.toLocaleString()}</p>
              <p className="text-xs text-green-500 mt-1">↑ Active</p>
            </div>
            <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-400 mb-1">Total Posts</p>
              <p className="text-xl font-black text-gray-900">{posts.length}</p>
              <p className="text-xs text-gray-400 mt-1">This month</p>
            </div>
          </div>
        )}

    {/* Chart */}
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 mb-6">
          <h3 className="text-sm font-black text-gray-900 mb-1">Daily Performance</h3>
          <p className="text-xs text-gray-400 mb-4">
            {chartData.length > 0 ? "Fan count & followers from database" : "No data yet — click Sync Now to populate"}
          </p>
          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="fan_count" stroke="#ef4444" strokeWidth={2} dot={false} name="Fan Count" />
                <Line type="monotone" dataKey="followers_count" stroke="#6B2D8B" strokeWidth={2} dot={false} name="Followers" />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-48 flex items-center justify-center bg-gray-50 rounded-lg">
              <p className="text-xs text-gray-400">Click "Sync Now" to load chart data</p>
            </div>
          )}
        </div>

        {/* Recent Posts */}
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
          <h3 className="text-sm font-black text-gray-900 mb-4">Recent Posts</h3>
          <div className="space-y-3">
            {posts.slice(0, 5).map((post) => (
              <div key={post.id} className="border-b border-gray-50 pb-3 last:border-0">
                <p className="text-xs text-gray-700 leading-relaxed line-clamp-2">{post.message}</p>
                <p className="text-xs text-gray-400 mt-1">
                  {new Date(post.created_time).toLocaleDateString("en-US", {
                    year: "numeric",
                    month: "long",
                    day: "numeric",
                  })}
                </p>
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}