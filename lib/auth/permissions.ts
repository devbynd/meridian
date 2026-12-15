import { timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";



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
  const client = await prisma.client.findFirst({
    where: {
      id: clientId,
      status: { not: "archived" },
      ...(user.role === "admin" ? {} : { users: { some: { userId: user.id } } }),
    },
    select: { id: true },
  });

  return Boolean(client);
}

function safeEqual(provided: string, expected: string) {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

// Accepts the secret from Vercel Cron's `Authorization: Bearer <CRON_SECRET>`
// header, or from the internal `x-cron-secret` header. Never from the URL.
export function isAuthorizedCronRequest(request: Request) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  if (!cronSecret) return false;

  const internal = request.headers.get("x-cron-secret");
  if (internal && safeEqual(internal, cronSecret)) return true;

  const authorization = request.headers.get("authorization");
  return Boolean(
    authorization && safeEqual(authorization, `Bearer ${cronSecret}`),
  );
}
