"use client";

import { useSession, signOut } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Legend
} from "recharts";
import Sidebar from "@/components/sidebar";
import FacebookPostCard from "@/components/FacebookPostCard";
import PostModal from "@/components/PostModal";

export default function DashboardPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();
const clientId = searchParams.get("clientId");
  const [pageData, setPageData] = useState<any>(null);
  const [posts, setPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeNav, setActiveNav] = useState("Overview");
  const [syncing, setSyncing] = useState(false);
const [syncMessage, setSyncMessage] = useState("");
const [chartData, setChartData] = useState<any[]>([]);
const [startDate, setStartDate] = useState("");
const [endDate, setEndDate] = useState("");
const [selectedPost, setSelectedPost] = useState<any>(null);
const [platform, setPlatform] = useState<"facebook" | "instagram">("facebook");
const [instagramPeriodTotals, setInstagramPeriodTotals] = useState<any>(null);
const [sidebarCollapsed, setSidebarCollapsed] = useState(false);


  const readJsonSafe = async (res: Response) => {
    const text = await res.text();
    if (!text) return {};
    try {
      return JSON.parse(text);
    } catch {
      return {};
    }
  };
  useEffect(() => {
    if (status === "unauthenticated") router.push("/login");
  }, [status, router]);

useEffect(() => {
  if (status === "authenticated" && clientId) {
    const pageUrl = `/api/meta/page?clientId=${clientId}&platform=${platform}`;

    const metricsParams = new URLSearchParams({
      clientId,
      platform,
    });

    if (startDate && endDate) {
      metricsParams.set("start", startDate);
      metricsParams.set("end", endDate);
    }

    const metricsUrl = `/api/meta/metrics?${metricsParams.toString()}`;

    const requests: Promise<any>[] = [
      fetch(pageUrl).then(readJsonSafe),
      fetch(metricsUrl).then(readJsonSafe),
    ];

    if (platform === "instagram" && startDate && endDate) {
      requests.push(
        fetch(
          `/api/meta/instagram-period-totals?clientId=${clientId}&start=${startDate}&end=${endDate}`
        ).then(readJsonSafe)
      );
    }

    Promise.all(requests)
      .then((results) => {
        const [pageRes, metricsRes, igTotalsRes] = results;

        setPageData(pageRes?.page || null);
        setPosts(Array.isArray(pageRes?.posts) ? pageRes.posts : []);
        setChartData(metricsRes?.metrics || []);
        setInstagramPeriodTotals(igTotalsRes || null);
        setLoading(false);
      })
      .catch(() => {
        setPageData(null);
        setPosts([]);
        setChartData([]);
        setInstagramPeriodTotals(null);
        setLoading(false);
      });
  }
}, [status, startDate, endDate, platform, clientId]);



const isInstagram = platform === "instagram";
const isFiltered = Boolean(startDate && endDate);

const engagementKey = isInstagram ? "accounts_engaged" : "page_post_engagements";
const viewsKey = isInstagram ? "reach" : "page_views_total";
const followersKey = isInstagram ? "follower_count" : "page_follows";

const insights = useMemo(() => {
  if (!chartData.length) return null;

  const first = chartData[0];
  const last = chartData[chartData.length - 1];

  const followerStart = Number(first?.[followersKey] || 0);
  const followerEnd = Number(last?.[followersKey] || 0);

  const growth = followerEnd - followerStart;
  const growthPct =
    followerStart > 0 ? ((growth / followerStart) * 100).toFixed(1) : "0";

  const engagementStart = Number(first?.[engagementKey] || 0);
  const engagementEnd = Number(last?.[engagementKey] || 0);

  let engagementTrend = "stable";
  if (engagementEnd > engagementStart) engagementTrend = "increasing";
  if (engagementEnd < engagementStart) engagementTrend = "decreasing";

  return {
    growth,
    growthPct,
    engagementTrend,
  };
}, [chartData, followersKey, engagementKey]);

