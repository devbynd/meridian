export function rateByReach(interactions: unknown, reach: unknown): number | null {
  if (typeof interactions !== "number" || !Number.isFinite(interactions) || interactions < 0 ||
      typeof reach !== "number" || !Number.isFinite(reach) || reach <= 0) return null;
  return (interactions / reach) * 100;
}

export function dailyFacebookRate(row: Record<string, unknown>) {
  return rateByReach(row.page_post_engagements, row.page_total_media_view_unique ?? row.page_impressions_unique);
}

export function formatRate(rate: number | null) {
  return rate === null ? "—" : `${rate.toFixed(2)}%`;
}

export function ratePresentation(
  platform: string,
  rate: number | null,
  rows: Record<string, unknown>[],
) {
  const instagram = platform === "instagram";
  // Keep historical reach and current viewer counts out of the same trend.
  const legacyReach = !instagram && (rows.length === 1 || rate === null) &&
    !rows.some(row => rateByReach(row.page_post_engagements, row.page_total_media_view_unique) !== null) &&
    rows.some(row => row.page_total_media_view_unique == null && dailyFacebookRate(row) !== null);
  const daily = rows.map(row => {
    if (instagram) return rateByReach(row.total_interactions, row.reach);
    if (legacyReach) return row.page_total_media_view_unique == null ? dailyFacebookRate(row) : null;
    return rateByReach(row.page_post_engagements, row.page_total_media_view_unique);
  });
  const valid = daily.filter((value): value is number => value !== null);
  const first = daily.findIndex(value => value !== null);
  let last = daily.length - 1;
  while (last >= 0 && daily[last] === null) last--;
  const series = daily.slice(first, last + 1);
  const label = instagram || legacyReach ? "Engagement rate by reach" : "Engagement rate by unique viewers";
  let hint = "Post engagements divided by unique media viewers";
  if (instagram) hint = "Total interactions divided by accounts reached";
  if (legacyReach) hint = "Post engagements divided by people reached";
  if (rate !== null) return { label, hint, series, value: formatRate(rate) };
  if (!valid.length) {
    return { label, hint: "No matching engagement and audience data for these dates", series, value: "—" };
  }

  // Average individual daily percentages, never sum unique viewers across days.
  const average = valid.reduce((sum, value) => sum + value, 0) / valid.length;
  const basis = instagram || legacyReach ? "reach" : "unique viewers";
  const coverage = valid.length === 1
    ? String(rows[first].date)
    : `${valid.length} of ${rows.length} days`;
  return {
    label: valid.length === 1 ? "Daily engagement rate" : "Avg. daily engagement rate",
    hint: `By ${basis} · ${coverage}`,
    value: formatRate(average),
    series,
  };
}
