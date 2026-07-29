import { PrismaClient } from "@prisma/client";
import { canAccessClient, getCurrentUser } from "@/lib/auth/permissions";
import {
  getGoogleAdsAccessToken,
  listAccessibleGoogleAdsCustomerIds,
} from "@/lib/google-ads-oauth";

const prisma = new PrismaClient();

export async function GET(request: Request) {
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

    if (!credential) {
      return Response.json(
        { error: "Connect Google Ads first." },
        { status: 404 },
      );
    }

    const accessToken = await getGoogleAdsAccessToken(
      credential.encryptedRefreshToken,
    );
    const customerIds =
      await listAccessibleGoogleAdsCustomerIds(accessToken);

    return Response.json({
      connected: true,
      googleEmail: credential.googleEmail,
      customerIds,
    });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to load accessible Google Ads accounts.",
      },
      { status: 500 },
    );
  }
}
