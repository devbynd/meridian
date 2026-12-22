"use client";

import { Activity, Eye, Sparkles, type LucideIcon } from "lucide-react";
import { useId, useMemo } from "react";
import { StudioDailyChart } from "@/components/studio-daily-chart";

export function PerformanceMetric({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <section className="studio-tile studio-overview-metric studio-performance-metric">
      <h2>
        <Icon size={16} />
        {label}
      </h2>
      <strong>{value}</strong>
      {hint && <p className="text-xs text-muted">{hint}</p>}
    </section>
  );
}

type DailyPerformance = Record<string, unknown>;

const dayMs = 86_400_000;

function summarizePerformanceTrend(data: DailyPerformance[], dataKey: string) {
  const days = data.flatMap(row => {
    if (typeof row.date !== "string") return [];
    const time = Date.parse(row.date.slice(0, 10));
    if (!Number.isFinite(time)) return [];
    return [{ time, value: row[dataKey] }];
  }).sort((a, b) => a.time - b.time);
  const first = days[0]?.time;
  const last = days.at(-1)?.time;
  const span = first === undefined || last === undefined ? 0 : (last - first) / dayMs + 1;
  if (span <= 45 || first === undefined || last === undefined) {
    return { points: data, interval: "Daily", average: false, dates: new Map<string, [string, string]>() };
  }

  const interval = span > 1095 ? "Quarterly" : span > 180 ? "Monthly" : "Weekly";
  // Adding daily Instagram reach or accounts engaged would count the same accounts multiple times.
  const average = dataKey === "reach" || dataKey === "accounts_engaged";
  const dateKey = (time: number) => new Date(time).toISOString().slice(0, 10);
  const dates = new Map<string, [string, string]>();
  const points: DailyPerformance[] = [];
  let index = 0;
  for (let start = first; start <= last;) {
    const date = new Date(start);
    const month = date.getUTCMonth();
    const next = interval === "Weekly"
      ? start + (7 - (date.getUTCDay() + 6) % 7) * dayMs
      : Date.UTC(date.getUTCFullYear(), interval === "Monthly" ? month + 1 : Math.floor(month / 3) * 3 + 3, 1);
    let sum = 0;
    let reportedDays = 0;
    while (index < days.length && days[index].time < next) {
      const { value } = days[index++];
      if ((typeof value === "number" || (typeof value === "string" && value.trim())) && Number.isFinite(Number(value))) {
        sum += Number(value);
        reportedDays++;
      }
    }
    const key = dateKey(start);
    dates.set(key, [key, dateKey(Math.min(last, next - dayMs))]);
    points.push({ date: key, [dataKey]: reportedDays === 0 ? null : average ? Math.round(sum / reportedDays) : sum });
    start = next;
  }
  return { points, interval, average, dates };
}

export function PerformanceTrend({
  data,
  dataKey,
  label,
  kind,
  icon,
  formatTick,
  formatDate,
}: {
  data: DailyPerformance[];
  dataKey: string;
  label: string;
  kind?: "engagements" | "visibility";
  icon?: LucideIcon;
  formatTick: (date: string) => string;
  formatDate: (date: string) => string;
}) {
  const isEngagement = kind === "engagements";
  const Icon = icon ?? (isEngagement ? Activity : Eye);
  const headingId = useId();
  const trend = useMemo(() => summarizePerformanceTrend(data, dataKey), [data, dataKey]);
  const hasValues = trend.points.some((row) => row[dataKey] != null);
  const title = trend.average ? `${label} · Daily average` : `${trend.interval} ${label}`;

  return (
    <section
      className="studio-tile studio-performance-trend"
      data-kind={kind}
      aria-labelledby={headingId}
    >
      <header className="studio-overview-card-header">
        <h2 id={headingId}>
          <Icon size={17} />
          {title}
        </h2>
        {trend.average && <span className="studio-trend-interval">{trend.interval} · Reported days</span>}
      </header>
      {hasValues ? (
        <StudioDailyChart
          className="studio-performance-chart"
          data={trend.points}
          dataKey={dataKey}
          label={trend.average ? "Avg. daily " + label.toLowerCase() : label}
          formatTick={trend.interval === "Monthly" || trend.interval === "Quarterly"
            ? date => new Date(date.slice(0, 10) + "T00:00:00").toLocaleDateString("en-US", { month: "short", year: "2-digit" })
            : formatTick}
          formatDate={date => {
            const range = trend.dates.get(date);
            return range && range[0] !== range[1]
              ? `${formatDate(range[0])} – ${formatDate(range[1])}`
              : formatDate(date);
          }}
        />
      ) : (
        <p className="studio-performance-chart-empty">
          No daily data in this range.
        </p>
      )}
    </section>
  );
}

export function PerformanceContentInsights({ rows }: {
  rows: { icon: LucideIcon; name: string; value: string }[];
}) {
  return (
    <section className="studio-tile studio-content-insights">
      <header className="studio-overview-card-header">
        <h2><Sparkles size={16} /> Content insights</h2>
      </header>
      <dl>
        {rows.map(({ icon: Icon, name, value }) => (
          <div key={name}>
            <dt><Icon size={15} aria-hidden />{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
