"use client";

import Link from "next/link";
import { ArrowUpRight, Target, Users, Wallet } from "lucide-react";
import { Cell, Pie, PieChart, ResponsiveContainer } from "recharts";
import {
  studioCompact,
  studioNumber,
  studioParams,
  useStudioResource,
  type StudioTraffic,
} from "@/components/studio-readouts";

type AdsResult = {
  currency?: string | null;
  availableStart?: string | null;
  availableEnd?: string | null;
  summary?: {
    spend: number;
    clicks: number;
    impressions: number;
    conversionValue?: number;
    conversions?: number;
  };
};

type AgeRow = { ageGroup: string; gender: string; value: number };
export const ageColors = ["#ff5a4e", "#ff8a5c", "#ffb66c", "#868690", "#a7a7b0", "#666672", "#c2c2cb"];

function money(value: number, currency: string) {
  return /^[A-Z]{3}$/.test(currency)
    ? new Intl.NumberFormat("en-US", {
        style: "currency",
        currency,
        maximumFractionDigits: 2,
      }).format(value)
    : `${studioNumber.format(value)} ${currency}`;
}

function inRange(result: AdsResult | null, start: string, end: string) {
  return result?.summary &&
    result.currency &&
    result.availableStart &&
    result.availableEnd &&
    result.availableStart <= end &&
    result.availableEnd >= start
    ? { ...result.summary, currency: result.currency }
    : null;
}

export function OverviewAcquisition({
  clientId,
  start,
  end,
  reachLabel,
  reach,
  traffic,
}: {
  clientId: string;
  start: string;
  end: string;
  reachLabel: string;
  reach: number | null;
  traffic: StudioTraffic | null;
}) {
  const query = studioParams(clientId, start, end);
  const { value: metaResult } = useStudioResource<AdsResult>(`/api/meta/ads-breakdown?${query}`);
  const { value: googleResult } = useStudioResource<AdsResult>(
    `/api/google-ads/campaigns?${query}`,
  );
  const { value: tiktokAccount } = useStudioResource<{
    connected: boolean;
    account: { currencyCode?: string } | null;
  }>(`/api/tiktok-ads/account?${studioParams(clientId)}`);
  // The campaigns route resolves missing currencies on demand. The dashboard only reads existing reports.
  const { value: tiktokResult } = useStudioResource<AdsResult>(
    tiktokAccount?.connected && tiktokAccount.account?.currencyCode
      ? `/api/tiktok-ads/campaigns?${query}`
      : null,
  );
  const channels = [
    { label: "Meta Ads", tag: "M", key: "meta", result: inRange(metaResult, start, end) },
    { label: "Google Ads", tag: "G", key: "google", result: inRange(googleResult, start, end) },
    { label: "TikTok Ads", tag: "T", key: "tiktok", result: inRange(tiktokResult, start, end) },
  ];
  const reported = channels.flatMap(({ result }) => (result ? [result] : []));
  const currencies = [...new Set(reported.map((item) => item.currency))];
  const currency = currencies.length === 1 ? currencies[0] : null;
  const spend = reported.reduce((sum, item) => sum + item.spend, 0);
  const clicks = reported.reduce((sum, item) => sum + item.clicks, 0);
  const impressions = reported.reduce((sum, item) => sum + item.impressions, 0);
  const peakSpend = Math.max(1, ...reported.map((item) => item.spend));
  const sessions = traffic?.summary?.sessions ?? null;
  const conversions = traffic?.summary?.conversions ?? null;
  const stages = [
    { name: reachLabel, value: reach },
    { name: "Ad clicks - all ad sources", value: reported.length ? clicks : null },
    { name: "Site sessions - GA4", value: sessions },
    { name: "Conversions · GA4", value: conversions },
  ];

  return (
    <>
      <section className="studio-tile studio-overview-paid" aria-labelledby="overview-paid-title">
        <header className="studio-overview-card-header">
          <h2 id="overview-paid-title">
            <Wallet size={16} />
            Paid media
          </h2>
          <Link className="studio-tile-link" href={`/dashboard/ads?${studioParams(clientId)}`}>
            Reports
            <ArrowUpRight size={13} />
          </Link>
        </header>
        <div className="studio-paid-headline">
          <strong>{currency ? money(spend, currency) : "—"}</strong>
          <span>{currencies.length > 1 ? "Multiple currencies" : "Reported spend"}</span>
        </div>
        <ul className="studio-paid-list">
          {channels.map(({ label, tag, key, result }) => (
            <li key={key}>
              <Link
                href={`/dashboard/ads/${key}?${studioParams(clientId)}`}
                aria-label={`View ${label} report`}
              >
                <span className={`studio-channel-badge studio-channel-${key}`}>{tag}</span>
                {label}
              </Link>
              <div className="studio-paid-track" aria-hidden="true">
                {currency && result && (
                  <span style={{ width: `${(result.spend / peakSpend) * 100}%` }} />
                )}
              </div>
              <span className="studio-paid-amount">
                {result ? money(result.spend, result.currency) : "—"}
              </span>
              {result && result.conversionValue !== undefined && result.spend > 0 ? (
                <span className="studio-paid-roas" title="Return on ad spend">
                  {(result.conversionValue / result.spend).toFixed(1)}×
                </span>
              ) : (
                <span className="studio-paid-roas text-muted">—</span>
              )}
            </li>
          ))}
        </ul>
        <dl className="studio-paid-summary">
          <div>
            <dt>Impressions</dt>
            <dd>{reported.length ? studioCompact.format(impressions) : "—"}</dd>
          </div>
          <div>
            <dt>CTR</dt>
            <dd>{impressions > 0 ? `${((clicks / impressions) * 100).toFixed(2)}%` : "—"}</dd>
          </div>
          <div>
            <dt>CPM</dt>
            <dd>
              {impressions > 0 && currency ? money((spend / impressions) * 1000, currency) : "—"}
            </dd>
          </div>
        </dl>
      </section>
      <section
        className="studio-tile studio-overview-funnel"
        aria-labelledby="overview-funnel-title"
      >
        <header className="studio-overview-card-header">
          <h2 id="overview-funnel-title">
            <Target size={16} />
            Funnel
          </h2>
        </header>
        <p className="mt-2 text-xs text-muted">Figures are reported by different sources and are not a tracked conversion path.</p>
        <ol className="studio-funnel-stages">
          {stages.map(({ name, value }) => (
            <li key={name}>
              <span>{name}</span>
              <strong>{value === null ? "—" : studioCompact.format(value)}</strong>
            </li>
          ))}
        </ol>
        <Link
          className="studio-tile-link mt-3"
          href={`/dashboard/traffic-acquisition?${studioParams(clientId)}`}
        >
          Traffic acquisition
          <ArrowUpRight size={13} />
        </Link>
      </section>
    </>
  );
}

