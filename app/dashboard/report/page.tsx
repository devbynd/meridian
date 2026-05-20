"use client";

export const dynamic = "force-dynamic";

import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  BarChart,
  Bar,
} from "recharts";

type Platform = "facebook" | "instagram";
type PageData = {
  fan_count?: number;
  followers_count?: number;
  media_count?: number;
  name?: string;
};
type MetricDatum = {
  date?: string;
  [key: string]: string | number | null | undefined;
};
type PostDatum = {
  created_at?: string;
  created_time?: string;
  id?: string;
  message?: string;
  timestamp?: string;
};
type AudienceDatum = {
  label?: string;
  city?: string;
  value?: string | number | null;
};
type InstagramPeriodTotals = {
  accountsEngaged?: number;
  followerCount?: number;
  reach?: number;
};

function MetricCard({
  label,
  subtext,
  value,
}: {
  label: string;
  subtext?: string;
  value: string | number;
}) {
  return (
    <div
      className="border rounded-xl p-5"
      style={{ borderColor: "#f3f4f6" }}
    >
      <p
        className="text-xs uppercase mb-1"
        style={{ color: "#9ca3af" }}
      >
        {label}
      </p>

      <p className="text-2xl font-black">{value}</p>

      {subtext && (
        <p className="text-xs mt-1" style={{ color: "#9ca3af" }}>
          {subtext}
        </p>
      )}
    </div>
  );
}

