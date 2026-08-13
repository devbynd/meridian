import { PrismaClient } from "@prisma/client";
import { canAccessClient, getCurrentUser } from "@/lib/auth/permissions";
import { sanitizeKeywordSettings } from "@/lib/keyword-settings";

const prisma = new PrismaClient();

const text = (value: unknown) =>
  typeof value === "string" && value.trim() ? value.trim() : "";

async function authorize(clientId: string) {
  const user = await getCurrentUser();
  return Boolean(user && clientId && (await canAccessClient(clientId)));
}

export async function PUT(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const clientId = text(body.clientId);

    if (!(await authorize(clientId))) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const config = sanitizeKeywordSettings(body);
    const settings = await prisma.googleKeywordSettings.upsert({
      where: { clientId },
      update: {
        dailyBudget: config.dailyBudget,
        primaryFieldEnabled: config.primaryFieldEnabled,
        primaryFieldLabel: config.primaryFieldLabel,
        primaryFieldOptions: config.primaryFieldOptions,
        locationFieldLabel: config.locationFieldLabel,
        locationOptions: config.locationOptions,
        categoryFieldEnabled: config.categoryFieldEnabled,
        categoryFieldLabel: config.categoryFieldLabel,
        categoryFieldOptions: config.categoryFieldOptions,
        languageConstantId: config.languageConstantId,
        keywordPlanNetwork: config.keywordPlanNetwork,
      },
      create: {
        clientId,
        dailyBudget: config.dailyBudget,
        primaryFieldEnabled: config.primaryFieldEnabled,
        primaryFieldLabel: config.primaryFieldLabel,
        primaryFieldOptions: config.primaryFieldOptions,
        locationFieldLabel: config.locationFieldLabel,
        locationOptions: config.locationOptions,
        categoryFieldEnabled: config.categoryFieldEnabled,
        categoryFieldLabel: config.categoryFieldLabel,
        categoryFieldOptions: config.categoryFieldOptions,
        languageConstantId: config.languageConstantId,
        keywordPlanNetwork: config.keywordPlanNetwork,
      },
    });

    return Response.json({
      settings,
      message: "Keyword settings saved for this client.",
    });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to save keyword settings",
      },
      { status: 400 },
    );
  }
}
