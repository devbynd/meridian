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

type TrafficMetric = {
  date?: string;
  source?: string;
  landingPage?: string;
  medium?: string;
  sessions?: number;
  users?: number;
  conversions?: number;
  engagedSessions?: number;
engagementRate?: number;
userEngagementDuration?: number;
};

function TrafficPageContent() {
  const { status } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();

  const clientId = searchParams.get("clientId");

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [metrics, setMetrics] = useState<TrafficMetric[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [trafficType, setTrafficType] = useState<
  "all" | "ai" | "organic" | "social" | "direct" | "referral" | "paid"
>("all");

const [selectedSource, setSelectedSource] = useState("all");
const [availableSources, setAvailableSources] = useState<string[]>([]);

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

  const formatDuration = (seconds: number) => {
  const roundedSeconds = Math.round(seconds);
  const minutes = Math.floor(roundedSeconds / 60);
  const remainingSeconds = roundedSeconds % 60;

  if (minutes === 0) {
    return `${remainingSeconds}s`;
  }

  return `${minutes}m ${remainingSeconds}s`;
};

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

  const [selectedMedium, setSelectedMedium] = useState("all");
const [availableMediums, setAvailableMediums] = useState<string[]>([]);

const [trendMetric, setTrendMetric] = useState<
  "sessions" | "users" | "engagedSessions" | "engagementRate" | "avgEngagementTime"
>("sessions");

  const loadTrafficAcquisition= useCallback(async () => {
    if (status !== "authenticated" || !clientId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const res = await fetch(
`/api/ga4/traffic-acquisition?clientId=${clientId}&start=${appliedStartDate}&end=${appliedEndDate}&trafficType=${trafficType}&source=${encodeURIComponent(selectedSource)}&medium=${encodeURIComponent(selectedMedium)}`);

      const data = await res.json();

      if (!res.ok) {
        setError(data?.error || "Failed to load Traffic Acquisition.");
        setMetrics([]);
        return;
      }

      setMetrics(data.metrics || []);
      setAvailableSources(data.availableSources || []);
      setAvailableMediums(data.availableMediums || []);
      setLastUpdated(data.lastSyncedAt || null);
    } catch {
      setError("Failed to load Traffic Acquisition.");
      setMetrics([]);
    } finally {
      setLoading(false);
    }
  }, [
  status,
  clientId,
  appliedStartDate,
  appliedEndDate,
  trafficType,
  selectedSource,
  selectedMedium,
]);

  useEffect(() => {
    void loadTrafficAcquisition();
  }, [loadTrafficAcquisition]);

  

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
  start: appliedStartDate,
  end: appliedEndDate,
}),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data?.error || "Failed to refresh GA4 data.");
        return;
      }

      setLastUpdated(data.lastSyncedAt || new Date().toISOString());
      await loadTrafficAcquisition();
    } catch {
      setError("Failed to refresh GA4 data.");
    } finally {
      setSyncing(false);
    }
  };

const filteredMetrics = metrics;

const totalSessions = filteredMetrics.reduce(
  (sum, item) => sum + Number(item.sessions || 0),
  0
);

const totalUsers = filteredMetrics.reduce(
  (sum, item) => sum + Number(item.users || 0),
  0
);

const totalConversions = filteredMetrics.reduce(
  (sum, item) => sum + Number(item.conversions || 0),
  0
);

const totalEngagedSessions = filteredMetrics.reduce(
  (sum, item) => sum + Number(item.engagedSessions || 0),
  0
);

const overallEngagementRate =
  totalSessions > 0
    ? (totalEngagedSessions / totalSessions) * 100
    : 0;

    const totalUserEngagementDuration = filteredMetrics.reduce(
  (sum, item) => sum + Number(item.userEngagementDuration || 0),
  0
);

const averageEngagementTimePerSession =
  totalSessions > 0
    ? totalUserEngagementDuration / totalSessions
    : 0;

 const sourceOptions = availableSources;

 const trendMetricLabel = {
  sessions: "sessions",
  users: "users",
  engagedSessions: "engaged sessions",
  engagementRate: "engagement rate",
  avgEngagementTime: "average engagement time",
}[trendMetric];


useEffect(() => {
  if (
    selectedSource !== "all" &&
    !availableSources.includes(selectedSource)
  ) {
    setSelectedSource("all");
  }
}, [selectedSource, availableSources]);

