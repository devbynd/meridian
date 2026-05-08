import { PrismaClient } from "@prisma/client";
import { canAccessClient, getCurrentUser } from "@/lib/auth/permissions";

const prisma = new PrismaClient();

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return Response.json(
        { ageGenderBreakdown: [], topCities: [], error: "Unauthorized" },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const clientId = searchParams.get("clientId");

    if (!clientId) {
      return Response.json(
        { ageGenderBreakdown: [], topCities: [], error: "clientId is required" },
        { status: 400 }
      );
    }

    const allowed = await canAccessClient(clientId);

    if (!allowed) {
      return Response.json(
        { ageGenderBreakdown: [], topCities: [], error: "Forbidden" },
        { status: 403 }
      );
    }

    const assets = await prisma.clientAsset.findMany({
      where: { clientId },
      orderBy: { createdAt: "asc" },
    });

    const instagramAsset = assets.find((asset) => asset.platform === "instagram");
    const facebookAsset = assets.find((asset) => asset.platform === "facebook");

    const fallbackAssets = [instagramAsset, facebookAsset, ...assets].filter(
      Boolean
    ) as typeof assets;

    let selectedAssetId: string | null = null;
    let latestAudienceDate: Date | null = null;
    let latestCityDate: Date | null = null;

    for (const asset of fallbackAssets) {
      const latestAudience = await prisma.audienceBreakdown.findFirst({
        where: { assetId: asset.assetId },
        orderBy: { date: "desc" },
      });

      const latestCity = await prisma.cityBreakdown.findFirst({
        where: { assetId: asset.assetId },
        orderBy: { date: "desc" },
      });

      if (latestAudience || latestCity) {
        selectedAssetId = asset.assetId;
        latestAudienceDate = latestAudience?.date || null;
        latestCityDate = latestCity?.date || null;
        break;
      }
    }

    if (!selectedAssetId) {
      return Response.json({
        ageGenderBreakdown: [],
        topCities: [],
        error: null,
      });
    }

    const ageGenderRows = latestAudienceDate
      ? await prisma.audienceBreakdown.findMany({
          where: {
            assetId: selectedAssetId,
            date: latestAudienceDate,
          },
          orderBy: { value: "desc" },
        })
      : [];

    const cityRows = latestCityDate
      ? await prisma.cityBreakdown.findMany({
          where: {
            assetId: selectedAssetId,
            date: latestCityDate,
          },
          orderBy: { value: "desc" },
          take: 10,
        })
      : [];

    return Response.json({
      ageGenderBreakdown: ageGenderRows.map((row) => ({
        label: `${row.gender}.${row.ageGroup}`,
        ageGroup: row.ageGroup,
        gender: row.gender,
        value: row.value,
      })),
      topCities: cityRows.map((row) => ({
        city: row.city,
        value: row.value,
      })),
      latestAudienceDate,
      latestCityDate,
      error: null,
    });
  } catch (error) {
    return Response.json(
      {
        ageGenderBreakdown: [],
        topCities: [],
        error:
          error instanceof Error
            ? error.message
            : "Failed to load audience breakdowns",
      },
      { status: 500 }
    );
  }
}