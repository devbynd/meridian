import { prisma } from "@/lib/prisma";
import { canAccessClient, getCurrentUser } from "@/lib/auth/permissions";
import {
  getPageBasicInfo,
  getPagePosts,
  getInstagramBasicInfo,
  getInstagramPosts,
} from "@/lib/meta/facebook";


const BASE_URL = "https://graph.facebook.com/v25.0";
const META_RECONNECT_REQUIRED = "META_RECONNECT_REQUIRED";

function metaPlatformLabel(platform: string) {
  return platform === "instagram" ? "Instagram" : "Facebook";
}

function metaReconnectPayload(platform: string) {
  const label = metaPlatformLabel(platform);

  return {
    page: null,
    posts: [],
    error: `${label} is connected, but its Meta authorization is missing or expired. Reconnect ${label} from Connections before loading dashboard data.`,
    code: META_RECONNECT_REQUIRED,
    action: "reconnect_meta",
  };
}

type FacebookPostsResponse = {
  data?: unknown[];
  paging?: {
    next?: string;
    cursors?: { after?: string };
  };
  error?: {
    message?: string;
  };
};

function parseDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return Number.isNaN(date.getTime()) ? null : date;
}

function addUtcDays(date: Date, days: number) {
  const copy = new Date(date);
  copy.setUTCDate(copy.getUTCDate() + days);
  return copy;
}

function formatDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

