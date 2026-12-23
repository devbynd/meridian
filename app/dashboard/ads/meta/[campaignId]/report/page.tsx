"use client";

import { fetchAnalytics } from "@/lib/analytics-request-cache";

import { downloadReportPdf } from "@/lib/report-pdf";
import { useSession } from "next-auth/react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  Suspense,
  useCallback,
  useEffect,
  useState,
} from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

type TrendMetric =
  | "spend"
  | "reach"
  | "impressions"
  | "clicks"
  | "frequency"
  | "messagingConversationsStarted"
  | "newMessagingContacts"
  | "costPerResult"
  | "linkClicks"
  | "cpm";

type PerformanceValues = {
  spend: number;
  reach: number;
  impressions: number;
  clicks: number;
  ctr: number;
  cpc: number;
  cpm: number;
  frequency: number;
  results: number;
  costPerResult: number;
  linkClicks: number;
  messagingConversationsStarted: number;
  newMessagingContacts: number;
};

type DailyMetric = PerformanceValues & { date: string };
type Campaign = Partial<PerformanceValues> & {
  campaignId: string;
  campaignName: string;
  status?: string;
  objective?: string;
};
type AdSetRow = PerformanceValues & {
  adSetId: string;
  adSetName: string;
  status?: string;
};
type AdRow = PerformanceValues & {
  adId: string;
  adName: string;
  adSetName?: string;
  status?: string;
};

type BreakdownMetricKey =
  | "spend"
  | "reach"
  | "impressions"
  | "frequency"
  | "clicks"
  | "linkClicks"
  | "messagingConversationsStarted"
  | "newMessagingContacts"
  | "ctr"
  | "cpc"
  | "costPerResult"
  | "cpm";

const ALL_REPORT_METRICS: TrendMetric[] = [
  "spend",
  "reach",
  "impressions",
  "clicks",
  "frequency",
  "messagingConversationsStarted",
  "newMessagingContacts",
  "costPerResult",
  "linkClicks",
  "cpm",
];

const ALL_COLUMNS: BreakdownMetricKey[] = [
  "spend",
  "reach",
  "impressions",
  "frequency",
  "clicks",
  "linkClicks",
  "messagingConversationsStarted",
  "newMessagingContacts",
  "ctr",
  "cpc",
  "costPerResult",
  "cpm",
];

const DEFAULT_COLUMNS: BreakdownMetricKey[] = [
  "spend",
  "reach",
  "impressions",
  "frequency",
];

function formatDate(value: string, includeYear = true) {
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  const date = new Date(year, month - 1, day);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    ...(includeYear ? { year: "numeric" as const } : {}),
  });
}

function summarize(
  apiSummary: Partial<PerformanceValues> | undefined,
  campaign: Campaign | undefined,
  metrics: DailyMetric[],
): PerformanceValues {
  const totals = metrics.reduce(
    (result, row) => ({
      spend: result.spend + Number(row.spend || 0),
      reach: result.reach + Number(row.reach || 0),
      impressions: result.impressions + Number(row.impressions || 0),
      clicks: result.clicks + Number(row.clicks || 0),
      results: result.results + Number(row.results || 0),
      linkClicks: result.linkClicks + Number(row.linkClicks || 0),
      messagingConversationsStarted:
        result.messagingConversationsStarted +
        Number(row.messagingConversationsStarted || 0),
      newMessagingContacts:
        result.newMessagingContacts + Number(row.newMessagingContacts || 0),
    }),
    {
      spend: 0,
      reach: 0,
      impressions: 0,
      clicks: 0,
      results: 0,
      linkClicks: 0,
      messagingConversationsStarted: 0,
      newMessagingContacts: 0,
    },
  );

  const value = <K extends keyof typeof totals>(key: K) =>
    Number(apiSummary?.[key] ?? campaign?.[key] ?? totals[key] ?? 0);
  const spend = value("spend");
  const reach = value("reach");
  const impressions = value("impressions");
  const clicks = value("clicks");
  const results = value("results");

  return {
    spend,
    reach,
    impressions,
    clicks,
    results,
    linkClicks: value("linkClicks"),
    messagingConversationsStarted: value("messagingConversationsStarted"),
    newMessagingContacts: value("newMessagingContacts"),
    ctr: Number(
      apiSummary?.ctr ??
        campaign?.ctr ??
        (impressions > 0 ? (clicks / impressions) * 100 : 0),
    ),
    cpc: Number(
      apiSummary?.cpc ?? campaign?.cpc ?? (clicks > 0 ? spend / clicks : 0),
    ),
    cpm: Number(
      apiSummary?.cpm ??
        campaign?.cpm ??
        (impressions > 0 ? (spend / impressions) * 1000 : 0),
    ),
    frequency: Number(
      apiSummary?.frequency ??
        campaign?.frequency ??
        (reach > 0 ? impressions / reach : 0),
    ),
    costPerResult: Number(
      apiSummary?.costPerResult ??
        campaign?.costPerResult ??
        (results > 0 ? spend / results : 0),
    ),
  };
}

