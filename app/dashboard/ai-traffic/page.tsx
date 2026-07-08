"use client";

import Sidebar from "@/components/sidebar";
import { useSession } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

type AiMetric = {
  date?: string;
  source?: string;
  landingPage?: string;
  sessions?: number;
  users?: number;
  conversions?: number;
};

function AiTrafficPageContent() {
  const { status } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();

  const clientId = searchParams.get("clientId");

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [metrics, setMetrics] = useState<AiMetric[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [syncing, setSyncing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);

  const formatDateLocal = (date: Date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  const formatDisplayDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  const formatDisplayDateTime = (dateString: string) => {
    return new Date(dateString).toLocaleString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  };

  const formatChartDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });
  };

  const [startDate, setStartDate] = useState(
    formatDateLocal(new Date(new Date().getFullYear(), new Date().getMonth(), 1))
  );
  const [endDate, setEndDate] = useState(formatDateLocal(new Date()));

  const [appliedStartDate, setAppliedStartDate] = useState(startDate);
  const [appliedEndDate, setAppliedEndDate] = useState(endDate);

  const [datePreset, setDatePreset] = useState<
    "last7" | "last30" | "thisMonth" | "allTime" | "custom"
  >("thisMonth");

  const presetButtonClass = (preset: typeof datePreset) =>
    `px-3 py-1.5 rounded-full text-xs font-semibold transition ${
      datePreset === preset
        ? "bg-[var(--primary)] text-white border border-[var(--primary)]"
        : "border border-[var(--border-soft)] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--card-bg)]"
    }`;

  useEffect(() => {
    if (status === "unauthenticated") router.push("/login");
  }, [status, router]);

  const loadAiTraffic = useCallback(async () => {
    if (status !== "authenticated" || !clientId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const res = await fetch(
        `/api/ga4/ai-traffic?clientId=${clientId}&start=${appliedStartDate}&end=${appliedEndDate}`
      );

      const data = await res.json();

      if (!res.ok) {
        setError(data?.error || "Failed to load AI traffic.");
        setMetrics([]);
        return;
      }

      setMetrics(data.metrics || []);
    } catch {
      setError("Failed to load AI traffic.");
      setMetrics([]);
    } finally {
      setLoading(false);
    }
  }, [status, clientId, appliedStartDate, appliedEndDate]);

  useEffect(() => {
    void loadAiTraffic();
  }, [loadAiTraffic]);

  const refreshAnalytics = async () => {
    if (!clientId) return;

    setSyncing(true);
    setError("");

    try {
      const res = await fetch("/api/ga4/sync", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          clientId,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data?.error || "Failed to refresh GA4 data.");
        return;
      }

      setLastUpdated(data.lastSyncedAt || new Date().toISOString());
      await loadAiTraffic();
    } catch {
      setError("Failed to refresh GA4 data.");
    } finally {
      setSyncing(false);
    }
  };

  const totalSessions = metrics.reduce(
    (sum, item) => sum + Number(item.sessions || 0),
    0
  );

  const totalUsers = metrics.reduce(
    (sum, item) => sum + Number(item.users || 0),
    0
  );

  const totalConversions = metrics.reduce(
    (sum, item) => sum + Number(item.conversions || 0),
    0
  );

  const topPlatforms = Object.values(
    metrics.reduce(
      (
        acc: Record<
          string,
          { source: string; sessions: number; users: number; conversions: number }
        >,
        item
      ) => {
        const source = item.source || "Unknown";

        if (!acc[source]) {
          acc[source] = {
            source,
            sessions: 0,
            users: 0,
            conversions: 0,
          };
        }

        acc[source].sessions += Number(item.sessions || 0);
        acc[source].users += Number(item.users || 0);
        acc[source].conversions += Number(item.conversions || 0);

        return acc;
      },
      {}
    )
  ).sort((a, b) => b.sessions - a.sessions);

  const topPlatformsWithShare = topPlatforms.map((platform) => ({
    ...platform,
    share: totalSessions > 0 ? (platform.sessions / totalSessions) * 100 : 0,
  }));

  const topSourceName = topPlatforms[0]?.source ?? "N/A";

  const dailyAiSessions = Object.values(
    metrics.reduce(
      (acc: Record<string, { date: string; sessions: number }>, item) => {
        const date = item.date?.split("T")[0] || "Unknown";

        if (!acc[date]) {
          acc[date] = { date, sessions: 0 };
        }

        acc[date].sessions += Number(item.sessions || 0);

        return acc;
      },
      {}
    )
  ).sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  const topLandingPages = Object.values(
    metrics.reduce(
      (
        acc: Record<
          string,
          { landingPage: string; sessions: number; users: number; conversions: number }
        >,
        item
      ) => {
        const landingPage = item.landingPage || "Unknown";

        if (!acc[landingPage]) {
          acc[landingPage] = {
            landingPage,
            sessions: 0,
            users: 0,
            conversions: 0,
          };
        }

        acc[landingPage].sessions += Number(item.sessions || 0);
        acc[landingPage].users += Number(item.users || 0);
        acc[landingPage].conversions += Number(item.conversions || 0);

        return acc;
      },
      {}
    )
  ).sort((a, b) => b.sessions - a.sessions);

  if (status === "loading") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--app-bg)]">
        <div className="text-sm text-[var(--text-muted)]">Loading AI traffic...</div>
      </div>
    );
  }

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
          <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <h1 className="text-lg font-black text-[var(--text-main)]">
                Dashboard /{" "}
                <span className="text-[var(--text-muted)] font-normal">
                  AI Traffic
                </span>
              </h1>

              <p className="text-xs text-[var(--text-muted)] mt-0.5 max-w-3xl">
                Monitor website traffic referred by AI platforms using Google Analytics 4.
                Data includes referrals from ChatGPT, Perplexity, Gemini, Claude,
                Microsoft Copilot, and other supported AI sources.
              </p>
            </div>

            <div className="flex flex-col items-start lg:items-end gap-2">
              <p className="text-xs text-[var(--text-muted)]">
                Last Analytics Sync:{" "}
                <span className="font-semibold text-[var(--text-main)]">
                  {lastUpdated ? formatDisplayDateTime(lastUpdated) : "Not synced this session"}
                </span>
              </p>

              <button
                onClick={refreshAnalytics}
                disabled={syncing || !clientId}
                className="px-4 py-1.5 rounded-full text-xs font-semibold bg-[var(--primary)] text-white hover:bg-[var(--primary-hover)] transition disabled:opacity-50"
              >
                {syncing ? "Refreshing..." : "Refresh Data"}
              </button>
            </div>
          </div>

          <p className="text-sm text-[var(--text-muted)] mb-4">
            Showing AI referral traffic from{" "}
            <span className="font-semibold text-[var(--text-main)]">
              {formatDisplayDate(appliedStartDate)}
            </span>{" "}
            to{" "}
            <span className="font-semibold text-[var(--text-main)]">
              {formatDisplayDate(appliedEndDate)}
            </span>
          </p>

          <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm px-5 py-3 mb-6 flex flex-col gap-4 lg:flex-row lg:items-center">
            <p className="text-xs font-semibold text-[var(--text-main)]">
              Date Range:
            </p>

            <div className="flex items-center gap-2">
              <input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setDatePreset("custom");
                }}
                className="border border-[var(--border-soft)] bg-[var(--app-bg)] text-[var(--text-main)] rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
              />

              <span className="text-xs text-[var(--text-muted)]">to</span>

              <input
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setDatePreset("custom");
                }}
                className="border border-[var(--border-soft)] bg-[var(--app-bg)] text-[var(--text-main)] rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
              />
            </div>

            <div className="flex flex-wrap gap-2 lg:ml-auto">
              <button
                onClick={() => {
                  const end = new Date();
                  const start = new Date();
                  start.setDate(start.getDate() - 7);

                  const startValue = formatDateLocal(start);
                  const endValue = formatDateLocal(end);

                  setStartDate(startValue);
                  setEndDate(endValue);
                  setAppliedStartDate(startValue);
                  setAppliedEndDate(endValue);
                  setDatePreset("last7");
                }}
                className={presetButtonClass("last7")}
              >
                Last 7 days
              </button>

              <button
                onClick={() => {
                  const end = new Date();
                  const start = new Date();
                  start.setDate(start.getDate() - 30);

                  const startValue = formatDateLocal(start);
                  const endValue = formatDateLocal(end);

                  setStartDate(startValue);
                  setEndDate(endValue);
                  setAppliedStartDate(startValue);
                  setAppliedEndDate(endValue);
                  setDatePreset("last30");
                }}
                className={presetButtonClass("last30")}
              >
                Last 30 days
              </button>

              <button
                onClick={() => {
                  const end = new Date();
                  const start = new Date(end.getFullYear(), end.getMonth(), 1);

                  const startValue = formatDateLocal(start);
                  const endValue = formatDateLocal(end);

                  setStartDate(startValue);
                  setEndDate(endValue);
                  setAppliedStartDate(startValue);
                  setAppliedEndDate(endValue);
                  setDatePreset("thisMonth");
                }}
                className={presetButtonClass("thisMonth")}
              >
                This month
              </button>

              <button
                onClick={() => {
                  const startValue = "2025-01-01";
                  const endValue = formatDateLocal(new Date());

                  setStartDate(startValue);
                  setEndDate(endValue);
                  setAppliedStartDate(startValue);
                  setAppliedEndDate(endValue);
                  setDatePreset("allTime");
                }}
                className={presetButtonClass("allTime")}
              >
                All time
              </button>

              <button
                onClick={() => {
                  setAppliedStartDate(startDate);
                  setAppliedEndDate(endDate);
                  setDatePreset("custom");
                }}
                className="px-4 py-1.5 rounded-full text-xs font-semibold bg-[var(--primary)] text-white hover:bg-[var(--primary-hover)] transition"
              >
                Apply
              </button>
            </div>
          </div>

          {!clientId ? (
            <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-8 text-center">
              <h2 className="text-lg font-black text-[var(--text-main)] mb-2">
                No client selected
              </h2>
              <p className="text-sm text-[var(--text-muted)]">
                Select a client from the sidebar to view AI traffic data.
              </p>
            </div>
          ) : loading ? (
            <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-8 text-center">
              <p className="text-sm text-[var(--text-muted)]">Loading AI traffic...</p>
            </div>
          ) : (
            <div>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
                <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)] mb-1">
                    AI Referred Sessions
                  </p>
                  <p className="text-2xl font-black text-[var(--text-main)]">
                    {totalSessions.toLocaleString()}
                  </p>
                  <p className="text-xs text-[var(--text-muted)] mt-1">
                    From selected date range
                  </p>
                </div>

                <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)] mb-1">
                    AI Referred Users
                  </p>
                  <p className="text-2xl font-black text-[var(--text-main)]">
                    {totalUsers.toLocaleString()}
                  </p>
                  <p className="text-xs text-[var(--text-muted)] mt-1">
                    From selected date range
                  </p>
                </div>

                <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)] mb-1">
                    AI Referred Conversions
                  </p>
                  <p className="text-2xl font-black text-[var(--text-main)]">
                    {totalConversions.toLocaleString()}
                  </p>
                  <p className="text-xs text-[var(--text-muted)] mt-1">
                    From selected date range
                  </p>
                </div>

                <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)] mb-1">
                    Leading AI Platform
                  </p>
                  <p className="text-2xl font-black text-[var(--text-main)] truncate">
                    {topSourceName}
                  </p>
                  <p className="text-xs text-[var(--text-muted)] mt-1">
                    Highest source in selected date range
                  </p>
                </div>
              </div>

              <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-5 mb-6">
                <h3 className="text-sm font-black text-[var(--text-main)] mb-1">
                  AI Referral Trend
                </h3>
                <p className="text-xs text-[var(--text-muted)] mb-4">
                  Sessions referred by AI platforms over the selected period.
                </p>

                {dailyAiSessions.length > 0 ? (
                  <ResponsiveContainer width="100%" height={260}>
                    <LineChart data={dailyAiSessions}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                      <XAxis
                        dataKey="date"
                        tick={{ fontSize: 10 }}
                        tickFormatter={formatChartDate}
                      />
                      <YAxis tick={{ fontSize: 10 }} />
                      <Tooltip
                        labelFormatter={(label) => formatDisplayDate(String(label))}
                        formatter={(value) => [`${value} Sessions`, "AI Referrals"]}
                      />
                      <Line
                        type="monotone"
                        dataKey="sessions"
                        stroke="#1a73e8"
                        strokeWidth={2.5}
                        dot={false}
                        activeDot={{ r: 4 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-48 flex items-center justify-center bg-[var(--app-bg)] rounded-lg">
                    <p className="text-xs text-[var(--text-muted)]">
                      No AI referral data for this date range
                    </p>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 mb-6">
                <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-5">
                  <h3 className="text-sm font-black text-[var(--text-main)] mb-1">
                    Top AI Platforms
                  </h3>
                  <p className="text-xs text-[var(--text-muted)] mb-4">
                    AI referral sources ranked by sessions
                  </p>

                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-[var(--border-soft)] text-xs text-[var(--text-muted)]">
                          <th className="text-left py-2 font-semibold">Platform</th>
                          <th className="text-right py-2 font-semibold">Sessions</th>
                          <th className="text-right py-2 font-semibold">Users</th>
                          <th className="text-right py-2 font-semibold">Conversions</th>
                          <th className="text-right py-2 font-semibold">% of AI Traffic</th>
                        </tr>
                      </thead>
                      <tbody>
                        {topPlatformsWithShare.slice(0, 8).map((item) => (
                          <tr
                            key={item.source}
                            className="border-b border-[var(--border-soft)] last:border-0"
                          >
                            <td className="py-2 text-[var(--text-main)] font-medium">
                              {item.source}
                            </td>
                            <td className="py-2 text-right text-[var(--text-main)]">
                              {item.sessions.toLocaleString()}
                            </td>
                            <td className="py-2 text-right text-[var(--text-main)]">
                              {item.users.toLocaleString()}
                            </td>
                            <td className="py-2 text-right text-[var(--text-main)]">
                              {item.conversions.toLocaleString()}
                            </td>
                            <td className="py-2 text-right text-[var(--text-main)]">
                              {item.share.toFixed(1)}%
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-5">
                  <h3 className="text-sm font-black text-[var(--text-main)] mb-1">
                    Top AI Landing Pages
                  </h3>
                  <p className="text-xs text-[var(--text-muted)] mb-4">
                    Pages receiving the most AI-referred sessions
                  </p>

                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-[var(--border-soft)] text-xs text-[var(--text-muted)]">
                          <th className="text-left py-2 font-semibold">Landing Page</th>
                          <th className="text-right py-2 font-semibold">Sessions</th>
                          <th className="text-right py-2 font-semibold">Users</th>
                          <th className="text-right py-2 font-semibold">Conversions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {topLandingPages.slice(0, 8).map((item) => (
                          <tr
                            key={item.landingPage}
                            className="border-b border-[var(--border-soft)] last:border-0"
                          >
                            <td className="py-2 text-[var(--text-main)] font-medium max-w-[240px] truncate">
                              {item.landingPage}
                            </td>
                            <td className="py-2 text-right text-[var(--text-main)]">
                              {item.sessions.toLocaleString()}
                            </td>
                            <td className="py-2 text-right text-[var(--text-main)]">
                              {item.users.toLocaleString()}
                            </td>
                            <td className="py-2 text-right text-[var(--text-main)]">
                              {item.conversions.toLocaleString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              {error && <p className="text-sm text-red-500 mt-3">{error}</p>}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}


export default function AiTrafficPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[var(--app-bg)]">
          <div className="text-sm text-[var(--text-muted)]">Loading AI traffic...</div>
        </div>
      }
    >
      <AiTrafficPageContent />
    </Suspense>
  );
}