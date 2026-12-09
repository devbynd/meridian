"use client";

import { CalendarDays } from "lucide-react";
import type { ReactNode } from "react";

export function StudioAdsDateRange({
  label,
  rangeDescription,
  start,
  end,
  onStartChange,
  onEndChange,
  constrainDates = false,
  children,
}: {
  label: string;
  rangeDescription: string;
  start: string;
  end: string;
  onStartChange: (date: string) => void;
  onEndChange: (date: string) => void;
  constrainDates?: boolean;
  children: ReactNode;
}) {
  return (
    <details className="studio-range-control studio-analytics-range">
      <summary
        className="studio-secondary"
        aria-label={`Date range, ${rangeDescription}`}
      >
        <CalendarDays size={16} />
        {label}
      </summary>
      <div className="studio-tile studio-range-panel">
        <p className="text-sm font-semibold">Date range</p>
        <div className="grid min-w-0 grid-cols-2 gap-2">
          <label className="grid min-w-0 gap-1 text-xs text-muted">
            Start
            <input
              type="date"
              value={start}
              max={constrainDates ? end : undefined}
              onChange={(event) => onStartChange(event.target.value)}
              className="studio-field min-h-9 border-edge px-2 text-xs"
            />
          </label>
          <label className="grid min-w-0 gap-1 text-xs text-muted">
            End
            <input
              type="date"
              value={end}
              min={constrainDates ? start : undefined}
              onChange={(event) => onEndChange(event.target.value)}
              className="studio-field min-h-9 border-edge px-2 text-xs"
            />
          </label>
        </div>
        <div className="studio-analytics-presets flex flex-wrap gap-1.5">
          {children}
        </div>
      </div>
    </details>
  );
}