function CampaignReportContent() {
  const { data: session, status } = useSession();
  const userId = (session?.user as { id?: string } | undefined)?.id;
  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();

  const rawCampaignId = params.campaignId;
  const campaignId = Array.isArray(rawCampaignId)
    ? rawCampaignId[0]
    : String(rawCampaignId || "");
  const clientId = searchParams.get("clientId") || "";
  const start = searchParams.get("start") || "";
  const end = searchParams.get("end") || "";

  const parseMetrics = (key: string, fallback: TrendMetric[]) => {
    const raw = searchParams.get(key);
    if (raw === null) return fallback;
    return raw
      .split(",")
      .filter((item): item is TrendMetric =>
        ALL_REPORT_METRICS.includes(item as TrendMetric),
      );
  };

  const kpiMetrics = parseMetrics("kpis", ALL_REPORT_METRICS);
  const chartMetrics = parseMetrics("charts", ["spend"]);
  const tableMetrics = parseMetrics("tables", []);
  const selectedSections = new Set(
    (searchParams.get("sections") ?? "adSetsTable,adsTable")
      .split(",")
      .filter(Boolean),
  );

  const parseColumns = (key: string) => {
    const raw = searchParams.get(key);
    if (!raw) return DEFAULT_COLUMNS;
    const columns = raw
      .split(",")
      .filter((item): item is BreakdownMetricKey =>
        ALL_COLUMNS.includes(item as BreakdownMetricKey),
      );
    return columns.length > 0 ? columns : DEFAULT_COLUMNS;
  };

  const adSetColumns = parseColumns("adSetColumns");
  const adColumns = parseColumns("adColumns");

  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [summary, setSummary] = useState<PerformanceValues | null>(null);
  const [metrics, setMetrics] = useState<DailyMetric[]>([]);
  const [adSets, setAdSets] = useState<AdSetRow[]>([]);
  const [ads, setAds] = useState<AdRow[]>([]);
  const [currency, setCurrency] = useState("USD");
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (status === "unauthenticated") router.push("/login");
  }, [status, router]);

  const loadReport = useCallback(async () => {
    if (status !== "authenticated" || !clientId || !campaignId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");
    try {
      const query = new URLSearchParams({ clientId, start, end, campaignId });
      const response = await fetchAnalytics(userId, `/api/meta/ads-breakdown?${query.toString()}`);
      const data = await response.json();
      if (!response.ok || data.error) {
        throw new Error(data.error || "Unable to load campaign report.");
      }

      const nextMetrics: DailyMetric[] = data.metrics || [];
      const nextCampaign: Campaign = data.campaign ||
        (data.campaignBreakdown || []).find(
          (item: Campaign) => item.campaignId === campaignId,
        ) ||
        data.campaignBreakdown?.[0] || {
          campaignId,
          campaignName: `Campaign ${campaignId}`,
        };

      setCampaign(nextCampaign);
      setMetrics(nextMetrics);
      setAdSets(data.adSetBreakdown || []);
      setAds(data.adBreakdown || []);
      setSummary(summarize(data.summary, nextCampaign, nextMetrics));
      setCurrency(data.currency || "USD");
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to load campaign report.",
      );
    } finally {
      setLoading(false);
    }
  }, [status, userId, clientId, campaignId, start, end]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  const formatCurrency = useCallback(
    (value: number) =>
      new Intl.NumberFormat("en-US", {
        style: "currency",
        currency,
        maximumFractionDigits: 2,
      }).format(Number(value || 0)),
    [currency],
  );

  const metricLabels: Record<TrendMetric, string> = {
    spend: "Spend",
    reach: "Reach",
    impressions: "Impressions",
    clicks: "Clicks",
    frequency: "Frequency",
    messagingConversationsStarted: "Messaging Conversations Started",
    newMessagingContacts: "New Messaging Contacts",
    costPerResult: "Cost per Result",
    linkClicks: "Link Clicks",
    cpm: "Cost per Mille (CPM)",
  };

  const formatMetric = (metric: TrendMetric, value: number) => {
    if (["spend", "costPerResult", "cpm"].includes(metric)) {
      return formatCurrency(value);
    }
    if (metric === "frequency") return Number(value || 0).toFixed(2);
    return Number(value || 0).toLocaleString();
  };

  const kpis = summary
    ? [
        {
          id: "spend" as const,
          label: "Total Spend",
          value: formatCurrency(summary.spend),
        },
        {
          id: "reach" as const,
          label: "Total Reach",
          value: summary.reach.toLocaleString(),
        },
        {
          id: "impressions" as const,
          label: "Impressions",
          value: summary.impressions.toLocaleString(),
        },
        {
          id: "clicks" as const,
          label: "Clicks",
          value: summary.clicks.toLocaleString(),
        },
        {
          id: "frequency" as const,
          label: "Frequency",
          value: summary.frequency.toFixed(2),
        },
        {
          id: "messagingConversationsStarted" as const,
          label: "Messaging Conversations Started",
          value: summary.messagingConversationsStarted.toLocaleString(),
        },
        {
          id: "newMessagingContacts" as const,
          label: "New Messaging Contacts",
          value: summary.newMessagingContacts.toLocaleString(),
        },
        {
          id: "costPerResult" as const,
          label: "Cost per Result",
          value: formatCurrency(summary.costPerResult),
        },
        {
          id: "linkClicks" as const,
          label: "Link Clicks",
          value: summary.linkClicks.toLocaleString(),
        },
        {
          id: "cpm" as const,
          label: "Cost per Mille (CPM)",
          value: formatCurrency(summary.cpm),
        },
      ].filter((item) => kpiMetrics.includes(item.id))
    : [];

  const downloadPdf = async () => {
    if (exporting) return;
    setExporting(true);
    setExportError("");
    try {
      const breakdownLabels: Record<BreakdownMetricKey, string> = {
        spend: "Spend",
        reach: "Reach",
        impressions: "Impressions",
        frequency: "Frequency",
        clicks: "Clicks",
        linkClicks: "Link Clicks",
        messagingConversationsStarted: "Messaging Conversations",
        newMessagingContacts: "New Contacts",
        ctr: "CTR",
        cpc: "CPC",
        costPerResult: "Cost per Result",
        cpm: "CPM",
      };
      const formatBreakdown = (
        row: PerformanceValues,
        column: BreakdownMetricKey,
      ) => {
        const value = Number(row[column] || 0);
        if (["spend", "cpc", "costPerResult", "cpm"].includes(column)) {
          return formatCurrency(value);
        }
        if (column === "frequency") return value.toFixed(2);
        if (column === "ctr") return `${value.toFixed(2)}%`;
        return value.toLocaleString();
      };

      const reportTables = Array.from(
        { length: Math.ceil(tableMetrics.length / 4) },
        (_, index) => tableMetrics.slice(index * 4, index * 4 + 4),
      ).map((metricGroup, index) => ({
        title: `Daily Performance${tableMetrics.length > 4 ? ` ${index + 1}` : ""}`,
        columns: ["Date", ...metricGroup.map((metric) => metricLabels[metric])],
        rows: metrics.map((row) => [
          formatDate(row.date),
          ...metricGroup.map((metric) =>
            formatMetric(metric, Number(row[metric] || 0)),
          ),
        ]),
      }));

      if (selectedSections.has("adSetsTable")) {
        reportTables.push({
          title: "Ad Sets",
          columns: [
            "Name",
            "Status",
            ...adSetColumns.map((column) => breakdownLabels[column]),
          ],
          rows: adSets.map((row) => [
            `${row.adSetName}\nID ${row.adSetId}`,
            row.status || "Unknown",
            ...adSetColumns.map((column) => formatBreakdown(row, column)),
          ]),
        });
      }

      if (selectedSections.has("adsTable")) {
        reportTables.push({
          title: "Ads",
          columns: [
            "Name",
            "Status",
            ...adColumns.map((column) => breakdownLabels[column]),
          ],
          rows: ads.map((row) => [
            `${row.adName}\n${row.adSetName ? `${row.adSetName} | ` : ""}ID ${row.adId}`,
            row.status || "Unknown",
            ...adColumns.map((column) => formatBreakdown(row, column)),
          ]),
        });
      }

      await downloadReportPdf(
        {
          brand: "MERIDIAN | META ADS",
          brandColor: [239, 68, 68],
          title: campaign?.campaignName || "Campaign Report",
          meta: [
            `${campaign?.objective || "Campaign performance"} | ID ${campaignId}`,
            `${formatDate(start)} to ${formatDate(end)}`,
          ],
          kpis: kpis.map((item) => ({
            label: item.label,
            value: item.value,
          })),
          charts: chartMetrics.map((metric) => ({
            title: `${metricLabels[metric]} Over Time`,
            subtitle: `Daily ${metricLabels[metric].toLowerCase()}`,
            labels: metrics.map((row) => formatDate(row.date, false)),
            values: metrics.map((row) => Number(row[metric] || 0)),
            color: [239, 68, 68] as [number, number, number],
            formatValue: (value: number) => formatMetric(metric, value),
          })),
          tables: reportTables,
        },
        `${(campaign?.campaignName || "Meta Ads Campaign").replace(/[^a-z0-9]+/gi, "-")}-${start}-${end}.pdf`,
      );
    } catch (downloadError) {
      console.error("Meta Ads campaign PDF download failed:", downloadError);
      setExportError(
        downloadError instanceof Error && downloadError.message
          ? `Unable to download the PDF: ${downloadError.message}`
          : "Unable to download the PDF. Please try again.",
      );
    } finally {
      setExporting(false);
    }
  };

  if (status === "loading" || loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-sunken text-sm text-muted">
        Preparing campaign report...
      </div>
    );
  }

  return (
    <div className="report-preview min-h-screen bg-sunken px-4 py-8 text-ink sm:px-8">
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

      {exportError && (
        <div className="no-export mx-auto mb-4 max-w-6xl rounded-xl border border-edge bg-tile px-4 py-3 text-sm text-accent-ink">
          {exportError}
        </div>
      )}

      {error ? (
        <div className="mx-auto max-w-6xl rounded-xl border border-edge bg-tile p-8 text-sm text-accent-ink">
          {error}
        </div>
      ) : (
        <div
          className="report-sheet mx-auto max-w-6xl bg-tile p-8 sm:p-10"
        >
          <header
            className="mb-8 border-b border-edge pb-6"
            data-pdf-section
            data-report-header
          >
            <p className="text-sm font-black tracking-[0.18em] text-accent-ink">
              MERIDIAN
            </p>
            <h1 className="mt-2 text-3xl font-black">
              {campaign?.campaignName || "Campaign Report"}
            </h1>
            <p className="mt-2 text-sm text-muted">
              {campaign?.objective || "Campaign performance"} · ID {campaignId}
            </p>
            <p className="mt-1 text-xs text-muted">
              {formatDate(start)} to {formatDate(end)}
            </p>
          </header>

          {kpis.length > 0 && (
            <section className="mb-10" data-pdf-section data-report-summary>
              <h2 className="mb-4 text-lg font-black">Campaign Summary</h2>
              <div className="report-kpi-grid grid grid-cols-2 gap-4 lg:grid-cols-4">
                {kpis.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-edge p-5"
                  >
                    <p className="text-xs font-semibold text-muted">
                      {item.label}
                    </p>
                    <p className="mt-2 text-2xl font-black">{item.value}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {chartMetrics.map((chartMetric) => (
            <section
              key={chartMetric}
              className="mb-10"
              data-pdf-section
              data-report-chart
            >
              <h2 className="text-lg font-black">
                {metricLabels[chartMetric]} Over Time
              </h2>
              <p className="mb-5 mt-1 text-xs text-muted">
                Daily {metricLabels[chartMetric].toLowerCase()}
              </p>
              {metrics.length > 0 ? (
                <div className="h-[360px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={metrics}
                      margin={{ top: 10, right: 24, left: 8, bottom: 5 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--studio-edge)" />
                      <XAxis
                        dataKey="date"
                        tickFormatter={(value) =>
                          formatDate(String(value), false)
                        }
                        tick={{ fontSize: 11 }}
                      />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip
                        labelFormatter={(value) => formatDate(String(value))}
                        formatter={(value) => [
                          formatMetric(chartMetric, Number(value || 0)),
                          metricLabels[chartMetric],
                        ]}
                      />
                      <Line
                        type="monotone"
                        dataKey={chartMetric}
                        stroke="#ef4444" 
                        strokeWidth={2.5}
                        dot={false}
                        connectNulls={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="rounded-xl bg-canvas py-16 text-center text-sm text-muted">
                  No performance data for this date range.
                </div>
              )}
            </section>
          ))}

          {Array.from(
            { length: Math.ceil(tableMetrics.length / 4) },
            (_, index) => tableMetrics.slice(index * 4, index * 4 + 4),
          ).map((metricGroup, index) => (
            <section
              key={metricGroup.join("-")}
              className="mb-10"
              data-pdf-section
            >
              <h2 className="mb-4 text-lg font-black">
                Daily Performance
                {tableMetrics.length > 4 ? ` ${index + 1}` : ""}
              </h2>
              <div className="overflow-hidden rounded-xl border border-edge">
                <table className="w-full text-sm">
                  <thead className="bg-canvas text-xs text-muted">
                    <tr>
                      <th className="px-4 py-3 text-left">Date</th>
                      {metricGroup.map((tableMetric) => (
                        <th key={tableMetric} className="px-4 py-3 text-right">
                          {metricLabels[tableMetric]}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {metrics.map((row) => (
                      <tr key={row.date} className="border-t border-edge">
                        <td className="px-4 py-3">{formatDate(row.date)}</td>
                        {metricGroup.map((tableMetric) => (
                          <td
                            key={tableMetric}
                            className="px-4 py-3 text-right"
                          >
                            {formatMetric(
                              tableMetric,
                              Number(row[tableMetric] || 0),
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ))}

          {selectedSections.has("adSetsTable") && (
            <BreakdownReportTable
              title="Ad Sets"
              rows={adSets.map((row) => ({
                ...row,
                id: row.adSetId,
                name: row.adSetName,
              }))}
              columns={adSetColumns}
              formatCurrency={formatCurrency}
            />
          )}

          {selectedSections.has("adsTable") && (
            <BreakdownReportTable
              title="Ads"
              rows={ads.map((row) => ({
                ...row,
                id: row.adId,
                name: row.adName,
                parentName: row.adSetName,
              }))}
              columns={adColumns}
              formatCurrency={formatCurrency}
            />
          )}
        </div>
      )}
    </div>
  );
}

type BreakdownRow = PerformanceValues & {
  id: string;
  name: string;
  parentName?: string;
  status?: string;
};

function BreakdownReportTable({
  title,
  rows,
  columns,
  formatCurrency,
}: {
  title: string;
  rows: BreakdownRow[];
  columns: BreakdownMetricKey[];
  formatCurrency: (value: number) => string;
}) {
  const labels: Record<BreakdownMetricKey, string> = {
    spend: "Spend",
    reach: "Reach",
    impressions: "Impressions",
    frequency: "Frequency",
    clicks: "Clicks",
    linkClicks: "Link Clicks",
    messagingConversationsStarted: "Messaging Conversations",
    newMessagingContacts: "New Contacts",
    ctr: "CTR",
    cpc: "CPC",
    costPerResult: "Cost per Result",
    cpm: "CPM",
  };
  const renderValue = (row: BreakdownRow, column: BreakdownMetricKey) => {
    const value = Number(row[column] || 0);
    if (["spend", "cpc", "costPerResult", "cpm"].includes(column))
      return formatCurrency(value);
    if (column === "frequency") return value.toFixed(2);
    if (column === "ctr") return `${value.toFixed(2)}%`;
    return value.toLocaleString();
  };

  return (
    <section className="mb-10" data-pdf-section>
      <h2 className="mb-1 text-lg font-black">{title}</h2>
      <p className="mb-4 text-xs text-muted">
        {rows.length} {title.toLowerCase()}
      </p>
      <div className="overflow-hidden rounded-xl border border-edge">
        <table className="w-full text-[11px]">
          <thead className="bg-canvas text-muted">
            <tr>
              <th className="px-3 py-3 text-left">Name</th>
              <th className="px-3 py-3 text-left">Status</th>
              {columns.map((column) => (
                <th key={column} className="px-3 py-3 text-right">
                  {labels[column]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="border-t border-edge">
                <td className="max-w-[260px] px-3 py-3">
                  <p className="font-semibold">{row.name}</p>
                  <p className="mt-0.5 text-[9px] text-muted">
                    {row.parentName ? `${row.parentName} · ` : ""}ID {row.id}
                  </p>
                </td>
                <td className="px-3 py-3">{row.status || "Unknown"}</td>
                {columns.map((column) => (
                  <td key={column} className="px-3 py-3 text-right">
                    {renderValue(row, column)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default function CampaignReportPage() {
  return (
    <Suspense
      fallback={<div className="p-8 text-sm">Preparing campaign report...</div>}
    >
      <CampaignReportContent />
    </Suspense>
  );
}