if (status === "authenticated" && !clientId) {
  return (
    <div className="flex min-h-screen bg-gray-50">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed((prev) => !prev)}
      />
      <main
        className={`flex-1 p-6 transition-all duration-300 ${
          sidebarCollapsed ? "ml-20" : "ml-56"
        }`}
      >
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-8 text-center">
          <h2 className="text-lg font-black text-gray-900 mb-2">No client selected</h2>
          <p className="text-sm text-gray-500">
            Select a client from the sidebar to view their dashboard.
          </p>
        </div>
      </main>
    </div>
  );
}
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
    const res = await fetch("/api/meta/sync", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ clientId, platform }),
    });
    const data = await res.json();
    setSyncMessage(data.message || "Sync complete!");
  } catch {
    setSyncMessage("Sync failed. Please try again.");
  } finally {
    setSyncing(false);
  }
};

const handleBackfill = async () => {
  setSyncing(true);
  setSyncMessage("");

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
  start: "2025-01-01",
  end: "2026-04-30",
}),
        }),
      ];
    }

    if (platform === "instagram") {
      const end = new Date();
      end.setDate(end.getDate() - 1);

      const start = new Date(end);
      start.setDate(start.getDate() - 29);

      requests = [
        fetch("/api/meta/backfill", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
        body: JSON.stringify({
  clientId,
  platform: "instagram",
  start: start.toISOString().split("T")[0],
  end: end.toISOString().split("T")[0],
}),
        }),
      ];
    }


    const responses = await Promise.all(requests);
    const results = await Promise.all(responses.map((res) => res.json()));

    const messages = results.map((r) => r.message || r.error || "Done");
    setSyncMessage(messages.join(" | "));
  } catch {
    setSyncMessage("Backfill failed. Please try again.");
  } finally {
    setSyncing(false);
  }
};

const selectedStart = startDate ? new Date(startDate) : null;
const selectedEnd = endDate ? new Date(endDate) : null;

const yesterday = new Date();
yesterday.setDate(yesterday.getDate() - 1);

const effectiveEnd =
  isInstagram && selectedEnd
    ? new Date(Math.min(selectedEnd.getTime(), yesterday.getTime()))
    : selectedEnd;

const diffDays =
  selectedStart && effectiveEnd
    ? (effectiveEnd.getTime() - selectedStart.getTime()) / (1000 * 60 * 60 * 24)
    : 0;

const canShowInstagramFollowerChart =
  !isInstagram || !isFiltered || diffDays <= 30;

const followerPeriodTotal =
  chartData.length > 1
    ? Number(chartData[chartData.length - 1]?.[followersKey] || 0) -
      Number(chartData[0]?.[followersKey] || 0)
    : 0;

const viewsPeriodTotal = chartData.reduce(
  (sum: number, d: any) => sum + Number(d[viewsKey] || 0),
  0
);

const filteredPostsCount = isFiltered && selectedStart && selectedEnd
  ? posts.filter((post) => {
      const created = new Date(
        post.created_time || post.timestamp || post.created_at || ""
      );
      return !isNaN(created.getTime()) && created >= selectedStart && created <= selectedEnd;
    }).length
  : (isInstagram ? pageData?.media_count || 0 : posts.length);

const followersCardLabel = isFiltered
  ? "Gained in selected date range"
  : "Current total";

const postsCardLabel = isFiltered
  ? "Published in selected date range"
  : "All time";

