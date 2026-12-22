import { canAccessClient } from "@/lib/auth/permissions";
import { decryptTikTokToken } from "@/lib/tiktok-ads";
import { getOrganicCredentials, organicRequest, tiktokOrganicConfig } from "@/lib/tiktok-organic";

type Row = Record<string, unknown>;

const dateKey = (date: number) => new Date(date).toISOString().slice(0, 10);
const day = 86_400_000;
const number = (value: unknown) => {
  if (typeof value !== "number" && !(typeof value === "string" && value.trim())) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
};
const rows = (value: unknown): Row[] =>
  Array.isArray(value) ? value.filter((item) => item && typeof item === "object") : [];
const label = (value: unknown) => typeof value === "string" ? value : "";
function validDate(value: string) {
  const parsed = Date.parse(value);
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(parsed) && dateKey(parsed) === value;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const clientId = searchParams.get("clientId");
  const audience = searchParams.get("view") === "audience";
  if (!clientId || !(await canAccessClient(clientId))) {
    return Response.json({ error: "Access denied" }, { status: 403 });
  }
  if (!tiktokOrganicConfig()) return Response.json({ error: "TikTok is not configured on this deployment." }, { status: 503 });

  const first = dateKey(Date.now() - 60 * day);
  const last = dateKey(Date.now() - day);
  const requestedStart = searchParams.get("start") || first;
  const requestedEnd = searchParams.get("end") || last;
  if (!validDate(requestedStart) || !validDate(requestedEnd) || requestedStart > requestedEnd) {
    return Response.json({ error: "Select a valid date range." }, { status: 400 });
  }
  const start = requestedStart < first ? first : requestedStart;
  const end = requestedEnd > last ? last : requestedEnd;
  if (start > end) {
    return Response.json({ error: "Choose a date within the latest 60 completed UTC days." }, { status: 400 });
  }

  try {
    const account = await getOrganicCredentials(clientId);
    if (!account) return Response.json({ error: "Connect or reconnect TikTok in Connections." }, { status: 404 });
    const token = decryptTikTokToken(account.accessToken);
    const read = <T,>(path: string, fields: string[], extra: Record<string, string> = {}) => {
      const params = new URLSearchParams({ business_id: account.openId, fields: JSON.stringify(fields), ...extra });
      return organicRequest<T>(`${path}?${params}`, { headers: { "Access-Token": token } });
    };
    const fields = audience
      ? ["followers_count", "daily_new_followers", "audience_ages", "audience_genders", "audience_countries", "audience_cities"]
      : ["video_views", "profile_views", "likes", "comments", "shares"];
    const [profileResult, postResult] = await Promise.allSettled([
      read<Row>("/business/get/", fields, { start_date: start, end_date: end }),
      audience ? Promise.resolve(null) : read<Row>("/business/video/list/",
        ["item_id", "caption", "create_time", "thumbnail_url", "video_views", "likes", "comments", "shares"],
        { max_count: "20" }),
    ]);
    if (profileResult.status === "rejected") {
      return Response.json({ error: "TikTok could not load account insights. Confirm analytics is enabled in TikTok and reconnect if access has expired." }, { status: 502 });
    }
    const profile = profileResult.value;
    const daily = rows(profile.metrics)
      .filter((row) => typeof row.date === "string" && validDate(row.date) && row.date >= start && row.date <= end)
      .map((row) => ({
        date: label(row.date), views: number(row.video_views), profileViews: number(row.profile_views),
        likes: number(row.likes), comments: number(row.comments), shares: number(row.shares),
        newFollowers: number(row.daily_new_followers),
      }))
      .sort((a, b) => a.date.localeCompare(b.date));
    const breakdowns = [
      ["Age", "audience_ages", "age"],
      ["Gender", "audience_genders", "gender"],
      ["Countries", "audience_countries", "country"],
      ["Cities", "audience_cities", "city_name"],
    ].map(([title, field, key]) => ({
      title,
      values: rows(profile[field]).flatMap((row) => {
        const percentage = number(row.percentage);
        return label(row[key]) && percentage !== null ? [{ label: label(row[key]), percentage }] : [];
      }).sort((a, b) => b.percentage - a.percentage).slice(0, 10),
    }));
    const posts = postResult.status === "fulfilled" ? rows(postResult.value?.videos) : [];
    return Response.json({
      start, end, daily, followers: number(profile.followers_count), breakdowns,
      postsUnavailable: postResult.status === "rejected",
      posts: posts.filter((post) => label(post.item_id)).map((post) => ({
        id: label(post.item_id), caption: label(post.caption), createdAt: number(post.create_time),
        thumbnail: label(post.thumbnail_url),
        views: number(post.video_views), likes: number(post.likes),
        comments: number(post.comments), shares: number(post.shares),
      })),
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return Response.json({ error: "TikTok analytics could not be loaded. Try again or reconnect the account in Connections." }, { status: 502 });
  }
}
