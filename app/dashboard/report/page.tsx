"use client";
import { ratePresentation } from "@/lib/meta/engagement-rate";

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
  ageGroup?: string;
  gender?: string;
  city?: string;
  value?: string | number | null;
};
type InstagramPeriodTotals = {
  accountsEngaged?: number;
  followerCount?: number;
  reach?: number;
  dailyMetrics?: MetricDatum[];
};

const DEFAULT_REPORT_ITEMS = [
  "overview.totalFollowers",
  "overview.newFollowers",
  "overview.totalPosts",
  "overview.views",
  "overview.audienceGrowth",
  "overview.engagementTrend",
  "overview.contentActivity",
  "overview.engagementChart",
  "overview.followersChart",
  "performance.totalEngagements",
  "performance.totalViews",
  "performance.newFollows",
  "performance.engagementRate",
  "performance.engagementChart",
  "performance.viewsChart",
  "audience.totalFollowers",
  "audience.newFollowers",
  "audience.avgDailyGrowth",
  "audience.dailyFollowersChart",
  "audience.ageChart",
  "audience.genderChart",
  "audience.citiesChart",
] as const;

function formatReportDate(value: string, includeYear = true) {
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  const date = new Date(year, month - 1, day);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    ...(includeYear ? { year: "numeric" as const } : {}),
  });
}

const formatChartDate = (value: string | number) =>
  formatReportDate(String(value), false);

const formatTooltipDate = (value: unknown) =>
  formatReportDate(String(value ?? ""), true);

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
    <div className="rounded-xl border border-edge p-5">
      <p className="text-xs uppercase mb-1 text-muted">
        {label}
      </p>

      <p className="text-2xl font-black">{value}</p>

      {subtext && (
        <p className="text-xs mt-1 text-muted">
          {subtext}
        </p>
      )}
    </div>
  );
}

