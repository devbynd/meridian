import { useId } from "react";
import {
  Area, ComposedChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";

type Row = { date?: string; [key: string]: string | number | null | undefined };
type Series = { key: string; label: string };

const colors = ["#ff574c", "#5462e8"];
const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

export function DailyChart({ data, series, title, formatDate, highlightGains = false }: {
  highlightGains?: boolean;
  data: Row[];
  series: Series[];
  title: string;
  formatDate: (date: string, year?: boolean) => string;
}) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const primary = series[0].key;
  const peak = data.reduce<Row | undefined>((best, row) =>
    row[primary] != null && (!best || Number(row[primary]) > Number(best[primary])) ? row : best,
    undefined);
  const comparison = series.length > 1;
  const maxGain = Number(peak?.[primary] ?? 0);
  const showGains = highlightGains && data.length <= 31;
  const hasData = data.some(row => series.some(item => row[item.key] != null));
  const spansYears = data[0]?.date?.slice(0,4) !== data.at(-1)?.date?.slice(0,4);
  return (
    <article className="panel">
      <div className="row">
        <h3>{title}</h3>
        {comparison ? (
          <div className="legend">
            {series.map(({ key, label }, i) => (
              <span key={key} className="series"><i style={{ background: colors[i] }} />{label}</span>
            ))}
          </div>
        ) : peak?.date && Number(peak[primary]) > 0 ? (
          <small>Peak · {Number(peak[primary]).toLocaleString()} on {formatDate(peak.date)}</small>
        ) : null}
      </div>
      <div className="plot">
        {hasData ? (
          <ResponsiveContainer width="100%" height={comparison ? 304 : 170}>
            <ComposedChart data={data} margin={{ top: 8, bottom: 0, left: 0, right: 12 }}>
              <defs>
                {series.map(({ key }, i) => (
                  <linearGradient key={key} id={id + key} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={colors[i]} stopOpacity={0.24} />
                    <stop offset="100%" stopColor={colors[i]} stopOpacity={0.015} />
                  </linearGradient>
                ))}
              </defs>
              <CartesianGrid vertical={false} stroke="var(--line)" />
              <XAxis dataKey="date" axisLine={false} tickLine={false} tickMargin={10}
                tick={{ fill: "var(--quiet)", fontSize: 12 }} minTickGap={36}
                interval="preserveStartEnd" height={32}
                tickFormatter={(date) => formatDate(String(date), spansYears)} />
              <YAxis tickFormatter={value => compact.format(value)} axisLine={false} tickLine={false}
                tickCount={highlightGains ? Math.min(5, Math.max(2, maxGain + 1)) : 5}
                allowDecimals={false} width={44} tickMargin={8} tick={{ fill: "var(--quiet)", fontSize: 12 }} />
              <Tooltip labelFormatter={date => formatDate(String(date))}
                contentStyle={{ background: "var(--card)", border: "1px solid var(--line)", borderRadius: 12, fontSize: 13 }} />
              {series.map(({ key, label }, i) => (
                <Area key={key} dataKey={key} name={label} type="monotone"
                  stroke={colors[i]} strokeWidth={2.3} fill={`url(#${id + key})`}
                  fillOpacity={1} isAnimationActive={false}
                  dot={showGains ? ({ cx, cy, index, payload }) => (
                    <circle key={index} cx={cx} cy={cy}
                      r={Number(payload[key]) > 0 || data.length === 1 ? 4 : 0}
                      fill={colors[i]} stroke="#fff" strokeWidth={1.6} />
                  ) : data.length < 3 ? { r: 3, fill: colors[i] } : false} />
              ))}
            </ComposedChart>
          </ResponsiveContainer>
        ) : <small>No daily data reported for this period.</small>}
      </div>
    </article>
  );
}

const agePalette = ["#ff574c", "#ff8959", "#ffbb70", "#393940", "#71717d", "#a0a0ae", "#ceced6"];
const genderLabels: Record<string, string> = { U: "Unspecified", F: "Female", M: "Male" };
const genderColors: Record<string, string> = { Female: "#ff574c", Male: "#ffac68", Unspecified: "#393940" };
const percent = new Intl.NumberFormat("en-US", { style: "percent", maximumFractionDigits: 1 });

export function Distribution({ title, kind, rows }: {
  kind: "age" | "gender" | "cities";
  title: string;
  rows: { label: string; value: number }[];
}) {
  if (kind !== "cities") {
    const reported = rows.filter(row => Number.isFinite(row.value) && row.value >= 0);
    const total = reported.reduce((sum, row) => sum + row.value, 0);
    if (!total) return (
      <article className="panel">
        <h3>{title}</h3>
        <small>No breakdown reported for this audience.</small>
      </article>
    );
    const groups = reported.map((row, i) => {
      const label = kind === "gender" ? genderLabels[row.label] ?? row.label : row.label;
      const color = kind === "age" ? agePalette[i % agePalette.length] : genderColors[label] ?? "#878791";
      const share = row.value / total;
      const offset = reported.slice(0, i).reduce((sum, item) => sum + item.value, 0) / total;
      return { ...row, label, color, share, offset };
    });
    const legend = groups.map(({ label, color, share, value }) => (
      <div key={label}>
        <span className="series"><i style={{ background: color }} />{label}</span>
        <strong>{share > 0 && share < 0.001 ? "<0.1%" : percent.format(share)}</strong>
        <small>{value.toLocaleString()}</small>
      </div>
    ));
    return (
      <article className="panel">
        <h3>{title}</h3>
        {kind === "age" ? (
          <div className="age-profile">
            <div className="age-ring">
              <svg width="220" height="220" viewBox="0 0 220 220" aria-hidden="true">
                {groups.map(({ label, share, color, offset }) => (
                  <circle key={label} cx="110" cy="110" r="92" fill="none" stroke={color}
                    strokeWidth="32" transform="rotate(-90 110 110)"
                    strokeDasharray={`${share * 2 * Math.PI * 92} ${2 * Math.PI * 92}`}
                    strokeDashoffset={-offset * 2 * Math.PI * 92} />
                ))}
              </svg>
              <strong>{total.toLocaleString()}</strong>
              <small>Reported total</small>
            </div>
            <div className="age-key">{legend}</div>
          </div>
        ) : (
          <>
            <div className="gender-strip" aria-hidden="true">
              {groups.map(({ label, color, share }) => (
                <div key={label} style={{ width: `${share * 100}%`, background: color }} />
              ))}
            </div>
            <div className="gender-key">{legend}</div>
          </>
        )}
      </article>
    );
  }
  const max = Math.max(1, ...rows.map(row => row.value));
  return (
    <article className="panel">
      <h3>{title}</h3>
      {!rows.length && <small>No breakdown reported for this audience.</small>}
      {rows.map(({ label, value }, index) => (
        <div className="rank" key={index}>
          <span>{label}</span>
          <div className="track"><div style={{width: `${value / max * 100}%`}} /></div>
          <strong>{value.toLocaleString()}</strong>
        </div>
      ))}
    </article>
  );
}
