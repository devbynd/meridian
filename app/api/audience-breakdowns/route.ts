import { PrismaClient } from "@prisma/client";
import { canAccessClient, getCurrentUser } from "@/lib/auth/permissions";

const prisma = new PrismaClient();

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const clientId = searchParams.get("clientId");
    const platform = (searchParams.get("platform") || "instagram").toLowerCase();

    const user = await getCurrentUser();

if (!user) {
  return Response.json({ error: "Unauthorized" }, { status: 401 });
}

if (!clientId) {
  return Response.json(
    { ageGenderBreakdown: [], topCities: [], error: "clientId is required" },
    { status: 400 }
  );
}

const allowed = await canAccessClient(clientId);

if (!allowed) {
  return Response.json({ error: "Forbidden" }, { status: 403 });
}

    if (!clientId) {
      return Response.json(
        { ageGenderBreakdown: [], topCities: [], error: "clientId is required" },
        { status: 400 }
      );
    }

    const asset = await prisma.clientAsset.findFirst({
      where: {
        clientId,
        platform,
      },
    });

    if (!asset) {
      return Response.json({
        ageGenderBreakdown: [],
        topCities: [],
        error: `No ${platform} asset connected for this client`,
      });
    }

    const latestAudience = await prisma.audienceBreakdown.findFirst({
      where: {
        assetId: asset.assetId,
      },
      orderBy: {
        date: "desc",
      },
    });

    const latestCity = await prisma.cityBreakdown.findFirst({
      where: {
        assetId: asset.assetId,
      },
      orderBy: {
        date: "desc",
      },
    });

    const ageGenderRows = latestAudience
      ? await prisma.audienceBreakdown.findMany({
          where: {
            assetId: asset.assetId,
            date: latestAudience.date,
          },
          orderBy: {
            value: "desc",
          },
        })
      : [];

    const cityRows = latestCity
      ? await prisma.cityBreakdown.findMany({
          where: {
            assetId: asset.assetId,
            date: latestCity.date,
          },
          orderBy: {
            value: "desc",
          },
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