function ReportPageContent() {
  const searchParams = useSearchParams();

  const clientId = searchParams.get("clientId");
  const platform = (searchParams.get("platform") as Platform) || "facebook";
  const start = searchParams.get("start") || "";
  const end = searchParams.get("end") || "";
  const includeParam = searchParams.get("include");
  const includedItems = new Set(
    includeParam
      ? includeParam.split(",").filter(Boolean)
      : DEFAULT_REPORT_ITEMS,
  );
  const isIncluded = (itemId: string) => includedItems.has(itemId);

  const reportRef = useRef<HTMLDivElement>(null);

  const [loading, setLoading] = useState(true);

  const [pageData, setPageData] = useState<PageData | null>(null);
  const [posts, setPosts] = useState<PostDatum[]>([]);
  const [engagementRate, setEngagementRate] = useState<number | null>(null);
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
      includeRate: "1",
      clientId,
      platform,
    });

    if (start && end) {
      metricsParams.set("start", start);
      metricsParams.set("end", end);
    }

    const requests: Promise<Record<string, unknown>>[] = [
      fetch(`/api/meta/page?clientId=${clientId}&platform=${platform}`).then(
        readJsonSafe,
      ),
      fetch(`/api/meta/metrics?${metricsParams.toString()}`).then(readJsonSafe),
      fetch(
        `/api/audience-breakdowns?clientId=${clientId}&platform=${platform}`,
      ).then(readJsonSafe),
    ];

    if (platform === "instagram" && start && end) {
      requests.push(
        fetch(
          `/api/meta/instagram-period-totals?clientId=${clientId}&start=${start}&end=${end}`,
        ).then(readJsonSafe),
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
            new Date(String(b.date || "")).getTime(),
        );

        setPageData((pageRes.page as PageData) || null);
        setPosts(
          Array.isArray(pageRes.posts) ? (pageRes.posts as PostDatum[]) : [],
        );
        const rate = (platform === "instagram" ? igTotalsRes : metricsRes)?.engagementRate;
        setEngagementRate(typeof rate === "number" ? rate : null);
        setChartData(sortedMetrics as MetricDatum[]);
        setAgeGenderData(
          Array.isArray(audienceRes.ageGenderBreakdown)
            ? (audienceRes.ageGenderBreakdown as AudienceDatum[])
            : [],
        );
        setTopCitiesData(
          Array.isArray(audienceRes.topCities)
            ? (audienceRes.topCities as AudienceDatum[])
            : [],
        );
        setInstagramPeriodTotals(
          igTotalsRes ? (igTotalsRes as InstagramPeriodTotals) : null,
        );
        setLoading(false);
      })
      .catch(() => {
        setPageData(null);
        setPosts([]);
        setChartData([]);
        setEngagementRate(null);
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
            imgHeight,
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
            Math.floor((availableHeight * canvas.width) / contentWidth),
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
            sourceHeight,
          );

          const pageImgHeight = (sourceHeight * contentWidth) / canvas.width;

          pdf.addImage(
            pageCanvas.toDataURL("image/png"),
            "PNG",
            margin,
            y,
            contentWidth,
            pageImgHeight,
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
        reportRef.current.querySelectorAll<HTMLElement>("[data-pdf-section]"),
      );

      for (const section of sections) {
        const canvas = await renderSection(section);
        addCanvasToPdf(canvas);
      }

      pdf.save(`BYND-${pageData?.name || "Report"}-${platform}.pdf`);
    } catch (error) {
      console.error("PDF export failed:", error);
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
    platform === "instagram" ? "accounts_engaged" : "page_post_engagements";

  const viewsKey = platform === "instagram" ? "reach" : "page_views_total";

  const followersKey =
    platform === "instagram" ? "follower_count" : "page_daily_follows";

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

  const audienceConfig = {
    growthKey: followersKey,
    growthLabel: "Daily New Followers",
    totalFollowersLabel: "Followers",
  };

  const selectedStart = start ? new Date(start) : null;
  const selectedEnd = end ? new Date(end) : null;
  const isFiltered = Boolean(start && end);

  const instagramDailyMetrics = Array.isArray(
    instagramPeriodTotals?.dailyMetrics,
  )
    ? instagramPeriodTotals.dailyMetrics
    : [];
  const effectiveChartData =
    platform === "instagram" && instagramDailyMetrics.length > 0
      ? instagramDailyMetrics
      : chartData;

  const followerGrowthData = effectiveChartData
    .filter(
      (row) => row[followersKey] !== undefined && row[followersKey] !== null,
    )
    .map((row) => ({
      ...row,
      daily_growth: Math.max(0, Number(row[followersKey]) || 0),
    }));

  const followerPeriodTotal = followerGrowthData.reduce(
    (sum, row) => sum + Number(row.daily_growth || 0),
    0,
  );

  const storedEngagements = effectiveChartData.reduce(
    (sum, d) => sum + Number(d[engagementKey] || 0),
    0,
  );

  const storedViews = effectiveChartData.reduce(
    (sum, d) => sum + Number(d[viewsKey] || 0),
    0,
  );

  const totalEngagements =
    platform === "instagram" && instagramPeriodTotals
      ? Math.max(0, Number(instagramPeriodTotals.accountsEngaged || 0))
      : storedEngagements;
  const totalViews =
    platform === "instagram" && instagramPeriodTotals
      ? Math.max(0, Number(instagramPeriodTotals.reach || 0))
      : storedViews;
  const totalFollowers = Math.max(
    0,
    Number(pageData?.followers_count ?? pageData?.fan_count ?? 0),
  );

  const filteredPostsCount =
    isFiltered && selectedStart && selectedEnd
      ? posts.filter((post) => {
          const created = new Date(
            post.created_time || post.timestamp || post.created_at || "",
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

  const dashboardViews = totalViews;
  const rateInfo = ratePresentation(platform, engagementRate, effectiveChartData);

  const latestAudienceFollowers = totalFollowers;
  const totalNewFollows = followerPeriodTotal;
  const avgDailyGrowth = Number(
    (totalNewFollows / Math.max(1, followerGrowthData.length)).toFixed(1),
  );

  const combinedAgeGenderData = ageGenderData.filter(
    (item) => item.ageGroup !== "ALL" && item.gender !== "ALL",
  );
  const ageOnlyData = ageGenderData.filter(
    (item) => item.ageGroup !== "ALL" && item.gender === "ALL",
  );
  const genderOnlyData = ageGenderData.filter(
    (item) => item.ageGroup === "ALL" && item.gender !== "ALL",
  );
  const ageDistributionData =
    ageOnlyData.length > 0
      ? ageOnlyData
      : Object.values(
          combinedAgeGenderData.reduce(
            (grouped: Record<string, AudienceDatum>, item) => {
              const ageGroup = String(item.ageGroup || "Unknown");
              grouped[ageGroup] = {
                ageGroup,
                value:
                  Number(grouped[ageGroup]?.value || 0) +
                  Number(item.value || 0),
              };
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
            (grouped: Record<string, AudienceDatum>, item) => {
              const gender = String(item.gender || "Unknown");
              grouped[gender] = {
                gender,
                value:
                  Number(grouped[gender]?.value || 0) + Number(item.value || 0),
              };
              return grouped;
            },
            {},
          ),
        );

  const dashboardInsights =
    effectiveChartData.length > 0
      ? (() => {
          const engagementRows = effectiveChartData.filter(
            (row) =>
              row[engagementKey] !== undefined && row[engagementKey] !== null,
          );
          const splitIndex = Math.max(1, Math.floor(engagementRows.length / 2));
          const firstHalf = engagementRows.slice(0, splitIndex);
          const secondHalf = engagementRows.slice(splitIndex);
          const average = (rows: MetricDatum[]) =>
            rows.length
              ? rows.reduce(
                  (sum, row) => sum + Number(row[engagementKey] || 0),
                  0,
                ) / rows.length
              : 0;
          const engagementStart = average(firstHalf);
          const engagementEnd = average(secondHalf);
          let engagementTrend = "stable";

          if (engagementEnd > engagementStart) {
            engagementTrend = "increasing";
          }

          if (engagementEnd < engagementStart) {
            engagementTrend = "decreasing";
          }

          return {
            engagementTrend,
            growth: followerPeriodTotal,
          };
        })()
      : null;

  return (
    <div
      className="min-h-screen bg-canvas p-6 text-ink"
    >
      {" "}
      <div className="max-w-6xl mx-auto mb-4 flex justify-end">
        <button
          type="button"
          onClick={handleExportPDF}
          disabled={exporting}
          className="no-export px-4 py-2 rounded-full bg-action text-on-action text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
        >
          {exporting ? "Preparing PDF..." : "Download PDF"}
        </button>
      </div>
      <div
        ref={reportRef}
        className="mx-auto max-w-6xl rounded-2xl bg-tile p-8 text-ink"
      >
        <div className="mb-10 pb-3" data-pdf-section>
          <h1 className="text-3xl font-black">
            BYND Digital Report
          </h1>

          <p className="mt-2 text-sm text-muted">
            {pageData?.name || "Client"}
          </p>

          <div
            className="mt-3 flex gap-4 text-xs leading-5 text-muted"
          >
            <span>Platform: {platform}</span>
            <span>
              Date: {start ? formatReportDate(start) : "All"} to{" "}
              {end ? formatReportDate(end) : "All"}
            </span>
          </div>
        </div>

        {[
          "overview.totalFollowers",
          "overview.newFollowers",
          "overview.totalPosts",
          "overview.views",
        ].some(isIncluded) && (
          <div className="mb-10" data-pdf-section>
            <h2 className="text-lg font-black mb-4">Overview KPIs</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {isIncluded("overview.totalFollowers") && (
                <MetricCard
                  label="Total Followers"
                  subtext="Current follower total"
                  value={totalFollowers.toLocaleString()}
                />
              )}
              {isIncluded("overview.newFollowers") && (
                <MetricCard
                  label="New Followers"
                  subtext="Within selected date range"
                  value={followerPeriodTotal.toLocaleString()}
                />
              )}
              {isIncluded("overview.totalPosts") && (
                <MetricCard
                  label="Total Posts"
                  subtext="Published in selected date range"
                  value={filteredPostsCount.toLocaleString()}
                />
              )}
              {isIncluded("overview.views") && (
                <MetricCard
                  label={platform === "instagram" ? "Reach" : "Page Views"}
                  subtext="Within selected date range"
                  value={dashboardViews.toLocaleString()}
                />
              )}
            </div>
          </div>
        )}

        {dashboardInsights &&
          [
            "overview.audienceGrowth",
            "overview.engagementTrend",
            "overview.contentActivity",
          ].some(isIncluded) && (
            <div className="mb-10" data-pdf-section>
              <h2 className="text-lg font-black mb-4">Insights Summary</h2>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                {isIncluded("overview.audienceGrowth") && (
                  <MetricCard
                    label="Audience Growth"
                    subtext="Within selected period"
                    value={`+${dashboardInsights.growth.toLocaleString()} followers`}
                  />
                )}
                {isIncluded("overview.engagementTrend") && (
                  <MetricCard
                    label="Engagement Trend"
                    value={dashboardInsights.engagementTrend}
                  />
                )}
                {isIncluded("overview.contentActivity") && (
                  <MetricCard
                    label="Content Activity"
                    value={`${filteredPostsCount.toLocaleString()} posts`}
                  />
                )}
              </div>
            </div>
          )}

        {isIncluded("overview.engagementChart") && (
          <div className="mb-12" data-pdf-section>
            <h2 className="text-lg font-black mb-4">
              {platform === "instagram"
                ? "Engagement & Reach"
                : "Engagement & Page Views"}
            </h2>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={effectiveChartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" tickFormatter={formatChartDate} />
                <YAxis yAxisId="left" />
                <YAxis yAxisId="right" orientation="right" />
                <Tooltip labelFormatter={formatTooltipDate} />
                <Legend />
                <Line
                  type="linear"
                  yAxisId="left"
                  dataKey={engagementKey}
                  stroke="var(--studio-accent)"
                  strokeWidth={2}
                  dot={false}
                  connectNulls={false}
                  name={performanceConfig.engagementLabel}
                />
                <Line
                  type="linear"
                  yAxisId="right"
                  dataKey={viewsKey}
                  stroke="#A882DD"
                  strokeWidth={2}
                  dot={false}
                  connectNulls={false}
                  name={performanceConfig.viewsLabel}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}

        {isIncluded("overview.followersChart") && (
          <div className="mb-12" data-pdf-section>
            <h2 className="text-lg font-black mb-4">Daily New Followers</h2>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={followerGrowthData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" tickFormatter={formatChartDate} />
                <YAxis />
                <Tooltip labelFormatter={formatTooltipDate} />
                <Legend />
                <Bar
                  dataKey="daily_growth"
                  fill="var(--studio-accent)"
                  name="New Followers"
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        {[
          "performance.totalEngagements",
          "performance.totalViews",
          "performance.newFollows",
          "performance.engagementRate",
        ].some(isIncluded) && (
          <div className="mb-10" data-pdf-section>
            <h2 className="text-lg font-black mb-4">Performance KPIs</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {isIncluded("performance.totalEngagements") && (
                <MetricCard
                  label={`Total ${performanceConfig.engagementLabel}`}
                  subtext="This period"
                  value={totalEngagements.toLocaleString()}
                />
              )}
              {isIncluded("performance.totalViews") && (
                <MetricCard
                  label={`Total ${performanceConfig.viewsLabel}`}
                  subtext="This period"
                  value={totalViews.toLocaleString()}
                />
              )}
              {isIncluded("performance.newFollows") && (
                <MetricCard
                  label={performanceConfig.followsLabel}
                  subtext="This period"
                  value={followerPeriodTotal.toLocaleString()}
                />
              )}
              {isIncluded("performance.engagementRate") && (
                <MetricCard
                  label={rateInfo.label}
                  subtext={rateInfo.hint}
                  value={rateInfo.value}
                />
              )}
            </div>
          </div>
        )}

        {isIncluded("performance.engagementChart") && (
          <div className="mb-12" data-pdf-section>
            <h2 className="text-lg font-black mb-4">
              Daily {performanceConfig.engagementLabel}
            </h2>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={effectiveChartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" tickFormatter={formatChartDate} />
                <YAxis />
                <Tooltip labelFormatter={formatTooltipDate} />
                <Legend />
                <Bar
                  dataKey={engagementKey}
                  fill="var(--studio-accent)"
                  name={performanceConfig.engagementLabel}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        {isIncluded("performance.viewsChart") && (
          <div className="mb-12" data-pdf-section>
            <h2 className="text-lg font-black mb-4">
              Daily {performanceConfig.viewsLabel}
            </h2>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={effectiveChartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" tickFormatter={formatChartDate} />
                <YAxis />
                <Tooltip labelFormatter={formatTooltipDate} />
                <Legend />
                <Line
                  type="linear"
                  dataKey={viewsKey}
                  stroke="#A882DD"
                  strokeWidth={2}
                  dot={false}
                  connectNulls={false}
                  name={performanceConfig.viewsLabel}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}

        {[
          "audience.totalFollowers",
          "audience.newFollowers",
          "audience.avgDailyGrowth",
        ].some(isIncluded) && (
          <div className="mb-10" data-pdf-section>
            <h2 className="text-lg font-black mb-4">Audience KPIs</h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {isIncluded("audience.totalFollowers") && (
                <MetricCard
                  label={`Total ${audienceConfig.totalFollowersLabel}`}
                  subtext="Current count"
                  value={latestAudienceFollowers.toLocaleString()}
                />
              )}
              {isIncluded("audience.newFollowers") && (
                <MetricCard
                  label="New Followers"
                  subtext="This period"
                  value={totalNewFollows.toLocaleString()}
                />
              )}
              {isIncluded("audience.avgDailyGrowth") && (
                <MetricCard
                  label="Avg Daily Growth"
                  subtext="Per reported day"
                  value={avgDailyGrowth.toLocaleString()}
                />
              )}
            </div>
          </div>
        )}

        {isIncluded("audience.dailyFollowersChart") && (
          <div className="mb-12" data-pdf-section>
            <h2 className="text-lg font-black mb-4">
              {audienceConfig.growthLabel}
            </h2>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={followerGrowthData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" tickFormatter={formatChartDate} />
                <YAxis />
                <Tooltip labelFormatter={formatTooltipDate} />
                <Legend />
                <Bar
                  dataKey="daily_growth"
                  fill="var(--studio-accent)"
                  name="New Followers"
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        {platform === "instagram" && isIncluded("audience.ageChart") && (
          <div className="mb-12" data-pdf-section>
            <h2 className="text-lg font-black mb-4">Age Distribution</h2>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={ageDistributionData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="ageGroup" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="value" fill="#A882DD" name="Audience" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        {platform === "instagram" && isIncluded("audience.genderChart") && (
          <div className="mb-12" data-pdf-section>
            <h2 className="text-lg font-black mb-4">Gender Distribution</h2>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={genderDistributionData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="gender" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="value" fill="var(--studio-accent)" name="Audience" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        {platform === "instagram" && isIncluded("audience.citiesChart") && (
          <div className="mb-12" data-pdf-section>
            <h2 className="text-lg font-black mb-4">Top Cities</h2>
            <ResponsiveContainer width="100%" height={320}>
              <BarChart
                data={topCitiesData}
                layout="vertical"
                margin={{ top: 4, right: 16, bottom: 4, left: 90 }}
              >
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis type="number" />
                <YAxis dataKey="city" type="category" width={90} />
                <Tooltip />
                <Bar dataKey="value" fill="#A882DD" name="Audience" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}
export default function ReportPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-tile">
          <div className="text-sm text-muted">Loading report...</div>
        </div>
      }
    >
      <ReportPageContent />
    </Suspense>
  );
}
