import { PrismaClient } from "@prisma/client";
import { canAccessClient, getCurrentUser } from "@/lib/auth/permissions";

const prisma = new PrismaClient();

function normalizeCustomerId(value: unknown) {
  return typeof value === "string" ? value.replace(/\D/g, "") : "";
}

function isValidCustomerId(value: string) {
  return /^\d{10}$/.test(value);
}

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const clientId = searchParams.get("clientId");

    if (!clientId) {
      return Response.json({ error: "clientId is required" }, { status: 400 });
    }

    if (!(await canAccessClient(clientId))) {
      return Response.json({ error: "Forbidden" }, { status: 403 });
    }

    const [account, credential] = await Promise.all([
      prisma.googleAdsAccount.findFirst({
        where: { clientId },
        orderBy: { updatedAt: "desc" },
      }),
      prisma.googleAdsCredential.findUnique({
        where: { clientId },
        select: {
          id: true,
          googleEmail: true,
          updatedAt: true,
        },
      }),
    ]);

    return Response.json({
      account,
      oauth: {
        connected: Boolean(credential),
        googleEmail: credential?.googleEmail || null,
        connectedAt: credential?.updatedAt || null,
      },
    });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to load Google Ads account",
      },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const clientId =
      typeof body.clientId === "string" ? body.clientId.trim() : "";
    const customerId = normalizeCustomerId(body.customerId);
    const managerCustomerId = normalizeCustomerId(body.managerCustomerId);
    const accountName =
      typeof body.accountName === "string" && body.accountName.trim()
        ? body.accountName.trim()
        : null;

    if (!clientId) {
      return Response.json({ error: "clientId is required" }, { status: 400 });
    }

    if (!(await canAccessClient(clientId))) {
      return Response.json({ error: "Forbidden" }, { status: 403 });
    }

    if (!isValidCustomerId(customerId)) {
      return Response.json(
        { error: "Google Ads Customer ID must contain exactly 10 digits." },
        { status: 400 },
      );
    }

    if (managerCustomerId && !isValidCustomerId(managerCustomerId)) {
      return Response.json(
        { error: "Manager Account ID must contain exactly 10 digits." },
        { status: 400 },
      );
    }

    const credential = await prisma.googleAdsCredential.findUnique({
      where: { clientId },
    });

    if (!credential) {
      return Response.json(
        { error: "Connect Google Ads with Google before saving an account." },
        { status: 400 },
      );
    }

    const account = await prisma.$transaction(async (tx) => {
      await tx.googleAdsAccount.updateMany({
        where: {
          clientId,
          status: "active",
          NOT: { customerId },
        },
        data: { status: "inactive" },
      });

      return tx.googleAdsAccount.upsert({
        where: {
          clientId_customerId: {
            clientId,
            customerId,
          },
        },
        update: {
          googleAdsCredentialId: credential.id,
          accountName,
          managerCustomerId: managerCustomerId || null,
          status: "active",
        },
        create: {
          clientId,
          googleAdsCredentialId: credential.id,
          customerId,
          accountName,
          managerCustomerId: managerCustomerId || null,
          status: "active",
        },
      });
    });

    return Response.json({
      account,
      message: "Google Ads account saved successfully.",
    });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to save Google Ads account",
      },
      { status: 500 },
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const clientId = searchParams.get("clientId");

    if (!clientId) {
      return Response.json({ error: "clientId is required" }, { status: 400 });
    }

    if (!(await canAccessClient(clientId))) {
      return Response.json({ error: "Forbidden" }, { status: 403 });
    }

    await prisma.googleAdsAccount.updateMany({
      where: { clientId, status: "active" },
      data: { status: "disconnected" },
    });

    return Response.json({ success: true });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to disconnect Google Ads account",
      },
      { status: 500 },
    );
  }
}