const viewsCardLabel = isFiltered
  ? "Within selected date range"
  : "Overall total";

  return (
    <div className="flex min-h-screen bg-gray-50">
<Sidebar
  collapsed={sidebarCollapsed}
  onToggle={() => setSidebarCollapsed((prev) => !prev)}
/>
      {/* Main Content */}
<main
  className={`flex-1 p-6 transition-all duration-300 ${
    sidebarCollapsed ? "ml-20" : "ml-56"
  }`}
>        {/* Top bar */}
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-lg font-black text-gray-900">
Dashboard / <span className="text-gray-400 font-normal">{pageData?.name || "Client"}</span>            
</h1>
          </div>
          <div className="flex items-center gap-3">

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

            
           <button
  onClick={handleSync}
  disabled={syncing}
  className="px-4 py-1.5 rounded-full bg-red-500 text-white text-xs font-semibold disabled:opacity-50"
>
  {syncing ? "Syncing..." : "Sync Now"}
</button>


  <button
  onClick={handleBackfill}
  disabled={syncing}
  className="px-4 py-1.5 rounded-full border border-gray-200 text-xs font-semibold text-gray-600 disabled:opacity-50"
>
  {syncing ? "Loading..." : "Backfill History"}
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
<div className="mb-6">
  <p className="text-xs text-gray-500">
    {isFiltered ? (
      <>
        Showing performance from{" "}
        <span className="font-semibold text-gray-900">{startDate}</span> to{" "}
        <span className="font-semibold text-gray-900">{endDate}</span>
      </>
    ) : (
      <>
        Showing <span className="font-semibold text-gray-900">all time</span> totals
      </>
    )}
  </p>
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
  className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
    startDate === new Date(new Date().setDate(new Date().getDate() - 7)).toISOString().split("T")[0]
      ? "bg-red-500 text-white border-red-500"
      : "border-gray-200 text-gray-500 hover:bg-gray-50"
  }`}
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
  className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
    startDate === new Date(new Date().setDate(new Date().getDate() - 30)).toISOString().split("T")[0]
      ? "bg-red-500 text-white border-red-500"
      : "border-gray-200 text-gray-500 hover:bg-gray-50"
  }`}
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
  className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
    startDate === new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split("T")[0]
      ? "bg-red-500 text-white border-red-500"
      : "border-gray-200 text-gray-500 hover:bg-gray-50"
  }`}
>
  This month
</button>
<button
  onClick={() => {
    setStartDate("");
    setEndDate("");
  }}
  className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
    !startDate && !endDate
      ? "bg-red-500 text-white border-red-500"
      : "border-gray-200 text-gray-500 hover:bg-gray-50"
  }`}
>
  All time
</button>
</div>
</div>
        
        {/* Metric Cards */}
       {pageData && (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 mb-6">
            <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-400 mb-1">Page Name</p>
              <p className="text-xl font-black text-gray-900">{pageData.name}</p>
            </div>
            <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
             <p className="text-xs font-semibold uppercase tracking-wide text-gray-400 mb-1">
  Followers
</p>
<p className="text-xl font-black text-gray-900">
  {(isFiltered ? followerPeriodTotal : pageData.followers_count || 0).toLocaleString()}
</p>
<p className="text-xs text-gray-400 mt-1">
  {isFiltered ? "Gained in selected date range" : "Current total"}
</p>   
</div>
            <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-400 mb-1">
  Total Posts
</p>
<p className="text-xl font-black text-gray-900">
  {Number(filteredPostsCount || 0).toLocaleString()}
</p>
<p className="text-xs text-gray-400 mt-1">{postsCardLabel}</p>         
</div>
            <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
<p className="text-xs font-semibold uppercase tracking-wide text-gray-400 mb-1">
  {platform === "instagram" ? "Reach" : "Page Views"}
</p>              
<p className="text-xl font-black text-gray-900">
  {(
    platform === "instagram"
      ? (
          isFiltered
            ? Number(instagramPeriodTotals?.reach || 0)
            : chartData.reduce((sum: number, d: any) => sum + Number(d.reach || 0), 0)
        )
      : viewsPeriodTotal
  ).toLocaleString()}
</p>
              <p className="text-xs text-gray-400 mt-1">Within selected date range</p>
            </div>
          </div>
        )}

        {/* Insights Summary */}
{insights && (
  <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 mb-6">
    <h3 className="text-sm font-black text-gray-900 mb-4">
      Insights Summary
    </h3>

    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
      
      {/* Growth */}
      <div>
        <p className="text-gray-400 text-xs mb-1">Audience Growth</p>
        <p className="font-semibold text-gray-900">
          +{insights.growth.toLocaleString()} followers
        </p>
        <p className="text-xs text-gray-400">
          ({insights.growthPct}% increase)
        </p>
      </div>

      {/* Engagement Trend */}
      <div>
        <p className="text-gray-400 text-xs mb-1">Engagement Trend</p>
        <p className="font-semibold text-gray-900 capitalize">
          {insights.engagementTrend}
        </p>
      </div>

      {/* Content Activity */}
      <div>
        <p className="text-gray-400 text-xs mb-1">Content Activity</p>
        <p className="font-semibold text-gray-900">
          {filteredPostsCount} posts
        </p>
      </div>

    </div>
  </div>
)}

