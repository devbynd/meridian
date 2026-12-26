"use client";

import { useId } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { studioCompact } from "@/components/studio-readouts";

export function StudioDailyChart({
  data,
  dataKey,
  label,
  formatTick,
  formatDate,
  className = "studio-analytics-chart",
  variant = "area",
}: {
  data: Record<string, unknown>[];
  dataKey: string;
  label: string;
  formatTick: (date: string) => string;
  formatDate: (date: string) => string;
  className?: string;
  variant?: "area" | "bar";
}) {
  const fillId = useId();
  const Chart = variant === "bar" ? BarChart : AreaChart;

  return (
    <div className={className}>
      <ResponsiveContainer
        width="100%"
        height="100%"
        initialDimension={{ width: 620, height: 242 }}
      >
        <Chart
          data={data}
          margin={{ top: 7, right: 17, left: 3, bottom: 3 }}
        >
          {variant === "area" && <defs>
            <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
              <stop stopColor="var(--studio-accent)" stopOpacity={0.31} />
              <stop
                offset="1"
                stopColor="var(--studio-accent-end)"
                stopOpacity={0.025}
              />
            </linearGradient>
          </defs>}
          <CartesianGrid vertical={false} />
          <XAxis
            dataKey="date"
            tick={{ fontSize: 11 }}
            tickFormatter={formatTick}
            tickMargin={9}
            minTickGap={24}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            tick={{ fontSize: 11 }}
            tickFormatter={(value: number) => studioCompact.format(value)}
            width={43}
            tickLine={false}
            axisLine={false}
            allowDecimals={variant !== "bar"}
          />
          <Tooltip labelFormatter={(value) => formatDate(String(value))} />
          {variant === "bar" ? (
            <Bar
              dataKey={dataKey}
              name={label}
              fill="var(--studio-accent)"
              radius={[4, 4, 0, 0]}
              maxBarSize={28}
              isAnimationActive={false}
            />
          ) : (
            <Area
              type="monotone"
              dataKey={dataKey}
              name={label}
              stroke="var(--studio-accent)"
              fill={`url(#${fillId})`}
              strokeWidth={2.5}
              dot={({ cx, cy, index }) => {
                if (cx == null || cy == null || data[index]?.[dataKey] == null)
                  return null;
                if (
                  data[index - 1]?.[dataKey] != null ||
                  data[index + 1]?.[dataKey] != null
                )
                  return null;
                return (
                  <circle
                    key={index}
                    cx={cx}
                    cy={cy}
                    r={2.5}
                    fill="var(--studio-accent)"
                  />
                );
              }}
              connectNulls={false}
              isAnimationActive={false}
            />
          )}
        </Chart>
      </ResponsiveContainer>
    </div>
  );
}