useEffect(() => {
  if (
    selectedMedium !== "all" &&
    !availableMediums.includes(selectedMedium)
  ) {
    setSelectedMedium("all");
  }
}, [selectedMedium, availableMediums]);

  const topSources = Object.values(
    filteredMetrics.reduce(
      (
        acc: Record<
          string,
{
  source: string;
  sessions: number;
  users: number;
  conversions: number;
  engagedSessions: number;
  userEngagementDuration: number;
}        >,
        item
      ) => {
        const source = item.source || "Unknown";

        if (!acc[source]) {
          acc[source] = {
            source,
            sessions: 0,
            users: 0,
            conversions: 0,
            engagedSessions: 0,
            userEngagementDuration: 0,
          };
        }

        acc[source].sessions += Number(item.sessions || 0);
        acc[source].users += Number(item.users || 0);
        acc[source].conversions += Number(item.conversions || 0);
        acc[source].engagedSessions += Number(item.engagedSessions || 0);
        acc[source].userEngagementDuration += Number(
  item.userEngagementDuration || 0
);

        return acc;
      },
      {}
    )
  ).sort((a, b) => b.sessions - a.sessions);

  const topSourcesWithShare = topSources.map((platform) => ({
    ...platform,
    share: totalSessions > 0 ? (platform.sessions / totalSessions) * 100 : 0,
  }));

  const topSourceName = topSources[0]?.source ?? "N/A";

  const dailyTrendData = Object.values(
  filteredMetrics.reduce(
    (
      acc: Record<
        string,
        {
          date: string;
          sessions: number;
          users: number;
          engagedSessions: number;
          userEngagementDuration: number;
        }
      >,
      item
    ) => {
      const date = item.date?.split("T")[0] || "Unknown";

      if (!acc[date]) {
        acc[date] = {
          date,
          sessions: 0,
          users: 0,
          engagedSessions: 0,
          userEngagementDuration: 0,
        };
      }

      acc[date].sessions += Number(item.sessions || 0);
      acc[date].users += Number(item.users || 0);
      acc[date].engagedSessions += Number(item.engagedSessions || 0);
      acc[date].userEngagementDuration += Number(
        item.userEngagementDuration || 0
      );

      return acc;
    },
    {}
  )
)
  .map((item) => ({
    ...item,
    engagementRate:
      item.sessions > 0
        ? (item.engagedSessions / item.sessions) * 100
        : 0,
    avgEngagementTime:
      item.sessions > 0
        ? item.userEngagementDuration / item.sessions
        : 0,
  }))
  .sort(
    (a, b) =>
      new Date(a.date).getTime() - new Date(b.date).getTime()
  );

  const topLandingPages = Object.values(
    filteredMetrics.reduce(
      (
        acc: Record<
          string,
          {
  landingPage: string;
  sessions: number;
  users: number;
  conversions: number;
  engagedSessions: number;
  userEngagementDuration: number;
}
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
            engagedSessions: 0,
            userEngagementDuration: 0,
          };
        }

        acc[landingPage].sessions += Number(item.sessions || 0);
        acc[landingPage].users += Number(item.users || 0);
        acc[landingPage].conversions += Number(item.conversions || 0);
        acc[landingPage].engagedSessions += Number(
  item.engagedSessions || 0
);
acc[landingPage].userEngagementDuration += Number(
  item.userEngagementDuration || 0
);
        return acc;
      },
      {}
    )
  ).sort((a, b) => b.sessions - a.sessions);
  

  

  if (status === "loading") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--app-bg)]">
        <div className="text-sm text-[var(--text-muted)]">Loading Traffic Acquisition...</div>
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
                  Traffic Acquisition
                </span>
              </h1>

              <p className="text-xs text-[var(--text-muted)] mt-0.5 max-w-3xl">
                Analyze where website traffic comes from using Google Analytics 4, including search, social, direct, referral, paid, and AI sources.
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
            Showing traffic acquisition data from{" "}
            <span className="font-semibold text-[var(--text-main)]">
              {formatDisplayDate(appliedStartDate)}
            </span>{" "}
            to{" "}
            <span className="font-semibold text-[var(--text-main)]">
              {formatDisplayDate(appliedEndDate)}
            </span>
          </p>
{/* Date Range Card */}
<div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm px-5 py-4 mb-4">
  <div className="flex flex-col gap-4 lg:flex-row lg:items-center">
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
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
</div>

