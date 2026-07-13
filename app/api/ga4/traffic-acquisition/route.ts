import { PrismaClient } from "@prisma/client";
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

const trafficType = searchParams.get("trafficType") || "all";
const source = searchParams.get("source") || "all";

const medium = searchParams.get("medium") || "all";

    if (!clientId) {
      return Response.json(
        { error: "clientId is required" },
        { status: 400 }
      );
    }

    const allowed = await canAccessClient(clientId);

    if (!allowed) {
      return Response.json(
        { error: "Forbidden" },
        { status: 403 }
      );
    }

    const gaProperty = await prisma.gaProperty.findFirst({
      where: {
        clientId,
        status: "active",
      },
    });

    if (!gaProperty) {
      return Response.json(
        { error: "GA4 property not found" },
        { status: 404 }
      );
    }

    const AI_SOURCES = [
  "chatgpt",
  "openai",
  "perplexity",
  "gemini",
  "bard",
  "claude",
  "copilot",
  "you.com",
  "poe",
];



const trafficTypeConditions =
  trafficType === "ai"
    ? {
        OR: AI_SOURCES.map((value) => ({
          source: {
            contains: value,
            mode: "insensitive" as const,
          },
        })),
      }
    : trafficType === "organic"
    ? {
        medium: {
          equals: "organic",
          mode: "insensitive" as const,
        },
      }
    : trafficType === "social"
    ? {
        OR: [
          {
            medium: {
              contains: "social",
              mode: "insensitive" as const,
            },
          },
          ...["facebook", "instagram", "linkedin", "tiktok"].map((value) => ({
            source: {
              contains: value,
              mode: "insensitive" as const,
            },
          })),
        ],
      }
    : trafficType === "direct"
    ? {
        OR: [
          { source: "(direct)" },
          { medium: "(none)" },
        ],
      }
    : trafficType === "referral"
    ? {
        medium: {
          equals: "referral",
          mode: "insensitive" as const,
        },
      }
    : trafficType === "paid"
    ? {
        OR: ["cpc", "ppc", "paid", "paid_social", "display"].map((value) => ({
          medium: {
            contains: value,
            mode: "insensitive" as const,
          },
        })),
      }
    : {};

    const metrics = await prisma.gaDailyMetric.findMany({
      where: {
        gaPropertyId: gaProperty.id,
        ...(start &&
          end && {
            date: {
              gte: new Date(start),
              lte: new Date(`${end}T23:59:59.999Z`),
            },
          }),

          ...(trafficType !== "all" ? trafficTypeConditions : {}),

...(source !== "all"
  ? {
      source: {
        equals: source,
        mode: "insensitive",
      },
    }
  : {}),
      ...(medium !== "all"
  ? {
      medium: {
        equals: medium,
        mode: "insensitive",
      },
    }
  : {}),
      },
    
      
      
      orderBy: {
        date: "asc",
      },
      
    });
    
const availableSourceRows = await prisma.gaDailyMetric.findMany({
  where: {
    gaPropertyId: gaProperty.id,

    ...(start &&
      end && {
        date: {
          gte: new Date(start),
          lte: new Date(`${end}T23:59:59.999Z`),
        },
      }),

    ...(trafficType !== "all" ? trafficTypeConditions : {}),
  },

  select: {
    source: true,
  },

  distinct: ["source"],

  orderBy: {
    source: "asc",
  },
});
    
const availableMediumRows = await prisma.gaDailyMetric.findMany({
  where: {
    gaPropertyId: gaProperty.id,

    ...(start &&
      end && {
        date: {
          gte: new Date(start),
          lte: new Date(`${end}T23:59:59.999Z`),
        },
      }),

    ...(trafficType !== "all" ? trafficTypeConditions : {}),

    ...(source !== "all"
      ? {
          source: {
            equals: source,
            mode: "insensitive",
          },
        }
      : {}),
  },

  select: {
    medium: true,
  },

  distinct: ["medium"],

  orderBy: {
    medium: "asc",
  },
});

return Response.json({
  success: true,
  metrics,
  availableSources: availableSourceRows
    .map((item) => item.source)
    .filter(Boolean),
  availableMediums: availableMediumRows
    .map((item) => item.medium)
    .filter(Boolean),
  lastSyncedAt: gaProperty.lastSyncedAt,
});

  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            :"Failed to load traffic acquisition data",
      },
      { status: 500 }
    );
  }
}