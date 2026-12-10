import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";

const database = globalThis as typeof globalThis & { registryPrisma?: PrismaClient };

export function getPrisma() {
  if (database.registryPrisma) {
    return database.registryPrisma;
  }

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("Set DATABASE_URL in .env before connecting to PostgreSQL.");
  }

  // Prisma sends UTC date values. Interpret them in UTC even if the database
  // server uses a different default time zone.
  const adapter = new PrismaPg({ connectionString, options: "-c timezone=UTC" });
  database.registryPrisma = new PrismaClient({ adapter });
  return database.registryPrisma;
}