async function countFacebookPosts(
  pageId: string,
  accessToken: string,
  start: string,
  end: string,
) {
  const startDate = parseDate(start);
  const endDate = parseDate(end);
  if (!startDate || !endDate || startDate > endDate) {
    return { count: null, complete: false, error: "Invalid post date range." };
  }

  const params = new URLSearchParams({
    fields: "id,created_time",
    since: start,
    until: formatDate(addUtcDays(endDate, 1)),
    limit: "100",
    access_token: accessToken,
  });

  let nextUrl: string | null =
    `${BASE_URL}/${pageId}/posts?${params.toString()}`;
  let count = 0;
  let pageCount = 0;

  while (nextUrl && pageCount < 100) {
    const response: Response = await fetch(nextUrl, { cache: "no-store" });
    const data = (await response.json()) as FacebookPostsResponse;

    if (!response.ok || data?.error) {
      return {
        count: null,
        complete: false,
        error:
          data?.error?.message ||
          "Facebook posts could not be counted for this range.",
      };
    }

    count += Array.isArray(data?.data) ? data.data.length : 0;
    nextUrl = data?.paging?.next || null;
    pageCount += 1;
  }

  return {
    count,
    complete: !nextUrl,
    error: nextUrl
      ? "Post counting reached its pagination safety limit."
      : null,
  };
}

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return Response.json(
        { page: null, posts: [], error: "Unauthorized" },
        { status: 401 },
      );
    }

    const { searchParams } = new URL(request.url);
    const platform = (searchParams.get("platform") || "facebook").toLowerCase();
    const clientId = searchParams.get("clientId");
    const start = searchParams.get("start");
    const end = searchParams.get("end");
    const postsOnly = searchParams.get("postsOnly") === "1";
    const after = searchParams.get("after") || undefined;

    if (!clientId) {
      return Response.json(
        { page: null, posts: [], error: "clientId is required" },
        { status: 400 },
      );
    }

    if ((start && !end) || (!start && end)) {
      return Response.json(
        { page: null, posts: [], error: "Both start and end are required" },
        { status: 400 },
      );
    }

    if (!["facebook", "instagram"].includes(platform)) {
      return Response.json(
        { page: null, posts: [], error: "Invalid platform" },
        { status: 400 },
      );
    }

    const allowed = await canAccessClient(clientId);
    if (!allowed) {
      return Response.json(
        { page: null, posts: [], error: "Forbidden" },
        { status: 403 },
      );
    }

    const connectedAssets = await prisma.clientAsset.findMany({
      where: { clientId, status: "active" },
      select: { platform: true },
    });
    const availablePlatforms = Array.from(
      new Set(connectedAssets.map((asset) => asset.platform)),
    );

    const asset = await prisma.clientAsset.findFirst({
      where: { clientId, platform, status: "active" },
      orderBy: { createdAt: "desc" },
    });

    if (!asset) {
      return Response.json(
        {
          page: null,
          posts: [],
          availablePlatforms,
          error: `No ${platform} asset connected for this client`,
        },
        { status: 404 },
      );
    }

    let tokenRecord = await prisma.metaToken.findUnique({
      where: { assetId: asset.assetId },
    });

    if (!tokenRecord && platform === "instagram") {
      const facebookAsset = await prisma.clientAsset.findFirst({
        where: { clientId, platform: "facebook", status: "active" },
        orderBy: { createdAt: "desc" },
      });
      if (facebookAsset) {
        tokenRecord = await prisma.metaToken.findUnique({
          where: { assetId: facebookAsset.assetId },
        });
      }
    }

    const accessToken = tokenRecord?.pageToken;
    if (!accessToken) {
      return Response.json(
        { ...metaReconnectPayload(platform), availablePlatforms },
        { status: 400 },
      );
    }

    const videoId = searchParams.get("videoId");
    if (videoId !== null) {
      if (!/^\d{1,30}$/.test(videoId)) {
        return new Response(null, { status: 400 });
      }
      // Signed media URLs can expire between listing a post and opening it.
      const instagram = platform === "instagram";
      const fields = instagram ? "owner,media_type,media_url" : "from,source";
      const mediaResponse = await fetch(
        `${BASE_URL}/${videoId}?fields=${fields}`,
        { headers: { Authorization: `Bearer ${accessToken}` }, cache: "no-store" },
      );
      const media = await mediaResponse.json();
      const ownerId = instagram ? media.owner?.id : media.from?.id;
      const mediaUrl = instagram ? media.media_url : media.source;
      if (!mediaResponse.ok || ownerId !== asset.assetId || (instagram && media.media_type !== "VIDEO") || !mediaUrl) {
        return new Response(null, { status: 404 });
      }
      const source = new URL(mediaUrl);
      if (source.protocol !== "https:" || !/(^|\.)(cdninstagram\.com|fbcdn\.net)$/.test(source.hostname)) {
        return new Response(null, { status: 502 });
      }
      const range = request.headers.get("range");
      const video = await fetch(source, {
        headers: range ? { Range: range } : {},
        cache: "no-store",
        redirect: "error",
        signal: request.signal,
      });
      const headers = new Headers({ "Cache-Control": "private, no-store" });
      for (const name of ["content-type", "content-range", "content-length", "accept-ranges"]) {
        const value = video.headers.get(name);
        if (value) headers.set(name, value);
      }
      if (!video.ok && video.status !== 416) return new Response(null, { status: 502 });
      return new Response(video.body, { status: video.status, headers });
    }

    if (postsOnly) {
      if (!after || after.length > 2048) return Response.json({ error: "A valid post cursor is required." }, { status: 400 });
      const result = platform === "instagram"
        ? await getInstagramPosts(asset.assetId, accessToken, after)
        : await getPagePosts(asset.assetId, accessToken, after);
      if (result?.error) return Response.json({ error: result.error.message || "Unable to load more posts." }, { status: 502 });
      return Response.json({ posts: Array.isArray(result?.data) ? result.data : [], nextCursor: result?.paging?.next ? result.paging.cursors?.after || null : null });
    }

    if (platform === "instagram") {
      const [page, postsData] = await Promise.all([
        getInstagramBasicInfo(asset.assetId, accessToken),
        getInstagramPosts(asset.assetId, accessToken),
      ]);

      return Response.json({
        page: page?.error ? null : page,
        posts: Array.isArray(postsData?.data) ? postsData.data : [],
        nextCursor: postsData?.paging?.next ? postsData.paging.cursors?.after || null : null,
        periodPostCount: null,
        periodPostCountComplete: false,
        availablePlatforms,
        error: page?.error?.message || postsData?.error?.message || null,
      });
    }

    const [page, postsData, postCountResult] = await Promise.all([
      getPageBasicInfo(asset.assetId, accessToken),
      getPagePosts(asset.assetId, accessToken),
      start && end
        ? countFacebookPosts(asset.assetId, accessToken, start, end)
        : Promise.resolve({ count: null, complete: false, error: null }),
    ]);

    return Response.json({
      page: page?.error ? null : page,
      posts: Array.isArray(postsData?.data) ? postsData.data : [],
      nextCursor: postsData?.paging?.next ? postsData.paging.cursors?.after || null : null,
      periodPostCount: postCountResult.count,
      periodPostCountComplete: postCountResult.complete,
      periodPostCountError: postCountResult.error,
      availablePlatforms,
      error: page?.error?.message || postsData?.error?.message || null,
    });
  } catch (error) {
    return Response.json(
      {
        page: null,
        posts: [],
        error:
          error instanceof Error ? error.message : "Failed to load page data",
      },
      { status: 500 },
    );
  }
}
