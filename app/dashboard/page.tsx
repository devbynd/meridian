"use client";

import TopNavbar from "@/components/top-navbar";
import DashboardSkeleton from "@/components/skeletons/DashboardSkeleton";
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
} from "recharts";
import Sidebar from "@/components/sidebar";
import FacebookPostCard from "@/components/FacebookPostCard";
import PostModal from "@/components/PostModal";
import InsightsSummary from "@/components/insights-summary";
import { useRef } from "react";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";

type Platform = "facebook" | "instagram";

function DashboardPageContent() {
  const { status } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();


  const clientId = searchParams.get("clientId");
  const [pageData, setPageData] = useState<any>(null);
  const [posts, setPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState("");
  const [chartData, setChartData] = useState<any[]>([]);
  const [availablePlatforms, setAvailablePlatforms] = useState<Platform[]>([]);
  

const [startDate, setStartDate] = useState(
  new Date(new Date().getFullYear(), new Date().getMonth(), 1)
    .toISOString()
    .split("T")[0]
);

const [endDate, setEndDate] = useState(
  new Date().toISOString().split("T")[0]
);

const [appliedStartDate, setAppliedStartDate] = useState(startDate);
const [appliedEndDate, setAppliedEndDate] = useState(endDate);
  const [selectedPost, setSelectedPost] = useState<any>(null);
  const [platform, setPlatform] = useState<Platform>("facebook");
  const [instagramPeriodTotals, setInstagramPeriodTotals] = useState<any>(null);
  
 
  
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const reportRef = useRef<HTMLDivElement>(null);

  const readJsonSafe = async (res: Response) => {
    const text = await res.text();
    if (!text) return {};

    try {
      return JSON.parse(text);
    } catch {
      return {};
    }
  };

  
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
  if (
    availablePlatforms.length > 0 &&
    !availablePlatforms.includes(platform)
  ) {
    setPlatform(availablePlatforms[0] as "facebook" | "instagram");
  }
}, [availablePlatforms, platform]);

  useEffect(() => {
    if (status !== "authenticated" || !clientId) return;

    setLoading(true);

    const pageUrl = `/api/meta/page?clientId=${clientId}&platform=${platform}`;

    const metricsParams = new URLSearchParams({
      clientId,
      platform,
    });

   if (appliedStartDate && appliedEndDate) {
  metricsParams.set("start", appliedStartDate);
  metricsParams.set("end", appliedEndDate);
}

    const metricsUrl = `/api/meta/metrics?${metricsParams.toString()}`;

    const requests: Promise<any>[] = [
      fetch(pageUrl).then(readJsonSafe),
      fetch(metricsUrl).then(readJsonSafe),
    ];

    if (
  platform === "instagram" &&
  appliedStartDate &&
  appliedEndDate
) {
      requests.push(
        fetch(
          `/api/meta/instagram-period-totals?clientId=${clientId}&start=${appliedStartDate}&end=${appliedEndDate}`
        ).then(readJsonSafe)
      );
    }

    Promise.all(requests)
      .then((results) => {
        const [pageRes, metricsRes, igTotalsRes] = results;

        setPageData(pageRes?.page || null);
        setPosts(Array.isArray(pageRes?.posts) ? pageRes.posts : []);
setAvailablePlatforms((prev) =>
  pageRes?.availablePlatforms?.length ? pageRes.availablePlatforms : prev
);        setChartData(metricsRes?.metrics || []);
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
}, [status, clientId, platform, appliedStartDate, appliedEndDate]);

  const isInstagram = platform === "instagram";
const isFiltered = Boolean(appliedStartDate && appliedEndDate);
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
        Select a client from the sidebar to view their dashboard.
      </p>
    </div>
  </div>
  
</main>
      </div>
    );
  }
