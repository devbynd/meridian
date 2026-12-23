"use client";

import { fetchAnalytics } from "@/lib/analytics-request-cache";

import { downloadReportPdf } from "@/lib/report-pdf";
import { useSession } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

type TrafficSummary = {
  sessions: number;
  users: number;
  keyEvents: number;
  engagedSessions: number;
  userEngagementDuration: number;
};

type TrafficTrendRow = TrafficSummary & { date: string };
type TrafficSourceRow = TrafficSummary & { source: string };
type TrafficLandingPageRow = TrafficSummary & { landingPage: string };

type ReportItemId =
  | "sessions"
  | "users"
  | "engagedSessions"
  | "engagementRate"
  | "avgEngagementTime"
  | "keyEvents"
  | "trafficTrend"
  | "topSources"
  | "topLandingPages";

type TrendMetric =
  | "sessions"
  | "users"
  | "keyEvents"
  | "engagedSessions"
  | "engagementRate"
  | "avgEngagementTime";

const ALL_ITEMS: ReportItemId[] = [
  "sessions",
  "users",
  "engagedSessions",
  "engagementRate",
  "avgEngagementTime",
  "keyEvents",
  "trafficTrend",
  "topSources",
  "topLandingPages",
];

const EMPTY_SUMMARY: TrafficSummary = {
  sessions: 0,
  users: 0,
  keyEvents: 0,
  engagedSessions: 0,
  userEngagementDuration: 0,
};

function parseLocalDate(value: string) {
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  return new Date(year, month - 1, day);
}

function formatDate(value: string, includeYear = true) {
  const date = parseLocalDate(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    ...(includeYear ? { year: "numeric" as const } : {}),
  });
}

function formatDuration(seconds: number) {
  const total = Math.max(0, Math.round(Number(seconds || 0)));
  const minutes = Math.floor(total / 60);
  const remaining = total % 60;
  return minutes > 0 ? `${minutes}m ${remaining}s` : `${remaining}s`;
}