function demographicTotals(
  rows: AgeRow[],
  by: "ageGroup" | "gender",
  other: "ageGroup" | "gender",
) {
  const totals = new Map<string, number>();
  const valid = rows.filter((row) => row[by] !== "ALL" && row.value > 0);
  const direct = valid.filter((row) => row[other] === "ALL");
  for (const row of direct.length ? direct : valid)
    totals.set(row[by], (totals.get(row[by]) ?? 0) + row.value);
  return [...totals].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
}

export function OverviewAudience({
  clientId,
  platform,
  followers,
  audienceHref,
}: {
  clientId: string;
  platform: string;
  followers: number | null;
  audienceHref: string;
}) {
  const query = new URLSearchParams({ clientId, platform });
  const { value } = useStudioResource<{ ageGenderBreakdown: AgeRow[] }>(
    `/api/audience-breakdowns?${query}`,
  );
  const rows = value?.ageGenderBreakdown ?? [];
  const ages = demographicTotals(rows, "ageGroup", "gender");
  const genders = demographicTotals(rows, "gender", "ageGroup");
  const ageTotal = ages.reduce((sum, age) => sum + age.value, 0);
  const genderTotal = genders.reduce((sum, gender) => sum + gender.value, 0);
  const genderLabel: Record<string, string> = { F: "Women", M: "Men", U: "Unspecified" };

  return (
    <section
      className="studio-tile studio-overview-audience"
      aria-labelledby="overview-audience-title"
    >
      <header className="studio-overview-card-header">
        <h2 id="overview-audience-title">
          <Users size={16} />
          {platform === "instagram" ? "Instagram" : "Facebook"} {"\u00b7"} Audience{followers !== null && ` · ${studioNumber.format(followers)}`}
        </h2>
        <Link className="studio-tile-link" href={audienceHref}>
          Audience details
          <ArrowUpRight size={13} />
        </Link>
      </header>
      {ages.length > 0 ? (
        <div className="studio-demographics">
          <div className="studio-donut" aria-hidden="true">
            <ResponsiveContainer
              width="100%"
              height="100%"
              initialDimension={{ width: 140, height: 140 }}
            >
              <PieChart accessibilityLayer={false}>
                <Pie
                  data={ages}
                  dataKey="value"
                  innerRadius="68%"
                  outerRadius="99%"
                  stroke="var(--studio-tile)"
                  strokeWidth={2}
                  isAnimationActive={false}
                >
                  {ages.map((age, index) => (
                    <Cell key={age.name} fill={ageColors[index % ageColors.length]} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
          </div>
          <ul>
            {ages.map(({ name, value }, index) => (
              <li key={name}>
                <i style={{ background: ageColors[index % ageColors.length] }} />
                {name.replace("-", "–")} · {Math.round((value / ageTotal) * 100)}%
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="studio-overview-empty">
          Audience demographics haven’t been reported for this source.
        </p>
      )}
      {genders.length > 0 && (
        <ul className="studio-gender-split">
          {genders.map(({ name, value }) => (
            <li key={name}>
              {genderLabel[name.toUpperCase()] ?? name} {Math.round((value / genderTotal) * 100)}%
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
