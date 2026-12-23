"use client";

import { useSession } from "next-auth/react";
import { fetchAnalytics } from "@/lib/analytics-request-cache";
import { ratePresentation } from "@/lib/meta/engagement-rate";

export const dynamic = "force-dynamic";

import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Download } from "lucide-react";
import { DailyChart, Distribution } from "./social-charts";
import { downloadSocialReport } from "./download-social";
import "./social-report.css";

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

const curves = Array.from({ length: 30 }, (_, i) =>
  `<path d="M 0 ${270 + i * 3} C 170 ${235 - i * 7}, 115 ${-130 + i * 11}, 400 ${54 + i * 6}" />`,
).join("");
const coverArt = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="370" height="250" viewBox="0 0 370 250" stroke="#ff6956" stroke-width="1.7" fill="none">${curves}</svg>`,
);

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

function MetricCard({ label, value, subtext }: { label: string; value: string; subtext?: string }) {
  return (
    <article>
      <span>{label}</span>
      <strong>{value}</strong>
      {subtext && <small>{subtext}</small>}
    </article>
  );
}

function ReportPageContent() {
  const { data: session, status } = useSession();
  const userId = (session?.user as { id?: string } | undefined)?.id;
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
    if (status !== "authenticated" || !clientId) return;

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
      fetchAnalytics(userId,`/api/meta/page?clientId=${clientId}&platform=${platform}`).then(
        readJsonSafe,
      ),
      fetchAnalytics(userId,`/api/meta/metrics?${metricsParams.toString()}`).then(readJsonSafe),
      fetchAnalytics(userId,
        `/api/audience-breakdowns?clientId=${clientId}&platform=${platform}`,
      ).then(readJsonSafe),
    ];

    if (platform === "instagram" && start && end) {
      requests.push(
        fetchAnalytics(userId,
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
  }, [status, userId, clientId, platform, start, end]);

  const [exportError, setExportError] = useState(false);
  useEffect(() => {
    if (!exporting || !reportRef.current) return;
    const sheet = reportRef.current;
    void downloadSocialReport(sheet, pageData?.name || "Report", platform)
      .catch((error) => {
        console.error("PDF export failed", error);
        setExportError(true);
      })
      .finally(() => setExporting(false));
  }, [exporting, pageData, platform]);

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
          engagementLabel: "Accounts engaged",
          followsLabel: "Follower growth",
          viewsLabel: "Reach",
        }
      : {
          engagementLabel: "Engagements",
          followsLabel: "New follows",
          viewsLabel: "Page views",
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
          return {
            comparable: secondHalf.length > 0,
            first: engagementStart,
            second: engagementEnd,
          };
        })()
      : null;


  const engagement = { key: engagementKey, label: performanceConfig.engagementLabel };
  const views = { key: viewsKey, label: performanceConfig.viewsLabel };
  const followerSeries = [{ key: "daily_growth", label: "New followers" }];
  const channel = platform === "instagram" ? "Instagram" : "Facebook";
  const period = start && end ? `${formatReportDate(start)} – ${formatReportDate(end)}` : "All time";
  const daily = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 1 });
  const highlights: string[] = [];
  if (isIncluded("overview.contentActivity")) {
    highlights.push(`The account published ${filteredPostsCount.toLocaleString()} ${filteredPostsCount === 1 ? "post" : "posts"}.`);
  }
  if (isIncluded("overview.audienceGrowth") && !followerGrowthData.length) highlights.push("No daily follower data was available.");
  if (isIncluded("overview.audienceGrowth") && followerGrowthData.length) {
    highlights.push(`${channel} recorded ${followerPeriodTotal.toLocaleString()} new ${followerPeriodTotal === 1 ? "follower" : "followers"}.`);
  }
  if (isIncluded("overview.engagementTrend") && !dashboardInsights?.comparable) {
    highlights.push("There were too few reported days to compare engagement.");
  }
  if (isIncluded("overview.engagementTrend") && dashboardInsights?.comparable) {
    const { first, second } = dashboardInsights;
    const metric = platform === "instagram" ? "accounts engaged" : "post engagements";
    highlights.push(daily(first) === daily(second)
      ? `Daily ${metric} averaged ${daily(first)} in both halves of the reported days.`
      : `Daily ${metric} averaged ${daily(first)} in the first half of the reported days and ${daily(second)} in the second.`);
  }

  const hasSection = (prefix: string) => DEFAULT_REPORT_ITEMS.some(key =>
    key.startsWith(prefix + ".") && isIncluded(key) &&
    !["audience.ageChart", "audience.genderChart", "audience.citiesChart"].includes(key)
  );
  const report = (
    <>
      <header className="masthead">
        {/* A self-contained image keeps the line art intact during PDF capture. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={coverArt} alt="" />
        <div className="platform">BYND Digital &nbsp; / &nbsp; {channel}</div>
        <h1>Social performance<br />report<span>.</span></h1>
        <div className="client">{pageData?.name || channel}</div>
        <p className="date">{period}</p>
      </header>
      {hasSection("overview") && <h2>Executive summary</h2>}
      {[
        "overview.totalFollowers",
        "overview.newFollowers",
        "overview.totalPosts",
        "overview.views",
      ].some(isIncluded) && (
        <div className="metrics">
          {isIncluded("overview.totalFollowers") && (
            <MetricCard
              label="Total followers"
              subtext="Current follower total"
              value={totalFollowers.toLocaleString()}
            />
          )}
          {isIncluded("overview.newFollowers") && (
            <MetricCard
              label="New followers"
              subtext="This period"
              value={followerPeriodTotal.toLocaleString()}
            />
          )}
          {isIncluded("overview.totalPosts") && (
            <MetricCard
              label="Total posts"
              subtext="Published this period"
              value={filteredPostsCount.toLocaleString()}
            />
          )}
          {isIncluded("overview.views") && (
            <MetricCard
              label={platform === "instagram" ? "Reach" : "Page views"}
              subtext="This period"
              value={dashboardViews.toLocaleString()}
            />
          )}
        </div>
      )}
      {highlights.length > 0 && (
        <aside className="brief">
          <h3>Period highlights</h3>
          <p>{highlights.join(" ")}</p>
        </aside>
      )}
      {isIncluded("overview.engagementChart") && (
        <DailyChart title="Daily activity" formatDate={formatReportDate}
          data={effectiveChartData} series={[engagement, views]} />
      )}
      {isIncluded("overview.followersChart") && (
        <DailyChart title="Daily new followers" formatDate={formatReportDate}
          data={followerGrowthData} series={followerSeries} />
      )}
      {hasSection("performance") && <h2>Content performance</h2>}
      {[
        "performance.totalEngagements",
        "performance.totalViews",
        "performance.newFollows",
        "performance.engagementRate",
      ].some(isIncluded) && (
        <div className="metrics">
          {isIncluded("performance.totalEngagements") && (
            <MetricCard
              label={performanceConfig.engagementLabel}
              subtext="This period"
              value={totalEngagements.toLocaleString()}
            />
          )}
          {isIncluded("performance.totalViews") && (
            <MetricCard
              label={performanceConfig.viewsLabel}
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
      )}
      {isIncluded("performance.engagementChart") && (
        <DailyChart title={`Daily ${engagement.label.toLowerCase()}`} formatDate={formatReportDate}
          data={effectiveChartData} series={[engagement]} />
      )}
      {isIncluded("performance.viewsChart") && (
        <DailyChart title={`Daily ${views.label.toLowerCase()}`} formatDate={formatReportDate}
          data={effectiveChartData} series={[views]} />
      )}
      {hasSection("audience") && <h2>Audience growth</h2>}
      {[
        "audience.totalFollowers",
        "audience.newFollowers",
        "audience.avgDailyGrowth",
      ].some(isIncluded) && (
        <div className="metrics">
          {isIncluded("audience.totalFollowers") && (
            <MetricCard
              label="Total followers"
              subtext="Current count"
              value={latestAudienceFollowers.toLocaleString()}
            />
          )}
          {isIncluded("audience.newFollowers") && (
            <MetricCard
              label="New followers"
              subtext="This period"
              value={totalNewFollows.toLocaleString()}
            />
          )}
          {isIncluded("audience.avgDailyGrowth") && (
            <MetricCard
              label="Avg. daily growth"
              subtext="Per reported day"
              value={avgDailyGrowth.toLocaleString()}
            />
          )}
        </div>
      )}
      {isIncluded("audience.dailyFollowersChart") && (
        <DailyChart highlightGains title="Daily new followers" formatDate={formatReportDate}
          data={followerGrowthData} series={followerSeries} />
      )}
      {platform === "instagram" && ["audience.ageChart", "audience.genderChart", "audience.citiesChart"].some(isIncluded) && (
        <h2>Audience profile</h2>
      )}
      {platform === "instagram" && isIncluded("audience.ageChart") && (
        <Distribution kind="age" title="Age distribution" rows={ageDistributionData.map(item => ({
          label: (item.ageGroup || "Unknown").replace("-", "\u2013"), value: Number(item.value),
        }))} />
      )}
      {platform === "instagram" && isIncluded("audience.genderChart") && (
        <Distribution kind="gender" title="Gender distribution" rows={genderDistributionData.map(item => ({
          label: item.gender || "Unknown", value: Number(item.value),
        }))} />
      )}
      {platform === "instagram" && isIncluded("audience.citiesChart") && (
        <Distribution kind="cities" title="Top cities" rows={topCitiesData.map(item => ({
          label: item.city || "Unknown", value: Number(item.value),
        }))} />
      )}
    </>
  );

  return (
    <main className="social-report">
      <nav>
        <div className="identity"><b>M</b>Meridian</div>
        <button className="studio-primary" type="button" disabled={exporting}
          onClick={() => { setExportError(false); setExporting(true); }}>
          <Download size={16} />{exporting ? "Preparing PDF…" : "Download PDF"}
        </button>
      </nav>
      {exportError && <p role="alert">Couldn’t create the PDF. Please try again.</p>}
      <div className="sheet">{report}</div>
      {exporting && <div ref={reportRef} className="sheet print" aria-hidden="true">{report}</div>}
    </main>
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
