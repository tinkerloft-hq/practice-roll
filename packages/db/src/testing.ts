import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { fileURLToPath } from "node:url";
import * as schema from "./schema/index.ts";
import type { Database } from "./index.ts";

const migrationsFolder = fileURLToPath(new URL("../migrations", import.meta.url));

export const createTestDatabase = async () => {
  const client = new PGlite();
  const db = drizzle({ client, schema });
  await migrate(db, { migrationsFolder });
  return { db: db satisfies Database, close: () => client.close() };
};
