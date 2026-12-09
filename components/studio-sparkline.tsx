"use client";

import { useId } from "react";
import { Area, AreaChart, ResponsiveContainer } from "recharts";

export function StudioSparkline({
  values,
  color = "var(--studio-accent)",
}: {
  values: (number | null)[];
  color?: string;
}) {
  const fill = useId().replaceAll(":", "");
  if (values.filter((value) => value !== null).length < 2) return null;

  return (
    <div className="studio-sparkline" aria-hidden="true">
      <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 240, height: 54 }}>
        <AreaChart
          data={values.map((value) => ({ value }))}
          margin={{ top: 4, right: 1, left: 1, bottom: 3 }}
          accessibilityLayer={false}
        >
          <defs>
            <linearGradient id={fill} x1="0" y1="0" x2="0" y2="1">
              <stop stopColor={color} stopOpacity={0.22} />
              <stop offset="1" stopColor={color} stopOpacity={0.015} />
            </linearGradient>
          </defs>
          <Area
            type="monotone"
            dataKey="value"
            stroke={color}
            strokeWidth={1.7}
            fill={`url(#${fill})`}
            dot={false}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
