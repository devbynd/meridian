import { getMetaAuthUrl } from "@/lib/meta/facebook";

export async function GET() {
  return Response.json({
    url: getMetaAuthUrl(),
  });
}