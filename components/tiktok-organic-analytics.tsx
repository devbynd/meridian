"use client";

import { useEffect, useState } from "react";
import { StudioDailyChart } from "@/components/studio-daily-chart";

type Connection = { configured: boolean; connected: boolean; reconnect: boolean };
type DailyMetric = {
  date: string;
  views: number | null;
  profileViews: number | null;
  likes: number | null;
  comments: number | null;
  shares: number | null;
  newFollowers: number | null;
};
type Post = { id: string; caption: string; views: number | null; likes: number | null; comments: number | null; shares: number | null };
type Analytics = {
  start: string;
  end: string;
  daily: DailyMetric[];
  followers: number | null;
  breakdowns: { title: string; values: { label: string; percentage: number }[] }[];
  postsUnavailable: boolean;
  posts: Post[];
};

export function useTikTokConnection(clientId: string | null) {
  const [result, setResult] = useState<{ clientId: string; connection?: Connection }>();
  useEffect(() => {
    if (!clientId) return;
    const controller = new AbortController();
    fetch(`/api/tiktok/account?${new URLSearchParams({ clientId })}`, { signal: controller.signal })
      .then(async (response) => {
        const connection = response.ok ? await response.json() as Connection : undefined;
        if (!controller.signal.aborted) setResult({ clientId, connection });
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult({ clientId });
      });
    return () => controller.abort();
  }, [clientId]);
  return result?.clientId === clientId ? result : undefined;
}

function display(value: number | null) {
  return value === null ? "—" : value.toLocaleString();
}

function total(rows: DailyMetric[], metric: Exclude<keyof DailyMetric, "date">) {
  const values = rows.flatMap((row) => row[metric] === null ? [] : [row[metric]]);
  return values.length ? values.reduce((sum, value) => sum + value, 0) : null;
}

function Metric({ title, value }: { title: string; value: number | null }) {
  return (
    <section className="studio-tile studio-overview-metric">
      <h2>{title}</h2>
      <strong>{display(value)}</strong>
    </section>
  );
}

function Trend({ daily, metric, title }: {
  daily: DailyMetric[];
  metric: "views" | "profileViews" | "newFollowers";
  title: string;
}) {
  return (
    <section className="studio-tile studio-performance-trend">
      <h2 className="mb-3 text-sm font-semibold">{title}</h2>
      {daily.some((row) => row[metric] !== null) ? (
        <StudioDailyChart
          className="studio-performance-chart"
          data={daily}
          dataKey={metric}
          label={title}
          formatTick={(date) => date.slice(5)}
          formatDate={(date) => date}
        />
      ) : <p className="text-sm text-muted">TikTok returned no daily data for this metric.</p>}
    </section>
  );
}

export default function TikTokOrganicAnalytics({ clientId, view, start, end }: {
  clientId: string;
  view: "performance" | "audience";
  start?: string;
  end?: string;
}) {
  const params = new URLSearchParams({ clientId, view });
  if (start && end) {
    params.set("start", start);
    params.set("end", end);
  }
  const query = params.toString();
  const [result, setResult] = useState<{ query: string; data?: Analytics; error?: string }>();
  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/tiktok/analytics?${query}`, { signal: controller.signal })
      .then(async (response) => {
        const payload = await response.json();
        if (!controller.signal.aborted) {
          setResult(response.ok ? { query, data: payload } : { query, error: payload.error });
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult({ query, error: "TikTok analytics could not be loaded." });
      });
    return () => controller.abort();
  }, [query]);

  if (result?.query !== query) return <p className="studio-tile p-5 text-sm text-muted" role="status">Loading TikTok analytics…</p>;
  const data = result.data;
  if (!data) {
    return (
      <div className="studio-tile p-5">
        <p role="alert" className="text-sm text-muted">{result.error || "TikTok analytics could not be loaded."}</p>
        <a className="studio-secondary mt-3" href={`/dashboard/connections?${new URLSearchParams({ clientId })}`}>Open Connections</a>
      </div>
    );
  }
  const audience = view === "audience";
  return (
    <div className="grid gap-4">
      <p className="text-sm text-muted">
        TikTok daily insights · {data.start} to {data.end} (UTC). Totals use days reported by TikTok.
      </p>
      {audience ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <Metric title="Current followers" value={data.followers} />
            <Metric title="New followers in range" value={total(data.daily, "newFollowers")} />
          </div>
          <Trend daily={data.daily} metric="newFollowers" title="Daily new followers" />
          <h2 className="text-sm font-semibold">Current follower demographics</h2>
          {data.breakdowns.some(({ values }) => values.length) ? (
            <div className="grid gap-4 md:grid-cols-2">
              {data.breakdowns.filter(({ values }) => values.length).map(({ title, values }) => (
                <section className="studio-tile p-5" key={title}>
                  <h3 className="text-sm font-semibold">{title}</h3>
                  <dl className="mt-3 divide-y divide-edge">
                    {values.map(({ label, percentage }) => (
                      <div key={label} className="flex justify-between gap-4 py-2 text-sm">
                        <dt>{label}</dt>
                        <dd>{(percentage * 100).toLocaleString(undefined, { maximumFractionDigits: 1 })}%</dd>
                      </div>
                    ))}
                  </dl>
                </section>
              ))}
            </div>
          ) : <p className="studio-tile p-5 text-sm text-muted">TikTok returned no follower demographics for this account.</p>}
        </>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <Metric title="Post views" value={total(data.daily, "views")} />
            <Metric title="Profile views" value={total(data.daily, "profileViews")} />
            <Metric title="Likes" value={total(data.daily, "likes")} />
            <Metric title="Comments" value={total(data.daily, "comments")} />
            <Metric title="Shares" value={total(data.daily, "shares")} />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Trend daily={data.daily} metric="views" title="Daily post views" />
            <Trend daily={data.daily} metric="profileViews" title="Daily profile views" />
          </div>
          <section className="studio-tile p-5">
            <h2 className="text-sm font-semibold">Recent posts</h2>
            <p className="mt-1 text-xs text-muted">Lifetime figures for the latest posts returned by TikTok.</p>
            {data.posts.length ? (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-left text-muted">
                    <tr>{["Post", "Views", "Likes", "Comments", "Shares"].map((heading) => <th key={heading} scope="col" className="px-2 py-2">{heading}</th>)}</tr>
                  </thead>
                  <tbody className="divide-y divide-edge">
                    {data.posts.map((post) => (
                      <tr key={post.id}>
                        <th scope="row" className="max-w-md px-2 py-3 text-left font-medium">{post.caption || `Post ${post.id}`}</th>
                        {[post.views, post.likes, post.comments, post.shares].map((value, index) => (
                          <td className="px-2 py-3 tabular-nums" key={index}>{display(value)}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="mt-3 text-sm text-muted">{data.postsUnavailable ? "TikTok could not load recent posts." : "TikTok returned no recent posts."}</p>
            )}
          </section>
        </>
      )}
    </div>
  );
}
