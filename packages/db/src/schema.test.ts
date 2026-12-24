import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { schema } from "./index.ts";
import { createTestDatabase } from "./testing.ts";

let testDb: Awaited<ReturnType<typeof createTestDatabase>>;

beforeAll(async () => {
  testDb = await createTestDatabase();
});

afterAll(() => testDb.close());

describe("schema", () => {
  it("applies migrations and cascades a user's notes on delete", async () => {
    const { db } = testDb;
    const [user] = await db
      .insert(schema.user)
      .values({ id: crypto.randomUUID(), name: "Ada", email: "ada@example.com" })
      .returning();
    if (!user) throw new Error("user not inserted");

    await db.insert(schema.note).values({ userId: user.id, body: "hello" });
    expect(await db.select().from(schema.note)).toHaveLength(1);

    await db.delete(schema.user).where(eq(schema.user.id, user.id));
    expect(await db.select().from(schema.note)).toHaveLength(0);
  });
});
