import type { GoogleKeywordSettings } from "@prisma/client";

export type LocationOption = {
  label: string;
  geoTargetConstantId: string;
  countryCode?: string;
  targetType?: string;
};

export type KeywordSettingsPayload = {
  dailyBudget: number;
  primaryFieldEnabled: boolean;
  primaryFieldLabel: string;
  primaryFieldOptions: string[];
  locationFieldLabel: string;
  locationOptions: LocationOption[];
  categoryFieldEnabled: boolean;
  categoryFieldLabel: string;
  categoryFieldOptions: string[];
  languageConstantId: string;
  keywordPlanNetwork: string;
};

const cleanText = (value: unknown, fallback = "") =>
  typeof value === "string" && value.trim() ? value.trim() : fallback;

const cleanOptions = (value: unknown) => {
  if (!Array.isArray(value)) return [];
  return Array.from(
    new Set(value.map((item) => cleanText(item)).filter(Boolean)),
  );
};

const cleanLocations = (value: unknown): LocationOption[] => {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  return value.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const source = item as Record<string, unknown>;
    const label = cleanText(source.label);
    const geoTargetConstantId = cleanText(source.geoTargetConstantId).replace(
      /\D/g,
      "",
    );
    const countryCode = cleanText(source.countryCode).toUpperCase();
    const targetType = cleanText(source.targetType);
    const key = geoTargetConstantId || label.toLowerCase();
    if (!label || !geoTargetConstantId || seen.has(key)) return [];
    seen.add(key);
    return [{ label, geoTargetConstantId, countryCode, targetType }];
  });
};

export function normalizeKeywordSettings(
  settings: GoogleKeywordSettings | null,
  legacy?: {
    primaryOptions?: string[];
    locationLabels?: string[];
    categoryOptions?: string[];
  },
): KeywordSettingsPayload {
  const legacyLocations = (legacy?.locationLabels || []).map((label) => ({
    label,
    geoTargetConstantId:
      label.trim().toLowerCase() === "australia" ? "2036" : "",
  }));

  return {
    dailyBudget: settings?.dailyBudget || 0,
    primaryFieldEnabled: settings?.primaryFieldEnabled ?? true,
    primaryFieldLabel: cleanText(settings?.primaryFieldLabel, "Property"),
    primaryFieldOptions:
      cleanOptions(settings?.primaryFieldOptions).length > 0
        ? cleanOptions(settings?.primaryFieldOptions)
        : cleanOptions(legacy?.primaryOptions),
    locationFieldLabel: cleanText(settings?.locationFieldLabel, "Country"),
    locationOptions:
      cleanLocations(settings?.locationOptions).length > 0
        ? cleanLocations(settings?.locationOptions)
        : legacyLocations,
    categoryFieldEnabled: settings?.categoryFieldEnabled ?? true,
    categoryFieldLabel: cleanText(settings?.categoryFieldLabel, "Type"),
    categoryFieldOptions:
      cleanOptions(settings?.categoryFieldOptions).length > 0
        ? cleanOptions(settings?.categoryFieldOptions)
        : cleanOptions(legacy?.categoryOptions),
    languageConstantId: cleanText(settings?.languageConstantId, "1000").replace(
      /\D/g,
      "",
    ),
    keywordPlanNetwork: cleanText(
      settings?.keywordPlanNetwork,
      "GOOGLE_SEARCH",
    ),
  };
}

export function sanitizeKeywordSettings(
  value: Record<string, unknown>,
): KeywordSettingsPayload {
  const dailyBudget = Number(value.dailyBudget);
  const settings: KeywordSettingsPayload = {
    dailyBudget:
      Number.isFinite(dailyBudget) && dailyBudget >= 0 ? dailyBudget : 0,
    primaryFieldEnabled: value.primaryFieldEnabled !== false,
    primaryFieldLabel: cleanText(value.primaryFieldLabel, "Property"),
    primaryFieldOptions: cleanOptions(value.primaryFieldOptions),
    locationFieldLabel: cleanText(value.locationFieldLabel, "Country"),
    locationOptions: cleanLocations(value.locationOptions),
    categoryFieldEnabled: value.categoryFieldEnabled !== false,
    categoryFieldLabel: cleanText(value.categoryFieldLabel, "Type"),
    categoryFieldOptions: cleanOptions(value.categoryFieldOptions),
    languageConstantId:
      cleanText(value.languageConstantId, "1000").replace(/\D/g, "") || "1000",
    keywordPlanNetwork:
      cleanText(value.keywordPlanNetwork, "GOOGLE_SEARCH") ===
      "GOOGLE_SEARCH_AND_PARTNERS"
        ? "GOOGLE_SEARCH_AND_PARTNERS"
        : "GOOGLE_SEARCH",
  };

  if (!settings.locationOptions.length) {
    throw new Error("Add at least one Google search location.");
  }
  if (settings.primaryFieldEnabled && !settings.primaryFieldOptions.length) {
    throw new Error(
      `Add at least one option for ${settings.primaryFieldLabel}.`,
    );
  }
  if (settings.categoryFieldEnabled && !settings.categoryFieldOptions.length) {
    throw new Error(
      `Add at least one option for ${settings.categoryFieldLabel}.`,
    );
  }

  return settings;
}
