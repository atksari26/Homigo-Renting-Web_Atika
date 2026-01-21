import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { env } from "../config/env";

const connectionString = env.DATABASE_URL;

const globalForPrisma = global as unknown as { prisma: PrismaClient };

const pool = new Pool({
  connectionString,
  ssl: { rejectUnauthorized: false },
  max: 3, // Limited to 3 for local dev (Supabase Pooler limit)
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 60000,
});

const adapter = new PrismaPg(pool);

export const prisma =
  globalForPrisma.prisma ||
  new PrismaClient({
    adapter,
    log:
      process.env.NODE_ENV === "development"
        ? ["query", "error", "warn"]
        : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

