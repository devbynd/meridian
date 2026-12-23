"use client";

import { fetchAnalytics } from "@/lib/analytics-request-cache";

import { useEffect, useRef, useState } from "react";
import { Activity, BarChart3, CalendarDays, Eye, Globe, Heart, Layers, MapPin, Play, User, UserPlus, Users } from "lucide-react";
import FacebookPostCard from "@/components/FacebookPostCard";
import { PerformanceContentInsights, PerformanceMetric, PerformanceTrend } from "@/components/studio-performance";
import { PostStrip } from "@/components/studio-top-content";
import { StudioDailyChart } from "@/components/studio-daily-chart";

type Connection = { configured: boolean; connected: boolean; reconnect: boolean; account?: { id: string; createdAt: string; updatedAt: string } | null };
type DailyMetric = {
  date: string;
  views: number | null;
  profileViews: number | null;
  likes: number | null;
  comments: number | null;
  shares: number | null;
  newFollowers: number | null;
};
type Post = { id: string; caption: string; createdAt: number | null; thumbnail?: string; views: number | null; likes: number | null; comments: number | null; shares: number | null };
type Breakdown = { title: string; values: { label: string; percentage: number }[] };
type Analytics = {
  start: string;
  end: string;
  daily: DailyMetric[];
  followers: number | null;
  warning?: string;
  breakdowns: Breakdown[];
  postsUnavailable: boolean;
  posts: Post[];
};

export function useTikTokConnection(clientId: string | null, version = 0) {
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
  }, [clientId, version]);
  return result?.clientId === clientId ? result : undefined;
}

function display(value: number | null) {
  return value === null ? "—" : value.toLocaleString();
}

function total(rows: DailyMetric[], metric: Exclude<keyof DailyMetric, "date">) {
  const values = rows.flatMap((row) => row[metric] === null ? [] : [row[metric]]);
  return values.length ? values.reduce((sum, value) => sum + value, 0) : null;
}

const demographicIcons = { Age: BarChart3, Gender: Users, Countries: Globe, Cities: MapPin };
const genderColors = ["var(--studio-accent)", "var(--studio-accent-end)", "var(--studio-muted)"];
const followerShare = new Intl.NumberFormat(undefined, { style: "percent", maximumFractionDigits: 1 });
const ageStart = (label: string) => Number.parseInt(label, 10) || Number.MAX_SAFE_INTEGER;

