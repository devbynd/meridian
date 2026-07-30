import { PrismaClient } from "@prisma/client";
import {
  canAccessClient,
  getCurrentUser,
} from "@/lib/auth/permissions";

const prisma = new PrismaClient();

const text = (value: unknown) =>
  typeof value === "string" && value.trim()
    ? value.trim()
    : null;

const number = (value: unknown) => {
  if (
    value === "" ||
    value === null ||
    value === undefined
  ) {
    return null;
  }

  const parsed = Number(value);

  return Number.isFinite(parsed) ? parsed : null;
};

const integer = (value: unknown) => {
  const parsed = number(value);

  return parsed === null ? null : Math.round(parsed);
};

async function authorize(clientId: string) {
  const user = await getCurrentUser();

  return Boolean(
    user &&
      clientId &&
      (await canAccessClient(clientId)),
  );
}

async function findSourceMetrics(
  clientId: string,
  country: string,
  keyword: string,
) {
  return prisma.googleKeywordSource.findFirst({
    where: {
      clientId,
      country: {
        equals: country,
        mode: "insensitive",
      },
      keyword: {
        equals: keyword,
        mode: "insensitive",
      },
    },
    select: {
      volume12m: true,
      volume3m: true,
      competition: true,
      competitionIndex: true,
      lowBid: true,
      highBid: true,
    },
  });
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const clientId =
      searchParams.get("clientId") || "";

    if (!(await authorize(clientId))) {
      return Response.json(
        { error: "Unauthorized" },
        { status: 401 },
      );
    }

    const [keywords, settings] = await Promise.all([
      prisma.googleKeyword.findMany({
        where: { clientId },
        orderBy: [
          {
            volume12m: {
              sort: "desc",
              nulls: "last",
            },
          },
          { keyword: "asc" },
        ],
      }),
      prisma.googleKeywordSettings.findUnique({
        where: { clientId },
      }),
    ]);

    return Response.json({
      keywords,
      dailyBudget: settings?.dailyBudget || 0,
    });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to load keywords",
      },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const clientId = text(body.clientId) || "";
    const property = text(body.property) || "";
    const country = text(body.country) || "Australia";
    const keywordType = text(body.keywordType) || "";
    const keyword = text(body.keyword);

    if (!(await authorize(clientId))) {
      return Response.json(
        { error: "Unauthorized" },
        { status: 401 },
      );
    }

    if (!keyword) {
      return Response.json(
        { error: "Keyword is required" },
        { status: 400 },
      );
    }

    /*
     * This behaves like the Excel XLOOKUP:
     * Keyword + Country → GoogleKeywordSource metrics.
     */
    const source = await findSourceMetrics(
      clientId,
      country,
      keyword,
    );

    const created = await prisma.googleKeyword.upsert({
  where: {
    clientId_property_country_keywordType_keyword: {
      clientId,
      property,
      country,
      keywordType,
      keyword,
    },
  },
  update: {
    volume12m: source?.volume12m ?? null,
    volume3m: source?.volume3m ?? null,
    competition: source?.competition ?? null,
    competitionIndex: source?.competitionIndex ?? null,
    lowBid: source?.lowBid ?? null,
    highBid: source?.highBid ?? null,
  },
  create: {
    clientId,
    property,
    country,
    keywordType,
    keyword,
    volume12m: source?.volume12m ?? null,
    volume3m: source?.volume3m ?? null,
    competition: source?.competition ?? null,
    competitionIndex: source?.competitionIndex ?? null,
    lowBid: source?.lowBid ?? null,
    highBid: source?.highBid ?? null,
  },
});

    return Response.json(
      {
        keyword: created,
        metricsMatched: Boolean(source),
      },
      { status: 201 },
    );
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to add keyword",
      },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();

    const clientId = text(body.clientId) || "";
    const id = text(body.id) || "";
    const property = text(body.property) || "";
    const country = text(body.country) || "Australia";
    const keywordType = text(body.keywordType) || "";
    const keyword = text(body.keyword);

    if (!(await authorize(clientId))) {
      return Response.json(
        { error: "Unauthorized" },
        { status: 401 },
      );
    }

    if (!id || !keyword) {
      return Response.json(
        { error: "Keyword and id are required" },
        { status: 400 },
      );
    }

    /*
     * Run the source lookup again when a keyword or
     * country is edited.
     */
    const source = await findSourceMetrics(
      clientId,
      country,
      keyword,
    );

    const result = await prisma.googleKeyword.updateMany({
      where: {
        id,
        clientId,
      },
      data: {
        property,
        country,
        keywordType,
        keyword,

        volume12m: source?.volume12m ?? null,
        volume3m: source?.volume3m ?? null,
        competition: source?.competition ?? null,
        competitionIndex:
          source?.competitionIndex ?? null,
        lowBid: source?.lowBid ?? null,
        highBid: source?.highBid ?? null,
      },
    });

    if (!result.count) {
      return Response.json(
        { error: "Keyword not found" },
        { status: 404 },
      );
    }

    return Response.json({
      success: true,
      metricsMatched: Boolean(source),
    });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to update keyword",
      },
      { status: 500 },
    );
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();

    const clientId = text(body.clientId) || "";
    const dailyBudget = number(body.dailyBudget);

    if (!(await authorize(clientId))) {
      return Response.json(
        { error: "Unauthorized" },
        { status: 401 },
      );
    }

    if (dailyBudget === null || dailyBudget < 0) {
      return Response.json(
        { error: "Enter a valid daily budget" },
        { status: 400 },
      );
    }

    const settings =
      await prisma.googleKeywordSettings.upsert({
        where: { clientId },
        update: { dailyBudget },
        create: {
          clientId,
          dailyBudget,
        },
      });

    return Response.json({ settings });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to save budget",
      },
      { status: 500 },
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);

    const clientId =
      searchParams.get("clientId") || "";
    const id = searchParams.get("id") || "";

    if (!(await authorize(clientId))) {
      return Response.json(
        { error: "Unauthorized" },
        { status: 401 },
      );
    }

    const result =
      await prisma.googleKeyword.deleteMany({
        where: {
          id,
          clientId,
        },
      });

    if (!result.count) {
      return Response.json(
        { error: "Keyword not found" },
        { status: 404 },
      );
    }

    return Response.json({ success: true });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to delete keyword",
      },
      { status: 500 },
    );
  }
}