{/* Charts */}
<div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
  {/* Engagement & Page Views Chart */}
  <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
    <h3 className="text-sm font-black text-gray-900 mb-1">
      {platform === "instagram" ? "Engagement & Reach" : "Engagement & Page Views"}
    </h3>
    <p className="text-xs text-gray-400 mb-4">
      Daily trends within selected date range
    </p>

    {chartData.length > 0 ? (
      <ResponsiveContainer width="100%" height={220}>
        <LineChart data={chartData}>
          <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
          <XAxis dataKey="date" tick={{ fontSize: 10 }} />
        <YAxis
  tick={{ fontSize: 10 }}
  domain={[
    0,
    (dataMax: number) => {
      if (!dataMax) return 100;
      return Math.ceil(dataMax / 100) * 100;
    },
  ]}
/>
          <Tooltip />
          <Legend />
          <Line
            type="monotone"
            dataKey={engagementKey}
            stroke="#f59e0b"
            strokeWidth={2}
            dot={false}
            name={isInstagram ? "Accounts Engaged" : "Engagements"}
          />
          <Line
            type="monotone"
            dataKey={viewsKey}
            stroke="#10b981"
            strokeWidth={2}
            dot={false}
            name={isInstagram ? "Reach" : "Page Views"}
          />
        </LineChart>
      </ResponsiveContainer>
    ) : (
      <div className="h-48 flex items-center justify-center bg-gray-50 rounded-lg">
        <p className="text-xs text-gray-400">No data yet — click Sync Now</p>
      </div>
    )}
  </div>

  {/* Followers Chart */}
  <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
    <h3 className="text-sm font-black text-gray-900 mb-1">
      {platform === "instagram" ? "Followers Growth" : "Follower Count"}
    </h3>
    <p className="text-xs text-gray-400 mb-4">
      {platform === "instagram"
        ? "Total followers over time within selected date range"
        : "Daily new followers within selected date range"}
    </p>

    {chartData.length > 0 && canShowInstagramFollowerChart ? (
      <ResponsiveContainer width="100%" height={220}>
        <LineChart data={chartData}>
          <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
          <XAxis dataKey="date" tick={{ fontSize: 10 }} />
          <YAxis tick={{ fontSize: 10 }} />
          <Tooltip />
          <Legend />
          <Line
            type="monotone"
            dataKey={followersKey}
            stroke="#6B2D8B"
            strokeWidth={2}
            dot={false}
            name="Followers"
          />
        </LineChart>
      </ResponsiveContainer>
    ) : (
      <div className="h-48 flex items-center justify-center bg-gray-50 rounded-lg">
        <p className="text-xs text-gray-400">
          {platform === "instagram"
            ? "Instagram follower growth is only available for the last 30 days."
            : "No follower snapshot data yet"}
        </p>
      </div>
    )}
  </div>
</div>



{/* Recent Posts */}
<div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
  <h3 className="text-sm font-black text-gray-900 mb-4">Recent Posts</h3>
  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
    {posts.slice(0, 9).map((post) => (
      <FacebookPostCard
        key={post.id}
        post={post}
        pageData={pageData}
        onOpen={setSelectedPost}
      />
    ))}
  </div>
</div>

{/* Post Modal */}
{selectedPost && (
  <PostModal
    post={selectedPost}
    pageData={pageData}
    isOpen={!!selectedPost}
    onClose={() => setSelectedPost(null)}
  />
)}
      </main>
    </div>
  );
}
