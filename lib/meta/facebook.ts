const BASE_URL = "https://graph.facebook.com/v25.0";

export function getMetaAuthUrl(clientId: string) {
  const params = new URLSearchParams({
    client_id: process.env.META_APP_ID!,
    redirect_uri: process.env.META_REDIRECT_URI!,
    scope: "business_management,pages_show_list,pages_read_engagement,pages_read_user_content,instagram_basic,instagram_manage_insights, ads_read",
    response_type: "code",
    state: clientId,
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

export async function getPageBasicInfo(pageId: string, accessToken?: string) {
  const token = accessToken;

  if (!token) {
    return {
      error: {
        message: "Access token is required.",
      },
    };
  }

  const res = await fetch(
    `${BASE_URL}/${pageId}?fields=id,name,picture.width(100).height(100),fan_count,followers_count,website,emails&access_token=${token}`,
    { cache: "no-store" }
  );

  return res.json();
}

export async function getPagePosts(pageId: string, accessToken?: string, after?: string) {
  const token = accessToken;

  if (!token) {
    return {
      error: {
        message: "Access token is required.",
      },
    };
  }

  

  const fields = [
  "id",
  "message",
  "created_time",
  "picture",
  "permalink_url",
  "reactions.limit(0).summary(true)",
  "comments.limit(0).summary(true)",
  "shares",
  "attachments{media,type,target,url,subattachments{media,type,target,url}}",
].join(",");
  const params = new URLSearchParams({ fields, access_token: token });
  if (after) { params.set("after", after); params.set("limit", "12"); }
  const res = await fetch(
    `${BASE_URL}/${pageId}/posts?${params}`,
    { cache: "no-store" }
  );

  return res.json();
}
/* -------------------------- */
/* INSTAGRAM HELPERS START HERE */
/* -------------------------- */

export async function getInstagramFromPage(pageId: string, pageAccessToken: string) {
  const res = await fetch(
    `https://graph.facebook.com/v25.0/${pageId}?fields=instagram_business_account{id,username}&access_token=${pageAccessToken}`
  );

  return res.json();
}

export async function getInstagramBusinessAccountId(
  pageId: string,
  accessToken?: string
) {
const token = accessToken;

if (!token) {
  return {
    error: {
      message: "Access token is required.",
    },
  };
}

  const res = await fetch(
    `${BASE_URL}/${pageId}?fields=instagram_business_account&access_token=${token}`,
    { cache: "no-store" }
  );

  const data = await res.json();

  if (data?.error) return data;

  return data?.instagram_business_account?.id || null;
}



export async function getInstagramBasicInfo(igId: string, accessToken?: string) {
const token = accessToken;
  if (!token) {
  return {
    error: {
      message: "Access token is required.",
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
}export async function getInstagramPosts(igId: string, accessToken?: string, after?: string) {
const token = accessToken;
  if (!token) {
  return {
    error: {
      message: "Access token is required.",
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

  const params = new URLSearchParams({ fields, access_token: token });
  if (after) { params.set("after", after); params.set("limit", "12"); }
  const res = await fetch(
    `${BASE_URL}/${igId}/media?${params}`,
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
  igId: string,
  accessToken?: string,
  since?: string,
  until?: string
) {
const token = accessToken;
  if (!token) {
  return {
    error: {
      message: "Access token is required.",
    },
  };
}

  if (!igId || typeof igId !== "string") {
    return {
      error: {
        message: "Instagram Business Account ID is required.",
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