{/* Traffic Filters Card */}
<div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm px-5 py-4 mb-6">
  <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
    <div>
      <label className="block text-xs font-semibold text-[var(--text-main)] mb-1">
        Traffic Type
      </label>

      <select
        value={trafficType}
        onChange={(e) =>
          setTrafficType(
            e.target.value as
              | "all"
              | "ai"
              | "organic"
              | "social"
              | "direct"
              | "referral"
              | "paid"
          )
        }
        className="w-full border border-[var(--border-soft)] bg-[var(--app-bg)] text-[var(--text-main)] rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
      >
        <option value="all">All Traffic</option>
        <option value="ai">AI Traffic</option>
        <option value="organic">Organic Search</option>
        <option value="social">Social</option>
        <option value="direct">Direct</option>
        <option value="referral">Referral</option>
        <option value="paid">Paid</option>
      </select>
    </div>

    <div>
      <label className="block text-xs font-semibold text-[var(--text-main)] mb-1">
        Source
      </label>

      <select
        value={selectedSource}
        onChange={(e) => setSelectedSource(e.target.value)}
        className="w-full border border-[var(--border-soft)] bg-[var(--app-bg)] text-[var(--text-main)] rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
      >
        <option value="all">All Sources</option>

        {sourceOptions.map((source) => (
          <option key={source} value={source}>
            {source}
          </option>
        ))}
      </select>
    </div>

    <div>
      <label className="block text-xs font-semibold text-[var(--text-main)] mb-1">
        Medium
      </label>

      <select
        value={selectedMedium}
        onChange={(e) => setSelectedMedium(e.target.value)}
        className="w-full border border-[var(--border-soft)] bg-[var(--app-bg)] text-[var(--text-main)] rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
      >
        <option value="all">All Mediums</option>

        {availableMediums.map((medium) => (
          <option key={medium} value={medium}>
            {medium}
          </option>
        ))}
      </select>
    </div>
  </div>
</div>
          {!clientId ? (
            <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-8 text-center">
              <h2 className="text-lg font-black text-[var(--text-main)] mb-2">
                No client selected
              </h2>
              <p className="text-sm text-[var(--text-muted)]">
                Select a client from the sidebar to view Traffic Acquisition data.
              </p>
            </div>
          ) : loading ? (
            <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-8 text-center">
              <p className="text-sm text-[var(--text-muted)]">Loading Traffic Acquisition...</p>
            </div>
          ) : (
            <div>
           <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4 mb-6">
  <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-4">
    <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)] mb-1">
      Sessions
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
      Users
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
      Engaged Sessions
    </p>
    <p className="text-2xl font-black text-[var(--text-main)]">
      {totalEngagedSessions.toLocaleString()}
    </p>
    <p className="text-xs text-[var(--text-muted)] mt-1">
      Sessions with meaningful engagement
    </p>
  </div>

  <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-4">
    <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)] mb-1">
      Engagement Rate
    </p>
    <p className="text-2xl font-black text-[var(--text-main)]">
      {overallEngagementRate.toFixed(1)}%
    </p>
    <p className="text-xs text-[var(--text-muted)] mt-1">
      Engaged sessions as a share of sessions
    </p>
  </div>
  <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-4">
  <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)] mb-1">
    Avg Engagement Time
  </p>

  <p className="text-2xl font-black text-[var(--text-main)]">
    {formatDuration(averageEngagementTimePerSession)}
  </p>

  <p className="text-xs text-[var(--text-muted)] mt-1">
    Average engagement time per session
  </p>
</div>
</div>


              <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-5 mb-6">
               <div className="flex flex-col gap-3 mb-4 sm:flex-row sm:items-start sm:justify-between">
  <div>
    <h3 className="text-sm font-black text-[var(--text-main)] mb-1">
      Traffic Trend
    </h3>

    <p className="text-xs text-[var(--text-muted)]">
      Daily {trendMetricLabel} over the selected period
    </p>
  </div>

  <select
    value={trendMetric}
    onChange={(e) =>
      setTrendMetric(
        e.target.value as
          | "sessions"
          | "users"
          | "engagedSessions"
          | "engagementRate"
          | "avgEngagementTime"
      )
    }
    className="border border-[var(--border-soft)] bg-[var(--app-bg)] text-[var(--text-main)] rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
  >
    <option value="sessions">Sessions</option>
    <option value="users">Users</option>
    <option value="engagedSessions">Engaged Sessions</option>
    <option value="engagementRate">Engagement Rate</option>
    <option value="avgEngagementTime">Avg Engagement Time</option>
  </select>