if (status === "loading" || loading) {
  return <DashboardSkeleton />;
}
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
      setSyncMessage(data.message || data.error || "Sync complete!");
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
      ? (effectiveEnd.getTime() - selectedStart.getTime()) /
        (1000 * 60 * 60 * 24)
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

  const filteredPostsCount =
    isFiltered && selectedStart && selectedEnd
      ? posts.filter((post) => {
          const created = new Date(
            post.created_time || post.timestamp || post.created_at || ""
          );

          return (
            !isNaN(created.getTime()) &&
            created >= selectedStart &&
            created <= selectedEnd
          );
        }).length
      : isInstagram
      ? pageData?.media_count || 0
      : posts.length;

  const postsCardLabel = isFiltered
    ? "Published in selected date range"
    : "All time";

 const handleExportPDF = async () => {
  if (!reportRef.current) return;

  const target = reportRef.current;

  const originalStyles = target.getAttribute("style");

  target.setAttribute(
    "style",
    `
      background-color: #ffffff !important;
      color: #111827 !important;
      font-family: Arial, sans-serif !important;
    `
  );

  const canvas = await html2canvas(target, {
    scale: 2,
    useCORS: true,
    backgroundColor: "#ffffff",
    ignoreElements: (element) => element.classList?.contains("no-export"),
    onclone: (clonedDocument) => {
      const style = clonedDocument.createElement("style");

      style.innerHTML = `
        * {
          color: #111827 !important;
          border-color: #e5e7eb !important;
          box-shadow: none !important;
          text-shadow: none !important;
        }

        body, div, section, article, main {
          background-color: #ffffff !important;
        }

        p, span, text, h1, h2, h3, h4, h5, h6 {
          color: #111827 !important;
          fill: #111827 !important;
        }

        .recharts-cartesian-grid line {
          stroke: #e5e7eb !important;
        }

        .recharts-line path {
          stroke: inherit !important;
        }

        svg text {
          fill: #111827 !important;
        }
      `;

      clonedDocument.head.appendChild(style);
    },
  });

  if (originalStyles) {
    target.setAttribute("style", originalStyles);
  } else {
    target.removeAttribute("style");
  }

  const imgData = canvas.toDataURL("image/png");

  const pdf = new jsPDF("p", "mm", "a4");
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();

  const imgWidth = pageWidth;
  const imgHeight = (canvas.height * imgWidth) / canvas.width;

  let heightLeft = imgHeight;
  let position = 0;

  pdf.addImage(imgData, "PNG", 0, position, imgWidth, imgHeight);
  heightLeft -= pageHeight;

  while (heightLeft > 0) {
    position = heightLeft - imgHeight;
    pdf.addPage();
    pdf.addImage(imgData, "PNG", 0, position, imgWidth, imgHeight);
    heightLeft -= pageHeight;
  }

  pdf.save(`BYND-${pageData?.name || "Report"}-${platform}.pdf`);
};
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
  <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between mb-6">
          <div>
            <h1 className="text-lg font-black text-[var(--text-main)]">
              Dashboard /{" "}
              <span className="text-[var(--text-muted)] font-normal">
                {pageData?.name || "Client"}
              </span>
            </h1>
          </div>

        <div className="flex items-center gap-3">

  {(availablePlatforms.length === 0 || availablePlatforms.includes("facebook")) && (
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

  {(availablePlatforms.length === 0 || availablePlatforms.includes("instagram")) && (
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


    <button
      onClick={handleSync}
      disabled={syncing}
      className="px-4 py-1.5 rounded-full bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white text-xs font-semibold transition disabled:opacity-50"
    >
      {syncing ? "Syncing..." : "Sync Now"}
    </button>

    <button
      onClick={() => {
        const params = new URLSearchParams({
          clientId: clientId || "",
          platform,
          start: startDate,
          end: endDate,
        });

        window.open(`/dashboard/report?${params.toString()}`, "_blank");
      }}
      className="px-4 py-1.5 rounded-full border border-[var(--border-soft)] text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--card-bg)] transition disabled:opacity-50"
    >
      Export Full Report
    </button>

    <button
      onClick={handleBackfill}
      disabled={syncing}
      className="px-4 py-1.5 rounded-full border border-[var(--border-soft)] text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--card-bg)] transition disabled:opacity-50"
    >
      {syncing ? "Loading..." : "Backfill History"}
    </button>
  
</div>
</div>

        <div className="bg-green-50 border border-green-100 rounded-lg px-4 py-2.5 mb-6 flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-green-400"></div>
          <p className="text-xs text-green-700">
            Connected to Meta Graph API. Data pulled successfully.
          </p>
        </div>

        {syncMessage && (
          <div className="bg-blue-50 border border-blue-100 rounded-lg px-4 py-2.5 mb-6">
            <p className="text-xs text-blue-700">{syncMessage}</p>
          </div>
        )}

        <div className="mb-6">
         <p className="text-sm text-[var(--text-muted)] mb-4">
  Showing performance from{" "}
  <span className="font-semibold text-[var(--text-main)]">
    {formatDisplayDate(appliedStartDate)}
  </span>{" "}
  to{" "}
  <span className="font-semibold text-[var(--text-main)]">
    {formatDisplayDate(appliedEndDate)}
  </span>
</p>
        </div>

        <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm px-5 py-3 mb-6 flex flex-col gap-4 lg:flex-row lg:items-center">
<p className="text-xs font-semibold text-[var(--text-main)]">Date Range:</p>
       <div className="flex items-center gap-2">
  <input
    type="date"
    value={startDate}
    onChange={(e) => setStartDate(e.target.value)}
    className="border border-[var(--border-soft)] bg-[var(--app-bg)] text-[var(--text-main)] rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
  />

  <span className="text-xs text-[var(--text-muted)]">
    to
  </span>

  <input
    type="date"
    value={endDate}
    onChange={(e) => setEndDate(e.target.value)}
    className="border border-[var(--border-soft)] bg-[var(--app-bg)] text-[var(--text-main)] rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
  />
</div><div className="flex gap-2 ml-auto">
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
    }}
    className="px-3 py-1.5 rounded-full text-xs font-semibold border border-gray-200 text-[var(--text-muted)] hover:bg-[var(--primary-hover)]"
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
    }}
    className="px-3 py-1.5 rounded-full text-xs font-semibold border border-gray-200 text-[var(--text-muted)] hover:bg-[var(--primary-hover)]"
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
      
    }}
    className="px-3 py-1.5 rounded-full text-xs font-semibold border border-gray-200 text-[var(--text-muted)] hover:bg-[var(--primary-hover)]"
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
  }}
  className="px-3 py-1.5 rounded-full text-xs font-semibold bg-[var(--primary)] text-white"
