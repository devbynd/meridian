import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

// On Vercel (serverless), Supabase's session pooler on port 5432 runs out of
// connections and becomes unreachable. Route through the transaction pooler
// on port 6543 instead, with the settings Prisma needs for PgBouncer.
function databaseUrl() {
  const raw = process.env.DATABASE_URL;
  if (!raw || !process.env.VERCEL) return undefined;

  try {
    const url = new URL(raw);
    if (!url.hostname.endsWith(".pooler.supabase.com") || url.port !== "5432") {
      return undefined;
    }
    url.port = "6543";
    url.searchParams.set("pgbouncer", "true");
    if (!url.searchParams.has("connection_limit")) {
      url.searchParams.set("connection_limit", "1");
    }
    return url.toString();
  } catch {
    return undefined;
  }
}

const pooledUrl = databaseUrl();

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
    ...(pooledUrl ? { datasources: { db: { url: pooledUrl } } } : {}),
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
