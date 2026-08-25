import { PrismaClient } from "@prisma/client";
import { canAccessClient, getCurrentUser } from "@/lib/auth/permissions";
import { decryptGoogleAdsRefreshToken } from "@/lib/google-ads-token";

const prisma = new PrismaClient();

export async function DELETE(request: Request) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const clientId = searchParams.get("clientId")?.trim() || "";

    if (!clientId) {
      return Response.json({ error: "clientId is required" }, { status: 400 });
    }

    if (!(await canAccessClient(clientId))) {
      return Response.json({ error: "Forbidden" }, { status: 403 });
    }

    const credential = await prisma.googleAdsCredential.findUnique({
      where: { clientId },
    });

    if (credential) {
      try {
        const refreshToken = decryptGoogleAdsRefreshToken(
          credential.encryptedRefreshToken,
        );
        await fetch("https://oauth2.googleapis.com/revoke", {
          method: "POST",
          headers: {
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: new URLSearchParams({ token: refreshToken }),
          cache: "no-store",
        });
      } catch (error) {
        console.warn("Unable to revoke Google Ads OAuth token:", error);
      }

      await prisma.googleAdsAccount.updateMany({
        where: { clientId, googleAdsCredentialId: credential.id },
        data: {
          googleAdsCredentialId: null,
          status: "revoked",
        },
      });

      await prisma.googleAdsCredential.delete({
        where: { id: credential.id },
      });
    } else {
      await prisma.googleAdsAccount.updateMany({
        where: { clientId, status: "active" },
        data: { status: "disconnected" },
      });
    }

    return Response.json({
      success: true,
      message: "Google Ads disconnected successfully.",
    });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to disconnect Google Ads.",
      },
      { status: 500 },
    );
  }
}
