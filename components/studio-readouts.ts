"use client";

import { useEffect, useState } from "react";

export const studioCompact = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 2,
});
export const studioNumber = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

export function useStudioResource<T>(path: string | null, revision = 0) {
  const [result, setResult] = useState<{ request: string; value: T | null } | null>(null);
  const request = path ? `${path}:${revision}` : null;

  useEffect(() => {
    if (!path || !request) return;
    const controller = new AbortController();

    async function load() {
      try {
        const response = await fetch(path!, { signal: controller.signal, cache: "no-store" });
        const value = response.ok ? ((await response.json()) as T) : null;
        if (!controller.signal.aborted) setResult({ request: request!, value });
      } catch {
        if (!controller.signal.aborted) setResult({ request: request!, value: null });
      }
    }

    void load();
    return () => controller.abort();
  }, [path, request]);

  return {
    value: result?.request === request ? result.value : null,
    loading: Boolean(path && result?.request !== request),
  };
}

export type StudioTraffic = {
  summary: { sessions: number; engagedSessions: number; conversions: number };
  dailyTrend: { sessions: number }[];
};

export function studioParams(clientId: string, start?: string, end?: string) {
  const params = new URLSearchParams({ clientId });
  if (start && end) {
    params.set("start", start);
    params.set("end", end);
  }
  return params;
}

export function studioDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
