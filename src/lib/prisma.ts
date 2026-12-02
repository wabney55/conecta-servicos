import "server-only";

import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

const globalForPrisma = globalThis as typeof globalThis & {
  conectaPrisma?: PrismaClient;
};

function createPrismaClient() {
  // The adapter opens its connection on first query; this local fallback lets
  // Next.js compile without requiring secrets or a running database at build time.
  const connectionString =
    process.env.DATABASE_URL ??
    "postgresql://conecta:conecta@127.0.0.1:5432/conecta?schema=public";

  // Keep each serverless instance to one database connection on Vercel.
  const adapter = new PrismaPg({ connectionString, max: process.env.VERCEL ? 1 : 10 });
  return new PrismaClient({ adapter });
}

export const prisma = globalForPrisma.conectaPrisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.conectaPrisma = prisma;
}
