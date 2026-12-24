import { drizzle } from "drizzle-orm/node-postgres";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { Pool } from "pg";
import * as schema from "./schema/index.ts";

export { schema };

export const createDatabase = (connectionString: string) => {
  const pool = new Pool({ connectionString });
  return { db: drizzle({ client: pool, schema }), close: () => pool.end() };
};

export type Database = PgDatabase<PgQueryResultHKT, typeof schema>;
