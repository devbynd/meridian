const PAGE_ID = "384749345696454";
const BASE_URL = "https://graph.facebook.com/v25.0";

export function getMetaAuthUrl() {
  const params = new URLSearchParams({
    client_id: process.env.META_APP_ID!,
    redirect_uri: `${process.env.NEXTAUTH_URL}/api/meta/callback`,
scope: "pages_show_list,pages_read_engagement,instagram_basic,instagram_manage_insights",    
response_type: "code",
  });
  return `https://www.facebook.com/v25.0/dialog/oauth?${params.toString()}`;
}

export async function exchangeCodeForToken(code: string) {
  const res = await fetch(
    `${BASE_URL}/oauth/access_token?client_id=${process.env.META_APP_ID}&client_secret=${process.env.META_APP_SECRET}&redirect_uri=${process.env.NEXTAUTH_URL}/api/meta/callback&code=${code}`
  );
  return res.json();
}

export async function getLongLivedToken(shortLivedToken: string) {
  const res = await fetch(
    `${BASE_URL}/oauth/access_token?grant_type=fb_exchange_token&client_id=${process.env.META_APP_ID}&client_secret=${process.env.META_APP_SECRET}&fb_exchange_token=${shortLivedToken}`
  );
  return res.json();
}

export async function getPageToken(longLivedUserToken: string) {
  const res = await fetch(
    `${BASE_URL}/me/accounts?access_token=${longLivedUserToken}`
  );
  return res.json();
}

export async function getPageBasicInfo(accessToken?: string) {
  const token = accessToken || process.env.META_PAGE_ACCESS_TOKEN;
  const res = await fetch(
    `${BASE_URL}/${PAGE_ID}?fields=id,name,picture.width(100).height(100),fan_count,followers_count,website,emails&access_token=${token}`,
    { cache: "no-store" }
  );
  return res.json();
}

export async function getPagePosts(accessToken?: string) {
  const token = accessToken || process.env.META_PAGE_ACCESS_TOKEN;
  const res = await fetch(
    `${BASE_URL}/${PAGE_ID}/posts?fields=id,message,created_time,picture,attachments{subattachments,media,type,target,url}&access_token=${token}`,
    { cache: "no-store" }
  );
  return res.json();
}

/* -------------------------- */
/* INSTAGRAM HELPERS START HERE */
/* -------------------------- */

export async function getInstagramBusinessAccountId(accessToken?: string) {
  const token = accessToken || process.env.META_PAGE_ACCESS_TOKEN;

  const res = await fetch(
    `${BASE_URL}/${PAGE_ID}?fields=instagram_business_account&access_token=${token}`,
    { cache: "no-store" }
  );

  const data = await res.json();

  if (data?.error) return data;

  return data?.instagram_business_account?.id || null;
}

export async function getInstagramBasicInfo(accessToken?: string) {
  const token = accessToken || process.env.META_PAGE_ACCESS_TOKEN;

  const igId = await getInstagramBusinessAccountId(token);

  if (!igId || typeof igId !== "string") {
    return {
      error: {
        message: "No Instagram Business Account is connected to this Facebook Page.",
      },
    };
  }

  const res = await fetch(
    `${BASE_URL}/${igId}?fields=id,username,name,profile_picture_url,followers_count,follows_count,media_count,biography,website&access_token=${token}`,
    { cache: "no-store" }
  );

  const data = await res.json();

  if (data?.error) return data;

  return {
    ...data,
    picture: data.profile_picture_url
      ? {
          data: {
            url: data.profile_picture_url,
          },
        }
      : null,
    name: data.name || data.username || "Instagram",
  };
}

export async function getInstagramPosts(accessToken?: string) {
  const token = accessToken || process.env.META_PAGE_ACCESS_TOKEN;

  const igId = await getInstagramBusinessAccountId(token);

  if (!igId || typeof igId !== "string") {
    return {
      error: {
        message: "No Instagram Business Account is connected to this Facebook Page.",
      },
    };
  }

  const fields = [
    "id",
    "caption",
    "media_type",
    "media_url",
    "thumbnail_url",
    "permalink",
    "timestamp",
  ].join(",");

  const res = await fetch(
    `${BASE_URL}/${igId}/media?fields=${fields}&access_token=${token}`,
    { cache: "no-store" }
  );

  const data = await res.json();

  if (data?.error) return data;

  return {
    ...data,
    data: Array.isArray(data?.data)
      ? data.data.map((item: any) => ({
          id: item.id,
          message: item.caption || "",
          created_time: item.timestamp,
          picture:
            item.media_type === "VIDEO"
              ? item.thumbnail_url || item.media_url
              : item.media_url,
          media_type: item.media_type,
          media_url: item.media_url,
          permalink_url: item.permalink,
          attachments: {
            data: [
              {
                media_type: item.media_type,
                media: {
                  image: {
                    src:
                      item.media_type === "VIDEO"
                        ? item.thumbnail_url || item.media_url
                        : item.media_url,
                  },
                  source: item.media_type === "VIDEO" ? item.media_url : undefined,
                },
              },
            ],
          },
        }))
      : [],
  };
}
export async function getInstagramInsights(
  accessToken?: string,
  since?: string,
  until?: string
) {
  const token = accessToken || process.env.META_PAGE_ACCESS_TOKEN;

  const igId = await getInstagramBusinessAccountId(token);

  if (!igId || typeof igId !== "string") {
    return {
      error: {
        message: "No Instagram Business Account is connected to this Facebook Page.",
      },
    };
  }

  const buildUrl = (metrics: string, useTotalValue = false) => {
    let url = `${BASE_URL}/${igId}/insights?metric=${metrics}&period=day&access_token=${token}`;

    if (useTotalValue) {
      url += `&metric_type=total_value`;
    }

    if (since && until) {
      url += `&since=${since}&until=${until}`;
    }

    return url;
  };

  const requests: Promise<Response>[] = [
    fetch(buildUrl("accounts_engaged,reach", true), { cache: "no-store" }),
  ];

  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);

  if (since && until) {
    const sinceDate = new Date(since);
    const untilDate = new Date(until);

    const diffMs = yesterday.getTime() - sinceDate.getTime();
    const diffDays = diffMs / (1000 * 60 * 60 * 24);

    const isFollowerWindowValid =
      untilDate <= yesterday && diffDays <= 30;

    if (isFollowerWindowValid) {
      requests.push(
        fetch(buildUrl("follower_count", false), { cache: "no-store" })
      );
    }
  }

  const responses = await Promise.all(requests);
  const jsons = await Promise.all(responses.map((r) => r.json()));

  for (const item of jsons) {
    if (item?.error) return item;
  }

  return {
    data: jsons.flatMap((item) => item?.data || []),
  };
}