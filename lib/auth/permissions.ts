import { PrismaClient } from "@prisma/client";
import { getServerSession } from "next-auth";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";

const prisma = new PrismaClient();

export async function getCurrentUser() {
  const session = await getServerSession(authOptions);

  if (!session?.user) return null;

  return {
    id: (session.user as any).id as string,
    role: (session.user as any).role as string,
    email: session.user.email,
    name: session.user.name,
  };
}

export async function requireAdmin() {
  const user = await getCurrentUser();

  if (!user || user.role !== "admin") {
    return null;
  }

  return user;
}

export async function canAccessClient(clientId: string) {
  const user = await getCurrentUser();

  if (!user) return false;
  if (user.role === "admin") return true;

  const access = await prisma.userClient.findUnique({
    where: {
      userId_clientId: {
        userId: user.id,
        clientId,
      },
    },
  });

  return Boolean(access);
}

export function isAuthorizedCronRequest(request: Request) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  return Boolean(
    cronSecret && request.headers.get("x-cron-secret") === cronSecret,
  );
}