</div>

                {dailyTrendData.length > 0 ? (
                  <ResponsiveContainer width="100%" height={260}>
                    <LineChart data={dailyTrendData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                      <XAxis
                        dataKey="date"
                        tick={{ fontSize: 10 }}
                        tickFormatter={formatChartDate}
                      />
                      <YAxis tick={{ fontSize: 10 }} />
                   <Tooltip
  labelFormatter={(label) => formatDisplayDate(String(label))}
  formatter={(value) => {
    const numericValue = Number(value || 0);

    if (trendMetric === "engagementRate") {
      return [`${numericValue.toFixed(1)}%`, "Engagement Rate"];
    }

    if (trendMetric === "avgEngagementTime") {
      return [formatDuration(numericValue), "Avg Engagement Time"];
    }

    const labels = {
      sessions: "Sessions",
      users: "Users",
      engagedSessions: "Engaged Sessions",
    };


    return [
      numericValue.toLocaleString(),
      labels[trendMetric as keyof typeof labels],
    ];
  }}
/>
                      <Line
  type="monotone"
  dataKey={trendMetric}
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
                      No traffic data for this date range
                    </p>
                  </div>
                )}
              </div>

<div className="space-y-4 mb-6">  
  <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-5">
    <h3 className="text-sm font-black text-[var(--text-main)] mb-1">
      Top Sources
    </h3>

    <p className="text-xs text-[var(--text-muted)] mb-4">
      Traffic sources ranked by sessions
    </p>

    <div className="overflow-x-auto">
<table className="w-full min-w-[760px] text-sm">        <thead>
          <tr className="border-b border-[var(--border-soft)] text-xs text-[var(--text-muted)]">
            <th className="text-left py-2 font-semibold">Source</th>
          <th className="text-right py-2 px-3 font-semibold">Sessions</th>
<th className="text-right py-2 px-3 font-semibold">Users</th>
         
            <th className="text-right py-2 font-semibold">
              Engaged Sessions
            </th>

              <th className="text-right py-2 font-semibold">
              Engagement Rate
            </th>

               <th className="text-right py-2 font-semibold">
  Avg Engagement Time
</th>
          
            
            <th className="text-right py-2 font-semibold">
              Traffic Share
            </th>
          </tr>
        </thead>

       <tbody>
  {topSourcesWithShare.length > 0 ? (
    topSourcesWithShare.slice(0, 8).map((item) => (
      <tr
        key={item.source}
        className="border-b border-[var(--border-soft)] last:border-0"
      >
        <td className="py-2 text-[var(--text-main)] font-medium">
          {item.source}
        </td>

        <td className="py-2 px-3 text-right text-[var(--text-main)]">
          {item.sessions.toLocaleString()}
        </td>

        <td className="py-2 px-3 text-right text-[var(--text-main)]">
          {item.users.toLocaleString()}
        </td>

        <td className="py-2 text-right text-[var(--text-main)]">
          {item.engagedSessions.toLocaleString()}
        </td>

        <td className="py-2 text-right text-[var(--text-main)]">
          {item.sessions > 0
            ? ((item.engagedSessions / item.sessions) * 100).toFixed(1)
            : "0.0"}
          %
        </td>

        <td className="py-2 text-right text-[var(--text-main)]">
          {formatDuration(
            item.sessions > 0
              ? item.userEngagementDuration / item.sessions
              : 0
          )}
        </td>

        <td className="py-2 text-right text-[var(--text-main)]">
          {item.share.toFixed(1)}%
        </td>
      </tr>
    ))
  ) : (
    <tr>
      <td
        colSpan={7}
        className="py-10 text-center text-xs text-[var(--text-muted)]"
      >
        No source data for the selected filters
      </td>
    </tr>
  )}
</tbody>
      </table>
    </div>
  </div>

  <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-5">
    <h3 className="text-sm font-black text-[var(--text-main)] mb-1">
      Top Landing Pages
    </h3>

    <p className="text-xs text-[var(--text-muted)] mb-4">
      Pages receiving the most sessions
    </p>

    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-[var(--border-soft)] text-xs text-[var(--text-muted)]">
            <th className="text-left py-2 font-semibold">
              Landing Page
            </th>
            <th className="text-right py-2 font-semibold">Sessions</th>
            <th className="text-right py-2 font-semibold">Users</th>
            <th className="text-right py-2 font-semibold">
              Engaged Sessions
            </th>
            <th className="text-right py-2 font-semibold">
              Engagement Rate
            </th>
            <th className="text-right py-2 font-semibold">
  Avg Engagement Time
</th>
          </tr>
        </thead>
<tbody>
  {topLandingPages.length > 0 ? (
    topLandingPages.slice(0, 8).map((item) => (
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
          {item.engagedSessions.toLocaleString()}
        </td>

        <td className="py-2 text-right text-[var(--text-main)]">
          {item.sessions > 0
            ? ((item.engagedSessions / item.sessions) * 100).toFixed(1)
            : "0.0"}
          %
        </td>

        <td className="py-2 text-right text-[var(--text-main)]">
          {formatDuration(
            item.sessions > 0
              ? item.userEngagementDuration / item.sessions
              : 0
          )}
        </td>
      </tr>
    ))
  ) : (
    <tr>
      <td
        colSpan={6}
        className="py-10 text-center text-xs text-[var(--text-muted)]"
      >
        No landing page data for the selected filters
      </td>
    </tr>
  )}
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



export default function TrafficAcquisitionPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[var(--app-bg)]">
          <div className="text-sm text-[var(--text-muted)]">Loading Traffic Acquisition...</div>
        </div>
      }
    >
      <TrafficPageContent />
    </Suspense>
  );
}