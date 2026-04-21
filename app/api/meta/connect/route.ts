import { NextResponse } from "next/server";
import { getMetaAuthUrl } from "@/lib/meta/facebook";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const clientId = searchParams.get("clientId");

  if (!clientId) {
    return NextResponse.json({ error: "clientId is required" }, { status: 400 });
  }

  const url = getMetaAuthUrl(clientId);
  return NextResponse.redirect(url);
}