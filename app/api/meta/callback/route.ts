import { exchangeCodeForToken, getLongLivedToken, getPageToken } from "@/lib/meta/facebook";
import { PrismaClient } from "@prisma/client";
import { redirect } from "next/navigation";

const prisma = new PrismaClient();

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const error = searchParams.get("error");

  console.log("=== META CALLBACK ===");
  console.log("Code:", code);
  console.log("Error:", error);

  if (error || !code) {
    console.log("No code or error present");
    return redirect("/dashboard?error=meta_auth_failed");
  }

  try {
    // Step 1: Exchange code for short-lived token
    console.log("Exchanging code for token...");
    const shortLivedData = await exchangeCodeForToken(code);
    console.log("Short lived data:", JSON.stringify(shortLivedData));

    const shortLivedToken = shortLivedData.access_token;

    if (!shortLivedToken) {
      console.log("No short lived token received");
      return redirect("/dashboard?error=meta_auth_failed");
    }

    // Step 2: Exchange for long-lived token
    console.log("Getting long lived token...");
    const longLivedData = await getLongLivedToken(shortLivedToken);
    console.log("Long lived data:", JSON.stringify(longLivedData));

    const longLivedToken = longLivedData.access_token;
    const expiresIn = longLivedData.expires_in;

    // Step 3: Get Page Access Token
    console.log("Getting page tokens...");
    const pagesData = await getPageToken(longLivedToken);
    console.log("Pages data:", JSON.stringify(pagesData));

    const pages = pagesData.data;

    if (!pages || pages.length === 0) {
      return redirect("/dashboard?error=no_pages_found");
    }

    // Step 4: Store each page token in database
    for (const page of pages) {
      const expiresAt = new Date();
      expiresAt.setSeconds(expiresAt.getSeconds() + expiresIn);

      await prisma.clientAsset.upsert({
        where: { id: page.id },
        update: { assetName: page.name },
        create: {
          id: page.id,
          platform: "facebook",
          assetId: page.id,
          assetName: page.name,
          clientId: "default",
        },
      });
    }

    return redirect("/dashboard?success=meta_connected");
  } catch (err) {
    console.error("META CALLBACK ERROR:", err);
    return redirect("/dashboard?error=meta_auth_failed");
  }
}