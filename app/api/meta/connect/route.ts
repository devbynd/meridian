import { getMetaAuthUrl } from "@/lib/meta/facebook";
import { redirect } from "next/navigation";

export async function GET() {
  const url = getMetaAuthUrl();
  return redirect(url);
}