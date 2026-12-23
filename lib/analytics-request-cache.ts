"use client";

const freshnessMs = 30_000;
const reportRetentionMs = 5 * 60_000;
const maxEntries = 60;
const reportPath = /^\/api\/(?:meta\/(?:page|metrics|instagram-period-totals|ads-breakdown)$|audience-breakdowns$|ga4\/traffic-acquisition$|(?:google|tiktok)-ads\/campaigns(?:\/|$)|tiktok\/analytics$)/;

type CachedResponse = { body: string; status: number };

type Entry = {
  clientId: string | null;
  expiresAt: number;
  staleAt: number;
  snapshot?: CachedResponse;
  pending?: Promise<CachedResponse>;
};

const entries = new Map<string, Entry>();

function canReuse(response: Response, body: string) {
  if (!response.ok || !response.headers.get("content-type")?.includes("application/json")) return false;
  try {
    return !JSON.parse(body)?.error;
  } catch {
    return false;
  }
}

export async function fetchAnalytics(userId: string | undefined, path: string, accountVersion?: string) {
  if (!userId) return fetch(path, { cache: "no-store" });

  const url = new URL(path, window.location.origin);
  if (url.pathname === "/api/ga4/traffic-acquisition") {
    for (const filter of ["trafficType", "source", "medium"]) {
      if (url.searchParams.get(filter) === "all") url.searchParams.delete(filter);
    }
  }
  url.searchParams.sort();
  const key = JSON.stringify([userId, accountVersion, url.pathname, url.search]);
  const now = Date.now();
  const existing = entries.get(key);
  const snapshot = existing?.snapshot;
  if (snapshot && existing.expiresAt > now) {
    return new Response(snapshot.body || null, { status: snapshot.status });
  }

  const entry: Entry = existing ?? {
    clientId: url.searchParams.get("clientId"),
    expiresAt: 0,
    staleAt: 0,
  };
  if (!entry.pending) {
    entry.pending = fetch(path, { cache: "no-store" }).then(async (response) => {
      const body = await response.text();
      const result = { body, status: response.status };
      if (entries.get(key) === entry) {
        if (canReuse(response, body)) {
          entry.snapshot = result;
          entry.expiresAt = Date.now() + freshnessMs;
          const isReport = entry.clientId && reportPath.test(url.pathname);
          entry.staleAt = isReport ? Date.now() + reportRetentionMs : entry.expiresAt;
        } else {
          entries.delete(key);
        }
      }
      return result;
    }).catch((error) => {
      if (entries.get(key) === entry) entries.delete(key);
      throw error;
    }).finally(() => {
      entry.pending = undefined;
    });
    entries.delete(key);
    entries.set(key, entry);
    const oldest = entries.keys().next().value;
    if (entries.size > maxEntries && oldest !== undefined) entries.delete(oldest);
  }

  if (snapshot && entry.staleAt > now) {
    void entry.pending.catch(() => {});
    return new Response(snapshot.body || null, { status: snapshot.status });
  }
  const { body, status } = await entry.pending;
  return new Response(body || null, { status });
}

export function invalidateAnalytics(clientId: string | null) {
  if (!clientId) return;
  for (const [key, entry] of entries) {
    if (entry.clientId === clientId) entries.delete(key);
  }
}

export function clearDashboardCache() {
  entries.clear();
}