>
  All time
</button>

  <button
    onClick={() => {
      setAppliedStartDate(startDate);
      setAppliedEndDate(endDate);
    }}
    className="px-4 py-1.5 rounded-full text-xs font-semibold bg-[var(--primary)] text-white hover:bg-[var(--primary-hover)] transition"
  >
    Apply
  </button>
</div>
        </div>

<div ref={reportRef}>

        {pageData && (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
            <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-4">
           <p
  className="text-xl font-black text-[var(--text-main)] line-clamp-2 break-words"
  title={pageData.name}
>
  {pageData.name}
</p>
            </div>

            <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)] mb-1">
                Followers
              </p>
              <p className="text-xl font-black text-[var(--text-main)]">
                {(
                  isFiltered
                    ? followerPeriodTotal
                    : pageData.followers_count || 0
                ).toLocaleString()}
              </p>
              <p className="text-xs text-[var(--text-muted)] mt-1">
                {isFiltered ? "Gained in selected date range" : "Current total"}
              </p>
            </div>

            <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)] mb-1">
                Total Posts
              </p>
              <p className="text-xl font-black text-[var(--text-main)]">
                {Number(filteredPostsCount || 0).toLocaleString()}
              </p>
              <p className="text-xs text-[var(--text-muted)] mt-1">{postsCardLabel}</p>
            </div>

            <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)] mb-1">
                {platform === "instagram" ? "Reach" : "Page Views"}
              </p>
              <p className="text-xl font-black text-[var(--text-main)]">
                {(
                  platform === "instagram"
                    ? isFiltered
                      ? Number(instagramPeriodTotals?.reach || 0)
                      : chartData.reduce(
                          (sum: number, d: any) => sum + Number(d.reach || 0),
                          0
                        )
                    : viewsPeriodTotal
                ).toLocaleString()}
              </p>
              <p className="text-xs text-[var(--text-muted)] mt-1">
                Within selected date range
              </p>
            </div>
          </div>
        )}

        {insights && (
          <InsightsSummary
            title="Insights Summary"
            items={[
              {
                label: "Audience Growth",
                value: `${insights.growth >= 0 ? "+" : ""}${insights.growth.toLocaleString()} followers`,
                subtext: `${insights.growthPct}% increase`,
              },
              {
                label: "Engagement Trend",
                value: insights.engagementTrend,
              },
              {
                label: "Content Activity",
                value: `${filteredPostsCount} posts`,
              },
            ]}
          />
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-5">
            <h3 className="text-sm font-black text-[var(--text-main)] mb-1">
              {platform === "instagram"
                ? "Engagement & Reach"
                : "Engagement & Page Views"}
            </h3>
            <p className="text-xs text-[var(--text-muted)] mb-4">
              Daily trends within selected date range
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
                  <Tooltip
  labelFormatter={(label) => formatDisplayDate(String(label))}
/>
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
              <div className="h-48 flex items-center justify-center bg-[var(--app-bg)] rounded-lg">
                <p className="text-xs text-[var(--text-muted)]">
                  No data yet. Click Sync Now.
                </p>
              </div>
            )}
          </div>

          <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-5">
            <h3 className="text-sm font-black text-[var(--text-main)] mb-1">
              {platform === "instagram" ? "Followers Growth" : "Follower Count"}
            </h3>
            <p className="text-xs text-[var(--text-muted)] mb-4">
              {platform === "instagram"
                ? "Total followers over time within selected date range"
                : "Daily new followers within selected date range"}
            </p>

            {chartData.length > 0 && canShowInstagramFollowerChart ? (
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
                    dataKey={followersKey}
                    stroke="#6B2D8B"
                    strokeWidth={2}
                    dot={false}
                    name="Followers"
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-48 flex items-center justify-center bg-[var(--app-bg)] rounded-lg">
                <p className="text-xs text-[var(--text-muted)]">
                  {platform === "instagram"
                    ? "Instagram follower growth is only available for the last 30 days."
                    : "No follower snapshot data yet"}
                </p>
              </div>
            )}
          </div>
        </div>
  </div>

        <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-5">
          <h3 className="text-sm font-black text-[var(--text-main)] mb-4">Recent Posts</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {posts.slice(0, 12).map((post) => (
              <FacebookPostCard
                key={post.id}
                post={post}
                pageData={pageData}
                onOpen={setSelectedPost}
              />
            ))}
          </div>
        </div>

        {selectedPost && (
          <PostModal
            post={selectedPost}
            pageData={pageData}
            isOpen={!!selectedPost}
            onClose={() => setSelectedPost(null)}
          />
        )}
        </div>
      </main>
    </div>
  );
}
export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <DashboardSkeleton/>
      }
    >
      <DashboardPageContent />
    </Suspense>
  );
}