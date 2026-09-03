import { PrismaClient } from "@prisma/client";
import { canAccessClient, getCurrentUser } from "@/lib/auth/permissions";
import { generateKeywordHistoricalMetrics } from "@/lib/google-keyword-metrics";
import { normalizeKeywordSettings } from "@/lib/keyword-settings";

const prisma = new PrismaClient();

const text = (value: unknown) =>
  typeof value === "string" && value.trim() ? value.trim() : "";

const number = (value: unknown) => {
  if (value === "" || value === null || value === undefined) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

async function authorize(clientId: string) {
  const user = await getCurrentUser();
  return Boolean(user && clientId && (await canAccessClient(clientId)));
}

async function getConfig(clientId: string) {
  const settings = await prisma.googleKeywordSettings.findUnique({
    where: { clientId },
  });
  return normalizeKeywordSettings(settings);
}

function selectedLocation(
  config: ReturnType<typeof normalizeKeywordSettings>,
  label: string,
) {
  return config.locationOptions.find(
    (option) => option.label.toLowerCase() === label.toLowerCase(),
  );
}

async function fetchMetrics(
  clientId: string,
  keyword: string,
  country: string,
  config: ReturnType<typeof normalizeKeywordSettings>,
) {
  const location = selectedLocation(config, country);
  if (!location) {
    throw new Error(
      `Select a valid ${config.locationFieldLabel} from Keyword Settings.`,
    );
  }
  if (!location.geoTargetConstantId) {
    throw new Error(
      `${location.label} is missing its Google Geo Target ID in Keyword Settings.`,
    );
  }

  const results = await generateKeywordHistoricalMetrics({
    clientId,
    keywords: [keyword],
    geoTargetConstantId: location.geoTargetConstantId,
    languageConstantId: config.languageConstantId,
    keywordPlanNetwork: config.keywordPlanNetwork,
  });

  return {
    location,
    metrics: results.get(keyword.toLowerCase()) || null,
  };
}

function metricData(result: Awaited<ReturnType<typeof fetchMetrics>>) {
  const { location, metrics } = result;
  return {
    locationId: location.geoTargetConstantId,
    avgMonthlySearches: metrics?.avgMonthlySearches ?? null,
    volume12m: metrics?.volume12m ?? null,
    volume3m: metrics?.volume3m ?? null,
    competition: metrics?.competition ?? null,
    competitionIndex: metrics?.competitionIndex ?? null,
    lowBid: metrics?.lowBid ?? null,
    highBid: metrics?.highBid ?? null,
    monthlyVolumes: metrics?.monthlyVolumes || [],
    metricsStatus: metrics?.status || "insufficient_data",
    metricsError: null,
    lastSyncedAt: metrics?.syncedAt || new Date(),
  };
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const clientId = searchParams.get("clientId") || "";

    if (!(await authorize(clientId))) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const [keywords, rawSettings] = await Promise.all([
      prisma.googleKeyword.findMany({
        where: { clientId },
        orderBy: [
          { volume12m: { sort: "desc", nulls: "last" } },
          { keyword: "asc" },
        ],
      }),
      prisma.googleKeywordSettings.findUnique({ where: { clientId } }),
    ]);
    const unique = (values: string[]) =>
      Array.from(
        new Set(values.map((value) => value.trim()).filter(Boolean)),
      ).sort();
    const settings = normalizeKeywordSettings(rawSettings, {
      primaryOptions: unique(keywords.map((row) => row.property)),
      locationLabels: unique(keywords.map((row) => row.country)),
      categoryOptions: unique(keywords.map((row) => row.keywordType)),
    });

    return Response.json({ keywords, settings });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to load keywords",
      },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const clientId = text(body.clientId);
    const keyword = text(body.keyword);

    if (!(await authorize(clientId))) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (!keyword) {
      return Response.json({ error: "Keyword is required" }, { status: 400 });
    }

    const config = await getConfig(clientId);
    const property = config.primaryFieldEnabled ? text(body.property) : "";
    const country = text(body.country);
    const keywordType = config.categoryFieldEnabled
      ? text(body.keywordType)
      : "";

    if (config.primaryFieldEnabled && !property) {
      return Response.json(
        { error: `${config.primaryFieldLabel} is required` },
        { status: 400 },
      );
    }
    if (!country) {
      return Response.json(
        { error: `${config.locationFieldLabel} is required` },
        { status: 400 },
      );
    }
    if (config.categoryFieldEnabled && !keywordType) {
      return Response.json(
        { error: `${config.categoryFieldLabel} is required` },
        { status: 400 },
      );
    }

    const duplicateKey = {
      clientId,
      property,
      country,
      keywordType,
      keyword,
    };
    const existingKeyword = await prisma.googleKeyword.findUnique({
      where: {
        clientId_property_country_keywordType_keyword: duplicateKey,
      },
      select: { id: true },
    });
    const googleResult = await fetchMetrics(clientId, keyword, country, config);
    const metrics = metricData(googleResult);
    const created = await prisma.googleKeyword.upsert({
      where: {
        clientId_property_country_keywordType_keyword: duplicateKey,
      },
      update: metrics,
      create: {
        clientId,
        property,
        country,
        keywordType,
        keyword,
        ...metrics,
      },
    });

    return Response.json(
      {
        keyword: created,
        alreadyExists: Boolean(existingKeyword),
        metricsStatus: created.metricsStatus,
        message:
          existingKeyword
            ? created.metricsStatus === "synced"
              ? "Keyword already exists. Google Ads metrics were refreshed."
              : "Keyword already exists. Google has insufficient historical data."
            : created.metricsStatus === "synced"
              ? "Keyword added with Google Ads metrics."
              : "Keyword added, but Google has insufficient historical data.",
      },
      { status: existingKeyword ? 200 : 201 },
    );
  } catch (error) {
    return Response.json(
      {
        error: error instanceof Error ? error.message : "Failed to add keyword",
      },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const clientId = text(body.clientId);
    const id = text(body.id);
    const keyword = text(body.keyword);

    if (!(await authorize(clientId))) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (!id || !keyword) {
      return Response.json(
        { error: "Keyword and id are required" },
        { status: 400 },
      );
    }

    const config = await getConfig(clientId);
    const property = config.primaryFieldEnabled ? text(body.property) : "";
    const country = text(body.country);
    const keywordType = config.categoryFieldEnabled
      ? text(body.keywordType)
      : "";
    if (config.primaryFieldEnabled && !property) {
      return Response.json(
        { error: `${config.primaryFieldLabel} is required` },
        { status: 400 },
      );
    }
    if (!country) {
      return Response.json(
        { error: `${config.locationFieldLabel} is required` },
        { status: 400 },
      );
    }
    if (config.categoryFieldEnabled && !keywordType) {
      return Response.json(
        { error: `${config.categoryFieldLabel} is required` },
        { status: 400 },
      );
    }

    const googleResult = await fetchMetrics(clientId, keyword, country, config);
    const metrics = metricData(googleResult);
    const result = await prisma.googleKeyword.updateMany({
      where: { id, clientId },
      data: {
        property,
        country,
        keywordType,
        keyword,
        ...metrics,
      },
    });

    if (!result.count) {
      return Response.json({ error: "Keyword not found" }, { status: 404 });
    }

    return Response.json({
      success: true,
      metricsStatus: metrics.metricsStatus,
      message:
        metrics.metricsStatus === "synced"
          ? "Keyword updated with fresh Google Ads metrics."
          : "Keyword updated, but Google has insufficient historical data.",
    });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to update keyword",
      },
      { status: 500 },
    );
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const clientId = text(body.clientId);
    const dailyBudget = number(body.dailyBudget);

    if (!(await authorize(clientId))) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (dailyBudget === null || dailyBudget < 0) {
      return Response.json(
        { error: "Enter a valid daily budget" },
        { status: 400 },
      );
    }

    const settings = await prisma.googleKeywordSettings.upsert({
      where: { clientId },
      update: { dailyBudget },
      create: { clientId, dailyBudget },
    });
    return Response.json({ settings });
  } catch (error) {
    return Response.json(
      {
        error: error instanceof Error ? error.message : "Failed to save budget",
      },
      { status: 500 },
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const clientId = searchParams.get("clientId") || "";
    const id = searchParams.get("id") || "";

    if (!(await authorize(clientId))) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const result = await prisma.googleKeyword.deleteMany({
      where: { id, clientId },
    });
    if (!result.count) {
      return Response.json({ error: "Keyword not found" }, { status: 404 });
    }
    return Response.json({ success: true });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to delete keyword",
      },
      { status: 500 },
    );
  }
}
