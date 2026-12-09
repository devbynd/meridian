"use client";

import { useId } from "react";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

type ChartAxis = {
  id: string;
  orientation: "left" | "right";
  width: number;
  tickFormatter?: (value: number) => string;
};

export function StudioComparisonChart<Metric extends string>({
  data,
  metrics,
  colors,
  labels,
  axes,
  axisForMetric,
  formatTick,
  formatDate,
  formatMetric,
  animateSeries = false,
}: {
  data: (Record<Metric, number> & { date: string })[];
  metrics: Metric[];
  colors: Record<Metric, string>;
  labels: Record<Metric, string>;
  axes: ChartAxis[];
  axisForMetric: (metric: Metric) => string;
  formatTick: (value: string) => string;
  formatDate: (value: string) => string;
  formatMetric: (metric: Metric, value: number) => string;
  animateSeries?: boolean;
}) {
  const fillId = useId();
  const singleMetric = metrics.length === 1 ? metrics[0] : null;
  // Keep animated curves mounted when switching between solo and comparison views.
  const useAreaSeries = singleMetric !== null || animateSeries;
  const animation = animateSeries && data.length > 1 ? ("auto" as const) : false;
  const usedAxes = new Set(metrics.map(axisForMetric));
  const gridAxis = axes.find(({ id }) => usedAxes.has(id)) ?? axes[0];

  return (
    <div className="studio-analytics-chart">
      <ResponsiveContainer
        width="100%"
        height="100%"
        initialDimension={{ width: 620, height: 242 }}
      >
        <ComposedChart
          data={data}
          margin={{ top: 7, right: 17, left: 3, bottom: 3 }}
        >
          {singleMetric && (
            <defs>
              <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
                <stop stopColor={colors[singleMetric]} stopOpacity={0.27} />
                <stop
                  offset="1"
                  stopColor={colors[singleMetric]}
                  stopOpacity={0.025}
                />
              </linearGradient>
            </defs>
          )}
          <CartesianGrid vertical={false} yAxisId={gridAxis?.id} />
          <XAxis
            dataKey="date"
            tickFormatter={formatTick}
            interval="preserveStartEnd"
            tick={{ fontSize: 11 }}
            tickMargin={9}
            minTickGap={24}
            tickLine={false}
            axisLine={false}
          />
          {axes.map(({ id, orientation, width, tickFormatter }) => (
            <YAxis
              key={id}
              yAxisId={id}
              orientation={orientation}
              hide={!usedAxes.has(id)}
              tickFormatter={tickFormatter}
              tick={{ fontSize: 11 }}
              width={width}
              tickLine={false}
              axisLine={false}
            />
          ))}
          <Tooltip
            labelFormatter={(label) => formatDate(String(label))}
            formatter={(value, name) => {
              const metric = name as Metric;
              return [
                formatMetric(metric, Number(value)),
                labels[metric] || name,
              ];
            }}
          />
          {metrics.map((metric) => {
            const series = {
              dataKey: metric,
              yAxisId: axisForMetric(metric),
              type: "monotone" as const,
              stroke: colors[metric],
              strokeWidth: 2.5,
              dot: data.length === 1,
              connectNulls: false,
              isAnimationActive: animation,
              animationDuration: 550,
              animationEasing: "ease-out" as const,
            };
            return useAreaSeries ? (
              <Area
                key={metric}
                {...series}
                fill={singleMetric ? `url(#${fillId})` : "none"}
              />
            ) : (
              <Line key={metric} {...series} />
            );
          })}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
