import { PrismaClient } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth/permissions";

const prisma = new PrismaClient();

export async function GET() {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    // =========================
    // ADMIN → GET ALL CLIENTS
    // =========================
    if (user.role === "admin") {
      const clients = await prisma.client.findMany({
        where: { status: "active" },
        include: {
          assets: true,
        },
        orderBy: { createdAt: "desc" },
      });

      return Response.json({ clients });
    }

    // =========================
    // USER → ONLY ASSIGNED CLIENTS
    // =========================
const userWithClients = await prisma.user.findUnique({
  where: { id: user.id },
  include: {
    clients: {
      include: {
        client: {
          include: {
            assets: true,
          },
        },
      },
    },
  },
});

const clients =
  userWithClients?.clients
    .map((item) => item.client)
    .filter((client) => client.status === "active") || [];

return Response.json({ clients });

  } catch (error) {
    return Response.json(
      {
        clients: [],
        error:
          error instanceof Error
            ? error.message
            : "Failed to load clients",
      },
      { status: 500 }
    );
  }
}