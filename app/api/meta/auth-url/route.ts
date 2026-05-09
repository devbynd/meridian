import { getMetaAuthUrl } from "@/lib/meta/facebook";

export async function GET(request: Request) {
  const clientId = new URL(request.url).searchParams.get("clientId") ?? "";


  return Response.json({
    url: getMetaAuthUrl(clientId),
  });
}