function ReportPageContent() {
  const searchParams = useSearchParams();

  const clientId = searchParams.get("clientId");
  const platform =
    (searchParams.get("platform") as Platform) || "facebook";
  const start = searchParams.get("start") || "";
  const end = searchParams.get("end") || "";

  const reportRef = useRef<HTMLDivElement>(null);

  const [loading, setLoading] = useState(true);

  const [pageData, setPageData] = useState<PageData | null>(null);
  const [posts, setPosts] = useState<PostDatum[]>([]);
  const [chartData, setChartData] = useState<MetricDatum[]>([]);
  const [ageGenderData, setAgeGenderData] = useState<AudienceDatum[]>([]);
  const [topCitiesData, setTopCitiesData] = useState<AudienceDatum[]>([]);
  const [instagramPeriodTotals, setInstagramPeriodTotals] =
    useState<InstagramPeriodTotals | null>(null);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    if (!clientId) return;

    const readJsonSafe = async (res: Response) => {
      const text = await res.text();
      if (!text) return {};

      try {
        return JSON.parse(text);
      } catch {
        return {};
      }
    };

    const metricsParams = new URLSearchParams({
      clientId,
      platform,
    });

    if (start && end) {
      metricsParams.set("start", start);
      metricsParams.set("end", end);
    }

    const requests: Promise<Record<string, unknown>>[] = [
      fetch(`/api/meta/page?clientId=${clientId}&platform=${platform}`).then(
        readJsonSafe
      ),
      fetch(`/api/meta/metrics?${metricsParams.toString()}`).then(readJsonSafe),
      fetch(`/api/audience-breakdowns?clientId=${clientId}`).then(readJsonSafe),
    ];

    if (platform === "instagram" && start && end) {
      requests.push(
        fetch(
          `/api/meta/instagram-period-totals?clientId=${clientId}&start=${start}&end=${end}`
        ).then(readJsonSafe)
      );
    }

    Promise.all(requests)
      .then(([pageRes, metricsRes, audienceRes, igTotalsRes]) => {
        const metrics = Array.isArray(metricsRes.metrics)
          ? metricsRes.metrics
          : [];
        const sortedMetrics = [...metrics].sort(
          (a, b) =>
            new Date(String(a.date || "")).getTime() -
            new Date(String(b.date || "")).getTime()
        );

        setPageData((pageRes.page as PageData) || null);
        setPosts(
          Array.isArray(pageRes.posts) ? (pageRes.posts as PostDatum[]) : []
        );
        setChartData(sortedMetrics as MetricDatum[]);
        setAgeGenderData(
          Array.isArray(audienceRes.ageGenderBreakdown)
            ? (audienceRes.ageGenderBreakdown as AudienceDatum[])
            : []
        );
        setTopCitiesData(
          Array.isArray(audienceRes.topCities)
            ? (audienceRes.topCities as AudienceDatum[])
            : []
        );
        setInstagramPeriodTotals(
          igTotalsRes ? (igTotalsRes as InstagramPeriodTotals) : null
        );
        setLoading(false);
      })
      .catch(() => {
        setPageData(null);
        setPosts([]);
        setChartData([]);
        setAgeGenderData([]);
        setTopCitiesData([]);
        setInstagramPeriodTotals(null);
        setLoading(false);
      });
  }, [clientId, platform, start, end]);

  const handleExportPDF = async () => {
    if (!reportRef.current || exporting) return;

    setExporting(true);

    try {
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => resolve());
      });

      const pdf = new jsPDF("p", "mm", "a4");

      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin = 12;
      const contentWidth = pageWidth - margin * 2;
      const contentHeight = pageHeight - margin * 2;
      const sectionGap = 8;
      let y = margin;

      const renderSection = (section: HTMLElement) =>
        html2canvas(section, {
          scale: 1.5,
          useCORS: true,
          backgroundColor: "#ffffff",
          ignoreElements: (element) =>
            element.classList?.contains("no-export"),
          onclone: (clonedDocument) => {
            const style = clonedDocument.createElement("style");

            style.innerHTML = `
              * {
                color: #111827 !important;
                border-color: #e5e7eb !important;
                box-shadow: none !important;
                text-shadow: none !important;
              }

              body {
                background-color: #ffffff !important;
              }

              p, span, text, h1, h2, h3, h4, h5, h6 {
                color: #111827 !important;
                fill: #111827 !important;
              }

              svg text {
                fill: #111827 !important;
              }
            `;

            clonedDocument.head.appendChild(style);
          },
        });

      const addCanvasToPdf = (canvas: HTMLCanvasElement) => {
        if (!canvas.width || !canvas.height) return;

        const imgHeight = (canvas.height * contentWidth) / canvas.width;

        if (imgHeight <= contentHeight) {
          if (y > margin && y + imgHeight > pageHeight - margin) {
            pdf.addPage();
            y = margin;
          }

          pdf.addImage(
            canvas.toDataURL("image/png"),
            "PNG",
            margin,
            y,
            contentWidth,
            imgHeight
          );
          y += imgHeight + sectionGap;
          return;
        }

        let sourceY = 0;

        while (sourceY < canvas.height) {
          if (y > margin && pageHeight - margin - y < 20) {
            pdf.addPage();
            y = margin;
          }

          const availableHeight =
            y === margin ? contentHeight : pageHeight - margin - y;
          const sourceHeight = Math.min(
            canvas.height - sourceY,
            Math.floor((availableHeight * canvas.width) / contentWidth)
          );

          if (sourceHeight <= 0) {
            pdf.addPage();
            y = margin;
            continue;
          }

          const pageCanvas = document.createElement("canvas");
          pageCanvas.width = canvas.width;
          pageCanvas.height = sourceHeight;

          const context = pageCanvas.getContext("2d");
          if (!context) return;

          context.drawImage(
            canvas,
            0,
            sourceY,
            canvas.width,
            sourceHeight,
            0,
            0,
            canvas.width,
            sourceHeight
          );

          const pageImgHeight =
            (sourceHeight * contentWidth) / canvas.width;

          pdf.addImage(
            pageCanvas.toDataURL("image/png"),
            "PNG",
            margin,
            y,
            contentWidth,
            pageImgHeight
          );

          sourceY += sourceHeight;

          if (sourceY < canvas.height) {
            pdf.addPage();
            y = margin;
          } else {
            y += pageImgHeight + sectionGap;
          }
        }
      };

      const sections = Array.from(
        reportRef.current.querySelectorAll<HTMLElement>(
          "[data-pdf-section]"
        )
      );

      for (const section of sections) {
        const canvas = await renderSection(section);
        addCanvasToPdf(canvas);
      }

      pdf.save(
        `BYND-${pageData?.name || "Report"}-${platform}.pdf`
      );
    } catch (error) {
      console.error("PDF export failed:", error);
      window.alert(
        "PDF export failed. Please check the browser console for details."
      );
    } finally {
      setExporting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        Loading report...
      </div>
    );
  }

  const engagementKey =
    platform === "instagram"
      ? "accounts_engaged"
      : "page_post_engagements";

  const viewsKey =
    platform === "instagram"
      ? "reach"
      : "page_views_total";

  const followersKey =
    platform === "instagram"
      ? "follower_count"
      : "page_follows";

  const performanceConfig =
    platform === "instagram"
      ? {
          engagementLabel: "Accounts Engaged",
          followsLabel: "Follower Growth",
          viewsLabel: "Reach",
        }
      : {
          engagementLabel: "Engagements",
          followsLabel: "New Follows",
          viewsLabel: "Page Views",
        };

  const audienceConfig =
    platform === "instagram"
      ? {
          growthKey: "follower_count",
          growthLabel: "Follower Growth",
          totalFollowersKey: "follower_count",
          totalFollowersLabel: "Followers",
        }
      : {
          growthKey: "fan_count",
          growthLabel: "Fan Growth",
          totalFollowersKey: "followers_count",
          totalFollowersLabel: "Followers",
        };

  const selectedStart = start ? new Date(start) : null;
  const selectedEnd = end ? new Date(end) : null;
  const isFiltered = Boolean(start && end);

  const firstFollowerValue =
    chartData.length > 0 ? Number(chartData[0]?.[followersKey] || 0) : 0;

  const lastFollowerValue =
    chartData.length > 0
      ? Number(chartData[chartData.length - 1]?.[followersKey] || 0)
      : 0;

  const followerPeriodTotal =
    chartData.length > 1 ? lastFollowerValue - firstFollowerValue : 0;

  const totalEngagements = chartData.reduce(
    (sum, d) => sum + Number(d[engagementKey] || 0),
    0
  );

  const totalViews = chartData.reduce(
    (sum, d) => sum + Number(d[viewsKey] || 0),
    0
  );

  const dashboardFollowers = isFiltered
    ? followerPeriodTotal
    : Number(pageData?.followers_count || 0);

  const filteredPostsCount =
    isFiltered && selectedStart && selectedEnd
      ? posts.filter((post) => {
          const created = new Date(
            post.created_time || post.timestamp || post.created_at || ""
          );

          return (
            !Number.isNaN(created.getTime()) &&
            created >= selectedStart &&
            created <= selectedEnd
          );
        }).length
      : platform === "instagram"
      ? Number(pageData?.media_count || 0)
      : posts.length;

  const recentPosts = posts.slice(0, 9);

  const dashboardViews =
    platform === "instagram" && isFiltered
      ? Number(instagramPeriodTotals?.reach || 0)
      : totalViews;

  const avgEngagements =
    chartData.length > 0 ? Math.round(totalEngagements / chartData.length) : 0;

  const engagementRate =
    totalViews > 0 ? ((totalEngagements / totalViews) * 100).toFixed(1) : "0";

  const firstAudienceGrowthValue =
    chartData.length > 0
      ? Number(chartData[0]?.[audienceConfig.growthKey] || 0)
      : 0;

  const lastAudienceGrowthValue =
    chartData.length > 0
      ? Number(
          chartData[chartData.length - 1]?.[audienceConfig.growthKey] || 0
        )
      : 0;

  const latestAudienceFollowers =
    chartData.length > 0
      ? Number(
          chartData[chartData.length - 1]?.[
            audienceConfig.totalFollowersKey
          ] || 0
        )
      : 0;

  const totalNewFollows = Math.max(
    0,
    lastAudienceGrowthValue - firstAudienceGrowthValue
  );

  const avgDailyGrowth =
    chartData.length > 0 ? Math.round(totalNewFollows / chartData.length) : 0;

  const followerGrowthData = chartData.map((d, i) => {
    const previous = i > 0 ? chartData[i - 1] : null;
    const currentValue = Number(d[audienceConfig.growthKey] || 0);
    const previousValue = previous
      ? Number(previous[audienceConfig.growthKey] || 0)
      : 0;
    const dailyGrowth = i > 0 ? currentValue - previousValue : 0;

    return {
      ...d,
      daily_growth: dailyGrowth > 0 ? dailyGrowth : 0,
    };
  });

  const dashboardInsights =
    chartData.length > 0
      ? (() => {
          const first = chartData[0];
          const last = chartData[chartData.length - 1];
          const followerStart = Number(first?.[followersKey] || 0);
          const followerEnd = Number(last?.[followersKey] || 0);
          const growth = followerEnd - followerStart;
          const growthPct =
            followerStart > 0
              ? ((growth / followerStart) * 100).toFixed(1)
              : "0";
          const engagementStart = Number(first?.[engagementKey] || 0);
          const engagementEnd = Number(last?.[engagementKey] || 0);
          let engagementTrend = "stable";

          if (engagementEnd > engagementStart) {
            engagementTrend = "increasing";
          }

          if (engagementEnd < engagementStart) {
            engagementTrend = "decreasing";
          }

          return {
            engagementTrend,
            growth,
            growthPct,
          };
        })()
      : null;

  return (
<div
  className="min-h-screen p-6"
  style={{
    backgroundColor: "#f3f4f6",
    color: "#111827",
  }}
> <div className="max-w-6xl mx-auto mb-4 flex justify-end">
  <button
    type="button"
    onClick={handleExportPDF}
    disabled={exporting}
    className="no-export px-4 py-2 rounded-full bg-black text-white text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
  >
    {exporting ? "Preparing PDF..." : "Download PDF"}
  </button>
</div>

     <div
  ref={reportRef}
  className="max-w-6xl mx-auto rounded-2xl p-8"
  style={{
    backgroundColor: "#ffffff",
    color: "#111827",
  }}
>
        <div className="mb-10 pb-3" data-pdf-section>
          <h1
            className="text-3xl font-black"
            style={{ color: "#111827" }}
          >
            BYND Digital Report
          </h1>

          <p
            className="text-sm mt-2"
            style={{ color: "#6b7280" }}
          >
            {pageData?.name || "Client"}
          </p>

          <div
            className="flex gap-4 mt-3 text-xs leading-5"
            style={{ color: "#9ca3af" }}
          >
            <span>Platform: {platform}</span>
            <span>
              Date: {start || "All"} to {end || "All"}
            </span>
          </div>
        </div>

        {/* DASHBOARD */}

        <div className="mb-10" data-pdf-section>
          <h2 className="text-lg font-black mb-4">
            Dashboard Summary
          </h2>

          <div className="grid grid-cols-4 gap-4">
            <MetricCard
              label="Page Name"
              value={pageData?.name || "Client"}
            />
            <MetricCard
              label="Followers"
              subtext={
                isFiltered
                  ? "Gained in selected date range"
                  : "Current total"
              }
              value={dashboardFollowers.toLocaleString()}
            />
            <MetricCard
              label="Total Posts"
              subtext={
                isFiltered
                  ? "Published in selected date range"
                  : "All time"
              }
              value={filteredPostsCount.toLocaleString()}
            />
            <MetricCard
              label={
                platform === "instagram" ? "Reach" : "Page Views"
              }
              subtext="Within selected date range"
              value={dashboardViews.toLocaleString()}
            />
          </div>
        </div>

        {dashboardInsights && (
          <div className="mb-10" data-pdf-section>
            <h2 className="text-lg font-black mb-4">
              Dashboard Insights
            </h2>

            <div className="grid grid-cols-3 gap-4">
              <MetricCard
                label="Audience Growth"
                subtext={`${dashboardInsights.growthPct}% increase`}
                value={`${
                  dashboardInsights.growth >= 0 ? "+" : ""
                }${dashboardInsights.growth.toLocaleString()} followers`}
              />
              <MetricCard
                label="Engagement Trend"
                value={dashboardInsights.engagementTrend}
              />
              <MetricCard
                label="Content Activity"
                value={`${filteredPostsCount.toLocaleString()} posts`}
              />
            </div>
          </div>
        )}

        {/* PERFORMANCE */}

        <div className="mb-10" data-pdf-section>
          <h2 className="text-lg font-black mb-4">
            Performance Summary
          </h2>

          <div className="grid grid-cols-4 gap-4">
            <MetricCard
              label={`Total ${performanceConfig.engagementLabel}`}
              subtext="This period"
              value={totalEngagements.toLocaleString()}
            />
            <MetricCard
              label={`Total ${performanceConfig.viewsLabel}`}
              subtext="This period"
              value={totalViews.toLocaleString()}
            />
            <MetricCard
              label={performanceConfig.followsLabel}
              subtext="This period"
              value={Number(followerPeriodTotal || 0).toLocaleString()}
            />
            <MetricCard
              label={`Avg Daily ${performanceConfig.engagementLabel}`}
              subtext="Per day"
              value={avgEngagements.toLocaleString()}
            />
          </div>
        </div>

        <div className="mb-10" data-pdf-section>
          <h2 className="text-lg font-black mb-4">
            Performance Insights
          </h2>

          <div className="grid grid-cols-3 gap-4">
            <MetricCard
              label={`Total ${performanceConfig.engagementLabel}`}
              subtext="This period"
              value={totalEngagements.toLocaleString()}
            />
            <MetricCard
              label={`Total ${performanceConfig.viewsLabel}`}
              subtext="This period"
              value={totalViews.toLocaleString()}
            />
            <MetricCard
              label="Engagement Rate"
              subtext={`${performanceConfig.engagementLabel} divided by ${performanceConfig.viewsLabel}`}
              value={`${engagementRate}%`}
            />
          </div>
        </div>

        <div className="mb-12" data-pdf-section>
          <h2 className="text-lg font-black mb-4">
            Daily {performanceConfig.engagementLabel}
          </h2>

          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" />
              <YAxis />
              <Tooltip />
              <Legend />
              <Bar
                dataKey={engagementKey}
                fill="#f59e0b"
                name={performanceConfig.engagementLabel}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="mb-12" data-pdf-section>
          <h2 className="text-lg font-black mb-4">
            Daily {performanceConfig.viewsLabel}
          </h2>

          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" />
              <YAxis />
              <Tooltip />
              <Legend />
              <Line
                type="monotone"
                dataKey={viewsKey}
                stroke="#10b981"
                strokeWidth={2}
                dot={false}
                name={performanceConfig.viewsLabel}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* DASHBOARD CHARTS */}

        <div className="mb-12" data-pdf-section>
          <h2 className="text-lg font-black mb-4">
            {platform === "instagram"
              ? "Engagement & Reach"
              : "Engagement & Page Views"}
          </h2>

          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" />
              <YAxis />
              <Tooltip />
              <Legend />
              <Line
                type="monotone"
                dataKey={engagementKey}
                stroke="#f59e0b"
                strokeWidth={2}
                dot={false}
                name={
                  platform === "instagram"
                    ? "Accounts Engaged"
                    : "Engagements"
                }
              />
              <Line
                type="monotone"
                dataKey={viewsKey}
                stroke="#10b981"
                strokeWidth={2}
                dot={false}
                name={
                  platform === "instagram" ? "Reach" : "Page Views"
                }
              />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="mb-12" data-pdf-section>
          <h2 className="text-lg font-black mb-4">
            {platform === "instagram"
              ? "Followers Growth"
              : "Follower Count"}
          </h2>

          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" />
              <YAxis />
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
        </div>

      
     
        {/* AUDIENCE */}

        <div className="mb-10" data-pdf-section>
          <h2 className="text-lg font-black mb-4">
            Audience Summary
          </h2>

          <div className="grid grid-cols-3 gap-4">
            <MetricCard
              label={`Total ${audienceConfig.totalFollowersLabel}`}
              subtext="Current count"
              value={latestAudienceFollowers.toLocaleString()}
            />
            <MetricCard
              label={
                platform === "instagram" ? "New Followers" : "New Fans"
              }
              subtext="This period"
              value={totalNewFollows.toLocaleString()}
            />
            <MetricCard
              label="Avg Daily Growth"
              subtext="Per day"
              value={avgDailyGrowth.toLocaleString()}
            />
          </div>
        </div>

        <div className="mb-10" data-pdf-section>
          <h2 className="text-lg font-black mb-4">
            Audience Insights
          </h2>

          <div className="grid grid-cols-3 gap-4">
            <MetricCard
              label="Current Audience"
              subtext={`Total ${audienceConfig.totalFollowersLabel.toLowerCase()}`}
              value={latestAudienceFollowers.toLocaleString()}
            />
            <MetricCard
              label="Audience Growth"
              subtext={`New ${
                platform === "instagram" ? "followers" : "fans"
              } this period`}
              value={`+${totalNewFollows.toLocaleString()}`}
            />
            <MetricCard
              label="Avg Daily Growth"
              subtext="Per day"
              value={avgDailyGrowth.toLocaleString()}
            />
          </div>
        </div>

        <div className="mb-12" data-pdf-section>
          <h2 className="text-lg font-black mb-4">
            {audienceConfig.growthLabel}
          </h2>

          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={followerGrowthData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" />
              <YAxis />
              <Tooltip />
              <Legend />
              <Bar
                dataKey="daily_growth"
                fill="#6B2D8B"
                name={
                  platform === "instagram" ? "New Followers" : "New Fans"
                }
              />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="mb-12" data-pdf-section>
          <h2 className="text-lg font-black mb-4">
            Total {audienceConfig.totalFollowersLabel} Over Time
          </h2>

          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" />
              <YAxis />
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
        </div>

        <div className="grid grid-cols-2 gap-6" data-pdf-section>
          <div>
            <h2 className="text-lg font-black mb-4">
              Age & Gender Breakdown
            </h2>

            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={ageGenderData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="label" />
                <YAxis />
                <Tooltip />

                <Bar
                  dataKey="value"
                  fill="#6B2D8B"
                />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div>
            <h2 className="text-lg font-black mb-4">
              Top Cities
            </h2>

            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={topCitiesData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="city" />
                <YAxis />
                <Tooltip />

                <Bar
                  dataKey="value"
                  fill="#10b981"
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
export default function ReportPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-white">
          <div className="text-sm text-gray-400">Loading report...</div>
        </div>
      }
    >
      <ReportPageContent />
    </Suspense>
  );
}