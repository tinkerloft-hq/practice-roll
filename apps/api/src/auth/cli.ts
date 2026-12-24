import { createDatabase } from "@practice-roll/db";
import { createAuth } from "./config.ts";

// Only used by `bun run auth:schema` so the Better Auth CLI can read the plugin list.
export const auth = createAuth({
  db: createDatabase(process.env.DATABASE_URL ?? "postgres://localhost:5432/practice-roll").db,
  secret: "schema-generation-only",
  baseURL: "http://localhost:3000",
  trustedOrigins: [],
  sendEmail: async () => {},
  polar: {
    accessToken: "schema-generation-only",
    webhookSecret: "schema-generation-only",
    server: "sandbox",
    proProductId: undefined,
    successUrl: "http://localhost:5173",
  },
});
