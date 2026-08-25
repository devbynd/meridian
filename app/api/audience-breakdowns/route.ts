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
    const platform = searchParams.get("platform");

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
      where: {
        clientId,
        status: "active",
        ...(platform ? { platform } : {}),
      },
      orderBy: { createdAt: "asc" },
    });

   const selectedAsset = assets.find(
  (asset) => asset.platform === platform
);

if (!selectedAsset) {
  return Response.json({
    ageGenderBreakdown: [],
    topCities: [],
    message: `No ${platform} asset found.`,
    error: null,
  });
}

const fallbackAssets = [selectedAsset];

    let audienceAssetId: string | null = null;
    let cityAssetId: string | null = null;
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

      if (!audienceAssetId && latestAudience) {
        audienceAssetId = asset.assetId;
        latestAudienceDate = latestAudience.date;
      }

      if (!cityAssetId && latestCity) {
        cityAssetId = asset.assetId;
        latestCityDate = latestCity.date;
      }

      if (audienceAssetId && cityAssetId) {
        break;
      }
    }
if (!audienceAssetId && !cityAssetId) {
  return Response.json({
    ageGenderBreakdown: [],
    topCities: [],
    message:
      platform === "instagram"
        ? "No Instagram audience breakdown data available yet."
        : "Facebook audience demographics are not available through Meta's API for this Page.",
    error: null,
  });
}

    

    const ageGenderRows = latestAudienceDate
      ? await prisma.audienceBreakdown.findMany({
          where: {
            assetId: audienceAssetId || undefined,
            date: latestAudienceDate,
          },
          orderBy: { value: "desc" },
        })
      : [];

    const cityRows = latestCityDate
      ? await prisma.cityBreakdown.findMany({
          where: {
            assetId: cityAssetId || undefined,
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