function TrafficAcquisitionReportContent() {
  const { data: session, status } = useSession();
  const userId = (session?.user as { id?: string } | undefined)?.id;
  const router = useRouter();
  const searchParams = useSearchParams();
  const reportRef = useRef<HTMLDivElement>(null);

  const clientId = searchParams.get("clientId") || "";
  const start = searchParams.get("start") || "";
  const end = searchParams.get("end") || "";
  const trafficType = searchParams.get("trafficType") || "all";
  const source = searchParams.get("source") || "all";
  const medium = searchParams.get("medium") || "all";
  const requestedTrendMetric = searchParams.get("trendMetric") || "sessions";
  const trendMetric: TrendMetric = [
    "sessions",
    "users",
    "keyEvents",
    "engagedSessions",
    "engagementRate",
    "avgEngagementTime",
  ].includes(requestedTrendMetric)
    ? (requestedTrendMetric as TrendMetric)
    : "sessions";

  const selectedItems = useMemo(() => {
    const include = searchParams.get("include");
    if (!include) return new Set<ReportItemId>(ALL_ITEMS);
    return new Set(
      include
        .split(",")
        .filter((item): item is ReportItemId =>
          ALL_ITEMS.includes(item as ReportItemId),
        ),
    );
  }, [searchParams]);

  const [summary, setSummary] = useState<TrafficSummary>(EMPTY_SUMMARY);
  const [dailyTrend, setDailyTrend] = useState<TrafficTrendRow[]>([]);
  const [topSources, setTopSources] = useState<TrafficSourceRow[]>([]);
  const [topLandingPages, setTopLandingPages] = useState<
    TrafficLandingPageRow[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (status === "unauthenticated") router.push("/login");
  }, [status, router]);

  const loadReport = useCallback(async () => {
    if (status !== "authenticated" || !clientId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        clientId,
        start,
        end,
        trafficType,
        source,
        medium,
      });
      const response = await fetchAnalytics(userId, `/api/ga4/traffic-acquisition?${params.toString()}`);
      const data = await response.json();
      if (!response.ok || data.error) {
        throw new Error(data.error || "Unable to load report data.");
      }

      setSummary({ ...EMPTY_SUMMARY, ...(data.summary || {}) });
      setDailyTrend(data.dailyTrend || []);
      setTopSources(data.topSources || []);
      setTopLandingPages(data.topLandingPages || []);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to load report data.",
      );
    } finally {
      setLoading(false);
    }
  }, [status, userId, clientId, start, end, trafficType, source, medium]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  const sessions = Number(summary.sessions || 0);
  const users = Number(summary.users || 0);
  const engagedSessions = Number(summary.engagedSessions || 0);
  const keyEvents = Number(summary.keyEvents || 0);
  const engagementRate = sessions > 0 ? (engagedSessions / sessions) * 100 : 0;
  const averageEngagementTime =
    sessions > 0 ? Number(summary.userEngagementDuration || 0) / sessions : 0;

  const chartData = dailyTrend.map((row) => ({
    ...row,
    engagementRate:
      row.sessions > 0 ? (row.engagedSessions / row.sessions) * 100 : 0,
    avgEngagementTime:
      row.sessions > 0 ? row.userEngagementDuration / row.sessions : 0,
  }));

  const trendLabels: Record<TrendMetric, string> = {
    sessions: "Sessions",
    users: "Users",
    keyEvents: "Key Events",
    engagedSessions: "Engaged Sessions",
    engagementRate: "Engagement Rate",
    avgEngagementTime: "Average Engagement Time",
  };

  const kpis = [
    { id: "sessions" as const, label: "Sessions", value: sessions.toLocaleString() },
    { id: "users" as const, label: "Users", value: users.toLocaleString() },
    {
      id: "engagedSessions" as const,
      label: "Engaged Sessions",
      value: engagedSessions.toLocaleString(),
    },
    {
      id: "engagementRate" as const,
      label: "Engagement Rate",
      value: `${engagementRate.toFixed(1)}%`,
    },
    {
      id: "avgEngagementTime" as const,
      label: "Average Engagement Time",
      value: formatDuration(averageEngagementTime),
    },
    {
      id: "keyEvents" as const,
      label: "Key Events",
      value: keyEvents.toLocaleString(),
    },
  ].filter((kpi) => selectedItems.has(kpi.id));

  const formatTrendValue = (value: number) => {
    if (trendMetric === "engagementRate") return `${Number(value || 0).toFixed(1)}%`;
    if (trendMetric === "avgEngagementTime") return formatDuration(Number(value || 0));
    return Number(value || 0).toLocaleString();
  };

  const downloadPdf = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const reportTables = [];

      if (selectedItems.has("topSources")) {
        reportTables.push({
          title: "Top Sources",
          columns: ["Source", "Sessions", "Users", "Engaged Sessions", "Engagement Rate"],
          rows: topSources.slice(0, 8).map((row) => [
            row.source || "(not set)",
            row.sessions.toLocaleString(),
            row.users.toLocaleString(),
            row.engagedSessions.toLocaleString(),
            `${(row.sessions > 0 ? (row.engagedSessions / row.sessions) * 100 : 0).toFixed(1)}%`,
          ]),
        });
      }

      if (selectedItems.has("topLandingPages")) {
        reportTables.push({
          title: "Top Landing Pages",
          columns: [
            "Landing Page",
            "Sessions",
            "Users",
            "Engaged Sessions",
            "Avg Engagement Time",
          ],
          rows: topLandingPages.slice(0, 8).map((row) => [
            row.landingPage || "(not set)",
            row.sessions.toLocaleString(),
            row.users.toLocaleString(),
            row.engagedSessions.toLocaleString(),
            formatDuration(
              row.sessions > 0 ? row.userEngagementDuration / row.sessions : 0,
            ),
          ]),
        });
      }

      await downloadReportPdf(
        {
          brand: "MERIDIAN | GA4",
          brandColor: [239, 68, 68],
          title: "Traffic Acquisition Report",
          meta: [
            `${formatDate(start)} to ${formatDate(end)}`,
            `Traffic: ${trafficType === "all" ? "All" : trafficType} | Source: ${
              source === "all" ? "All" : source
            } | Medium: ${medium === "all" ? "All" : medium}`,
          ],
          kpis: kpis.map((item) => ({
            label: item.label,
            value: item.value,
          })),
          charts: selectedItems.has("trafficTrend")
            ? [
                {
                  title: "Traffic Trend",
                  subtitle: `Daily ${trendLabels[trendMetric].toLowerCase()}`,
                  labels: chartData.map((row) => formatDate(row.date, false)),
                  values: chartData.map((row) => Number(row[trendMetric] || 0)),
                  color: [239, 68, 68] as [number, number, number],
                  formatValue: formatTrendValue,
                },
              ]
            : [],
          tables: reportTables,
        },
        `Traffic-Acquisition-${start || "report"}-${end || "report"}.pdf`,
      );
    } catch (downloadError) {
      console.error("Traffic report PDF export failed:", downloadError);
    } finally {
      setExporting(false);
    }
  };

  if (status === "loading" || loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-sunken text-sm text-muted">
        Preparing report...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-sunken px-4 py-8 text-ink sm:px-8">
      <div className="no-export mx-auto mb-4 flex max-w-6xl items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => window.close()}
          className="rounded-full border border-edge bg-tile px-4 py-2 text-xs font-semibold text-ink"
        >
          Close
        </button>
        <button
          type="button"
          onClick={downloadPdf}
          disabled={exporting || !!error}
          className="rounded-full bg-action px-5 py-2 text-xs font-semibold text-on-action disabled:opacity-50"
        >
          {exporting ? "Creating PDF..." : "Download PDF"}
        </button>
      </div>

      {error ? (
        <div className="mx-auto max-w-6xl rounded-xl border border-edge bg-tile p-8 text-sm text-accent-ink">
          {error}
        </div>
      ) : (
        <div ref={reportRef} className="mx-auto max-w-6xl bg-tile p-8 sm:p-10">
          <header className="mb-8 border-b border-edge pb-6" data-pdf-section>
            <p className="text-sm font-black tracking-[0.18em] text-accent-ink">
              MERIDIAN
            </p>
            <h1 className="mt-2 text-3xl font-black">Traffic Acquisition Report</h1>
            <p className="mt-2 text-sm text-muted">
              {formatDate(start)} to {formatDate(end)}
            </p>
            <p className="mt-1 text-xs text-muted">
              Traffic: {trafficType === "all" ? "All" : trafficType} · Source:{" "}
              {source === "all" ? "All" : source} · Medium:{" "}
              {medium === "all" ? "All" : medium}
            </p>
          </header>

          {kpis.length > 0 && (
            <section className="mb-10" data-pdf-section>
              <h2 className="mb-4 text-lg font-black">Summary</h2>
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
                {kpis.map((kpi) => (
                  <div key={kpi.id} className="rounded-xl border border-edge p-5">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                      {kpi.label}
                    </p>
                    <p className="mt-2 text-2xl font-black">{kpi.value}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {selectedItems.has("trafficTrend") && (
            <section className="mb-10" data-pdf-section>
              <h2 className="text-lg font-black">Traffic Trend</h2>
              <p className="mb-5 mt-1 text-xs text-muted">
                Daily {trendLabels[trendMetric].toLowerCase()}
              </p>
              {chartData.length > 0 ? (
                <div className="h-[360px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartData} margin={{ top: 10, right: 24, left: 8, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--studio-edge)" />
                      <XAxis dataKey="date" tickFormatter={(value) => formatDate(String(value), false)} tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip
                        labelFormatter={(value) => formatDate(String(value))}
                        formatter={(value) => [
                          formatTrendValue(Number(value || 0)),
                          trendLabels[trendMetric],
                        ]}
                      />
                      <Line type="monotone" dataKey={trendMetric} stroke="var(--studio-accent)" strokeWidth={2.5} dot={false} connectNulls={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="rounded-xl bg-canvas py-16 text-center text-sm text-muted">
                  No trend data for this selection.
                </div>
              )}
            </section>
          )}

          {selectedItems.has("topSources") && (
            <section className="mb-10" data-pdf-section>
              <h2 className="mb-4 text-lg font-black">Top Sources</h2>
              <div className="overflow-hidden rounded-xl border border-edge">
                <table className="w-full text-sm">
                  <thead className="bg-canvas text-xs text-muted">
                    <tr>
                      <th className="px-4 py-3 text-left">Source</th>
                      <th className="px-4 py-3 text-right">Sessions</th>
                      <th className="px-4 py-3 text-right">Users</th>
                      <th className="px-4 py-3 text-right">Engaged Sessions</th>
                      <th className="px-4 py-3 text-right">Engagement Rate</th>
                    </tr>
                  </thead>
                  <tbody>
                    {topSources.slice(0, 8).map((row) => (
                      <tr key={row.source} className="border-t border-edge">
                        <td className="px-4 py-3 font-semibold">{row.source}</td>
                        <td className="px-4 py-3 text-right">{row.sessions.toLocaleString()}</td>
                        <td className="px-4 py-3 text-right">{row.users.toLocaleString()}</td>
                        <td className="px-4 py-3 text-right">{row.engagedSessions.toLocaleString()}</td>
                        <td className="px-4 py-3 text-right">
                          {row.sessions > 0
                            ? ((row.engagedSessions / row.sessions) * 100).toFixed(1)
                            : "0.0"}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {selectedItems.has("topLandingPages") && (
            <section className="mb-6" data-pdf-section>
              <h2 className="mb-4 text-lg font-black">Top Landing Pages</h2>
              <div className="overflow-hidden rounded-xl border border-edge">
                <table className="w-full text-sm">
                  <thead className="bg-canvas text-xs text-muted">
                    <tr>
                      <th className="px-4 py-3 text-left">Landing Page</th>
                      <th className="px-4 py-3 text-right">Sessions</th>
                      <th className="px-4 py-3 text-right">Users</th>
                      <th className="px-4 py-3 text-right">Engaged Sessions</th>
                      <th className="px-4 py-3 text-right">Avg Engagement Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {topLandingPages.slice(0, 8).map((row) => (
                      <tr key={row.landingPage} className="border-t border-edge">
                        <td className="max-w-[360px] truncate px-4 py-3 font-semibold">{row.landingPage}</td>
                        <td className="px-4 py-3 text-right">{row.sessions.toLocaleString()}</td>
                        <td className="px-4 py-3 text-right">{row.users.toLocaleString()}</td>
                        <td className="px-4 py-3 text-right">{row.engagedSessions.toLocaleString()}</td>
                        <td className="px-4 py-3 text-right">
                          {formatDuration(
                            row.sessions > 0
                              ? row.userEngagementDuration / row.sessions
                              : 0,
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}

export default function TrafficAcquisitionReportPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm">Preparing report...</div>}>
      <TrafficAcquisitionReportContent />
    </Suspense>
  );
}
