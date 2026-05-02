import { PrismaClient } from "@prisma/client";
import { getInstagramInsights } from "@/lib/meta/facebook";
import { canAccessClient, getCurrentUser } from "@/lib/auth/permissions";

const prisma = new PrismaClient();

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const clientId = searchParams.get("clientId");
    const start = searchParams.get("start");
    const end = searchParams.get("end");

    if (!clientId) {
      return Response.json({ error: "clientId is required" }, { status: 400 });
    }

    const allowed = await canAccessClient(clientId);

    if (!allowed) {
      return Response.json({ error: "Forbidden" }, { status: 403 });
    }

    if (!start || !end) {
      return Response.json(
        { error: "Missing start or end date" },
        { status: 400 }
      );
    }

    const asset = await prisma.clientAsset.findFirst({
      where: {
        clientId,
        platform: "instagram",
      },
    });

    if (!asset) {
      return Response.json(
        { error: "No instagram asset connected for this client" },
        { status: 404 }
      );
    }

    const tokenRecord = await prisma.metaToken.findUnique({
      where: {
        assetId: asset.assetId,
      },
    });

    const accessToken = tokenRecord?.pageToken;

    if (!accessToken) {
      return Response.json(
        { error: "No stored token found for this instagram asset" },
        { status: 400 }
      );
    }

    const raw = await getInstagramInsights(asset.assetId, accessToken, start, end);

    if (raw?.error) {
      return Response.json(
        { error: raw.error.message || "Failed to fetch Instagram totals" },
        { status: 500 }
      );
    }

    let reach = 0;
    let accountsEngaged = 0;
    let followerCount = 0;

    for (const insight of raw?.data || []) {
      if (Array.isArray(insight.values)) {
        const total = insight.values.reduce((sum: number, item: any) => {
          const value =
            typeof item?.value === "object" && item?.value !== null
              ? item.value.value ?? 0
              : item?.value ?? 0;

          return sum + Number(value || 0);
        }, 0);

        if (insight.name === "follower_count") {
          followerCount = total;
        }
      }

      if (insight.total_value) {
        const value =
          typeof insight.total_value === "object" && insight.total_value !== null
            ? insight.total_value.value ?? 0
            : insight.total_value ?? 0;

        if (insight.name === "reach") reach = Number(value || 0);
        if (insight.name === "accounts_engaged") accountsEngaged = Number(value || 0);
      }
    }

    return Response.json({
      reach,
      accountsEngaged,
      followerCount,
    });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to load Instagram period totals",
      },
      { status: 500 }
    );
  }
}