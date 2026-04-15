const PAGE_ID = "384749345696454";
const BASE_URL = "https://graph.facebook.com/v25.0";


export function getMetaAuthUrl() {
  const params = new URLSearchParams({
    client_id: process.env.META_APP_ID!,
    redirect_uri: `${process.env.NEXTAUTH_URL}/api/meta/callback`,
    scope: "pages_show_list,pages_read_engagement",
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
    `${BASE_URL}/${PAGE_ID}?fields=id,name,picture.width(100).height(100),fan_count,followers_count,website,emails&access_token=${token}`
  );
  return res.json();
}

export async function getPagePosts(accessToken?: string) {
  const token = accessToken || process.env.META_PAGE_ACCESS_TOKEN;
  const res = await fetch(
    `${BASE_URL}/${PAGE_ID}/posts?fields=id,message,created_time,picture,attachments&access_token=${token}`
  );
  return res.json();
}