function TikTokFollowerDemographics({ title, values }: Breakdown) {
  const Icon = demographicIcons[title as keyof typeof demographicIcons] ?? Users;
  const rows = title === "Age"
    ? [...values].sort((a, b) => ageStart(a.label) - ageStart(b.label))
    : values;
  const scrollable = rows.length > 5;

  return (
    <section className="studio-tile studio-audience-breakdown">
      <h3><Icon size={16} aria-hidden="true" />{title}</h3>
      {title === "Gender" ? (
        <div className="mt-4 grid gap-3">
          <div className="studio-audience-split-track" aria-hidden="true">
            {rows.map(({ label, percentage }, index) => (
              <span key={label} style={{
                width: `${Math.max(0, percentage) * 100}%`,
                flexBasis: "auto",
                backgroundColor: genderColors[index % genderColors.length],
              }} />
            ))}
          </div>
          <dl className="grid gap-2 text-sm">
            {rows.map(({ label, percentage }, index) => (
              <div className="flex items-baseline justify-between gap-2" key={label}>
                <dt className="flex min-w-0 items-center gap-2 break-words">
                  <span aria-hidden="true" className="size-2 shrink-0 rounded-xs" style={{ backgroundColor: genderColors[index % genderColors.length] }} />
                  {label}
                </dt>
                <dd className="shrink-0 font-semibold tabular-nums">{followerShare.format(percentage)}</dd>
              </div>
            ))}
          </dl>
        </div>
      ) : (
        <div
          className="studio-tiktok-demographic-scroll mt-3"
          tabIndex={scrollable ? 0 : undefined}
          role={scrollable ? "region" : undefined}
          aria-label={scrollable ? `${title} breakdown` : undefined}
        >
          <ul className="grid gap-2" role="list">
            {rows.map(({ label, percentage }) => (
              <li className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-2 gap-y-1 text-xs leading-4" key={label}>
                <span className="wrap-anywhere">{label}</span>
                <strong className="font-semibold tabular-nums">
                  {followerShare.format(percentage)}
                </strong>
                <span className="col-span-2 h-1 overflow-hidden rounded-full bg-sunken" aria-hidden="true">
                  <span className="block h-full rounded-full bg-coral" style={{ width: `${Math.max(0, Math.min(1, percentage)) * 100}%` }} />
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

export default function TikTokOrganicAnalytics({ clientId, userId, accountVersion, view, start, end }: {
  userId?: string;
  accountVersion: string | null | undefined;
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
  const requestKey = JSON.stringify([query, userId, accountVersion]);
  const [result, setResult] = useState<{ query: string; data?: Analytics; error?: string }>();
  useEffect(() => {
    const controller = new AbortController();
    if (accountVersion === undefined) return;
    fetchAnalytics(accountVersion ? userId : undefined, `/api/tiktok/analytics?${query}`, accountVersion ?? undefined)
      .then(async (response) => {
        const payload = await response.json();
        if (!controller.signal.aborted) {
          setResult(response.ok ? { query: requestKey, data: payload } : { query: requestKey, error: payload.error });
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult({ query: requestKey, error: "TikTok analytics could not be loaded." });
      });
    return () => controller.abort();
  }, [query, requestKey, userId, accountVersion]);

  if (result?.query !== requestKey) return <p className="studio-tile p-5 text-sm text-muted" role="status">Loading TikTok analytics…</p>;
  const data = result.data;
  if (!data) {
    return (
      <div className="studio-tile p-5">
        <p role="alert" className="text-sm text-muted">{result.error || "TikTok analytics could not be loaded."}</p>
        <a className="studio-secondary mt-3" href={`/dashboard/connections?${new URLSearchParams({ clientId })}`}>Open Connections</a>
      </div>
    );
  }
  if (view === "performance") return <TikTokPerformance key={requestKey} data={data} />;
  const breakdowns = data.breakdowns.filter(({ values }) => values.length > 0);
  return (
    <div className="studio-tiktok-audience grid min-w-0 gap-4">
      <p className="text-sm text-muted">
        TikTok daily insights · {data.start} to {data.end} (UTC). Totals use days reported by TikTok.
      </p>
      {data.warning && (
        <p role="status" className="rounded-lg bg-warning-wash p-3 text-sm text-warning">{data.warning}</p>
      )}
      <div className="studio-tiktok-growth-grid grid gap-4">
        <section className="studio-tile studio-performance-trend">
          <header className="studio-overview-card-header">
            <h2><Activity size={16} aria-hidden="true" />Daily new followers</h2>
          </header>
          {data.daily.some(({ newFollowers }) => newFollowers !== null) ? (
            <StudioDailyChart
              className="studio-performance-chart studio-tiktok-growth-chart"
              data={data.daily}
              dataKey="newFollowers"
              label="Daily new followers"
              formatTick={formatTick}
              formatDate={formatDate}
            />
          ) : (
            <p className="studio-performance-chart-empty studio-tiktok-growth-chart">
              TikTok returned no daily follower data.
            </p>
          )}
        </section>
        <div className="studio-tiktok-follower-kpis grid grid-cols-2 gap-3" aria-label="Follower metrics">
          <PerformanceMetric icon={Users} label="Current followers" value={display(data.followers)} />
          <PerformanceMetric icon={UserPlus} label="New followers in range" value={display(total(data.daily, "newFollowers"))} />
        </div>
      </div>
      <h2 className="text-sm font-semibold">Current follower demographics</h2>
      {breakdowns.length ? (
        <div className="studio-tiktok-demographics-grid grid gap-3">
          {breakdowns.map((breakdown) => (
            <TikTokFollowerDemographics key={breakdown.title} {...breakdown} />
          ))}
        </div>
      ) : <p className="studio-tile p-5 text-sm text-muted">TikTok returned no follower demographics for this account.</p>}
    </div>
  );
}

const formatTick = (value: string) =>
  new Date(value + "T00:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const formatDate = (value: string) =>
  new Date(value + "T00:00:00Z").toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });

const postMetrics = ["views", "likes", "comments", "shares"] as const;
const postMetricLabels = { views: "Views", likes: "Likes", comments: "Comments", shares: "Shares" };
const interactionCount = ({ likes, comments, shares }: Post) =>
  likes === null || comments === null || shares === null ? null : likes + comments + shares;
const isTikTokPostId = (id: string) => /^\d+$/.test(id);

function TikTokPerformance({ data }: { data: Analytics }) {
  const [sort, setSort] = useState<"engagement" | "recent">("engagement");
  const [selectedPost, setSelectedPost] = useState<Post | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const likes = total(data.daily, "likes");
  const comments = total(data.daily, "comments");
  const shares = total(data.daily, "shares");
  const interactions = [likes, comments, shares].every(value => value !== null)
    ? (likes ?? 0) + (comments ?? 0) + (shares ?? 0)
    : null;

  const posts = [...data.posts].sort((a, b) => {
    const recent = (b.createdAt ?? 0) - (a.createdAt ?? 0);
    return sort === "recent" ? recent : (interactionCount(b) ?? -1) - (interactionCount(a) ?? -1) || recent;
  });
  const postInteractions = posts.flatMap(post => interactionCount(post) ?? []);
  const average = postInteractions.length
    ? postInteractions.reduce((sum, count) => sum + count, 0) / postInteractions.length
    : null;
  const peak = data.daily.reduce<DailyMetric | undefined>((best, row) =>
    row.views !== null && row.views > (best?.views ?? 0) ? row : best, undefined);
  const rows = [
    { icon: Layers, name: "Posts loaded", value: data.postsUnavailable ? display(null) : display(posts.length) },
    { icon: Heart, name: "Avg. lifetime interactions per post", value: average?.toLocaleString(undefined, { maximumFractionDigits: 1 }) ?? display(null) },
    { icon: CalendarDays, name: "Peak post views day", value: peak ? `${formatTick(peak.date)} · ${display(peak.views)}` : display(null) },
  ];

  return (
    <>
      <div className="studio-performance-notice bg-warning-wash text-warning">
        TikTok reported daily insights from {formatDate(data.start)} to {formatDate(data.end)} (UTC).
      </div>
      <div className="studio-performance-kpis" aria-label="Performance metrics">
        <PerformanceMetric icon={Heart} label="Total interactions" value={display(interactions)} />
        <PerformanceMetric icon={Eye} label="Total post views" value={display(total(data.daily, "views"))} />
        <PerformanceMetric icon={User} label="Total profile views" value={display(total(data.daily, "profileViews"))} />
        <PerformanceMetric icon={Activity} label="Likes" value={display(likes)}
          hint={`${display(comments)} comments · ${display(shares)} shares`} />
      </div>
      <div className="studio-performance-trends">
        <PerformanceTrend data={data.daily} dataKey="views" label="Post views" formatTick={formatTick} formatDate={formatDate} />
        <PerformanceTrend data={data.daily} dataKey="profileViews" label="Profile views" icon={User} formatTick={formatTick} formatDate={formatDate} />
      </div>
      <div className="studio-performance-content">
        <section className="studio-tile studio-overview-content" aria-labelledby="tiktok-top-content">
          <header className="studio-overview-card-header">
            <h2 id="tiktok-top-content"><Play size={16} /> TikTok {"·"} Top content</h2>
            <div className="studio-segments" aria-label="Sort posts">
              <button type="button" aria-pressed={sort === "engagement"} onClick={() => setSort("engagement")}>Engagement</button>
              <button type="button" aria-pressed={sort === "recent"} onClick={() => setSort("recent")}>Recent</button>
            </div>
          </header>
          {posts.length > 0 ? (
            <>
              <PostStrip key={sort} posts={posts} hasMore={false} loading={false} loadMore={async () => false}
                renderPost={(post, index) => (
                  <FacebookPostCard key={post.id} index={index}
                    post={{ id: post.id, message: post.caption, picture: post.thumbnail }}
                    engagement={interactionCount(post)}
                    showPlay={isTikTokPostId(post.id)}
                    onOpen={() => {
                      setSelectedPost(post);
                      dialog.current?.showModal();
                    }}
                  />
                )}
              />
              <p className="mt-3 text-xs text-muted">Lifetime figures for the latest posts returned by TikTok.</p>
            </>
          ) : (
            <p className="studio-overview-empty">{data.postsUnavailable ? "TikTok could not load recent posts." : "TikTok returned no recent posts."}</p>
          )}
        </section>
        <PerformanceContentInsights rows={rows} />
      </div>
      <dialog ref={dialog} aria-labelledby="tiktok-post-title" onClose={() => setSelectedPost(null)}
        className="studio-edit-dialog">
        <header className="studio-overview-card-header">
          <h2 id="tiktok-post-title">TikTok post</h2>
          <form method="dialog"><button className="studio-secondary" autoFocus>Close</button></form>
        </header>
        {selectedPost && (
          <>
            {isTikTokPostId(selectedPost.id) ? (
              <iframe
                src={`https://www.tiktok.com/player/v1/${selectedPost.id}`}
                title="TikTok post player"
                allow="fullscreen"
                className="mx-auto mt-3 block h-[min(55dvh,32rem)] w-full max-w-xs rounded-xl bg-black"
              />
            ) : (
              <p className="mt-3 text-sm text-muted">Playback is unavailable for this post.</p>
            )}
            <p className="mt-3 whitespace-pre-wrap break-words text-sm">{selectedPost.caption || "Untitled post"}</p>
            <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
              {postMetrics.map(metric => (
                <div key={metric}>
                  <dt className="text-muted">{postMetricLabels[metric]}</dt>
                  <dd className="font-semibold">{display(selectedPost[metric])}</dd>
                </div>
              ))}
            </dl>
          </>
        )}
      </dialog>
    </>
  );
}
