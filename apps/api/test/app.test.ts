import { createTestDatabase } from "@practice-roll/db/testing";
import { ConfigProvider, Layer } from "effect";
import { HttpRouter, HttpServer } from "effect/http";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { BetterAuth } from "../src/auth/BetterAuth.ts";
import { Database } from "../src/Database.ts";
import { Env } from "../src/Env.ts";
import { HttpLive } from "../src/Http.ts";
import { Ai } from "../src/services/Ai.ts";
import { Email } from "../src/services/Email.ts";
import { Storage } from "../src/services/Storage.ts";

const origin = "http://localhost:5173";
let app: { handler: (request: Request) => Promise<Response>; dispose: () => Promise<void> };
let closeDb: () => Promise<void>;

beforeAll(async () => {
  const { db, close } = await createTestDatabase();
  closeDb = close;
  const EnvLive = Env.layer.pipe(
    Layer.provide(
      ConfigProvider.layer(
        ConfigProvider.fromEnvRecord({
          DATABASE_URL: "unused",
          BETTER_AUTH_SECRET: "test-secret-test-secret-test-secret-1234",
          BETTER_AUTH_URL: "http://localhost:3000",
          WEB_ORIGINS: origin,
        }),
      ),
    ),
  );
  const services = BetterAuth.layer.pipe(
    Layer.provideMerge(
      Layer.mergeAll(
        Layer.succeed(Database, Database.make(db)),
        Email.layer,
        Ai.layer,
        Storage.layer,
      ),
    ),
    Layer.provideMerge(EnvLive),
  );
  app = HttpRouter.toWebHandler(
    HttpLive.pipe(Layer.provide(services), Layer.provide(HttpServer.layerServices)),
    { disableLogger: true },
  );
});

afterAll(async () => {
  await app.dispose();
  await closeDb();
});

const call = (path: string, init: RequestInit & { token?: string } = {}) => {
  const headers = new Headers(init.headers);
  headers.set("origin", origin);
  if (init.body) headers.set("content-type", "application/json");
  if (init.token) headers.set("authorization", `Bearer ${init.token}`);
  return app.handler(new Request(`http://localhost:3000${path}`, { ...init, headers }));
};

describe("api", () => {
  it("reports health", async () => {
    expect((await call("/v1/health")).status).toBe(204);
  });

  it("rejects unauthenticated requests", async () => {
    const response = await call("/v1/notes");
    expect(response.status).toBe(401);
  });

  it("signs up, then creates, lists and deletes notes", async () => {
    const signUp = await call("/api/auth/sign-up/email", {
      method: "POST",
      body: JSON.stringify({
        email: "ada@example.com",
        password: "correct horse battery",
        name: "Ada",
      }),
    });
    expect(signUp.status).toBe(200);
    const token = signUp.headers.get("set-auth-token");
    expect(token).toBeTruthy();
    const auth = { token: token ?? "" };

    const me = await call("/v1/me", auth);
    expect(await me.json()).toMatchObject({ email: "ada@example.com", name: "Ada" });

    const created = await call("/v1/notes", {
      ...auth,
      method: "POST",
      body: JSON.stringify({ body: "  first  " }),
    });
    expect(created.status).toBe(200);
    const note = (await created.json()) as { id: string; body: string };
    expect(note.body).toBe("first");

    const list = (await (await call("/v1/notes", auth)).json()) as Array<{ id: string }>;
    expect(list.map((n) => n.id)).toEqual([note.id]);

    expect((await call(`/v1/notes/${note.id}`, { ...auth, method: "DELETE" })).status).toBe(204);
    expect((await call(`/v1/notes/${note.id}`, { ...auth, method: "DELETE" })).status).toBe(404);
  });

  it("validates payloads", async () => {
    const signIn = await call("/api/auth/sign-in/email", {
      method: "POST",
      body: JSON.stringify({ email: "ada@example.com", password: "correct horse battery" }),
    });
    const token = signIn.headers.get("set-auth-token") ?? "";
    const response = await call("/v1/notes", {
      token,
      method: "POST",
      body: JSON.stringify({ body: "   " }),
    });
    expect(response.status).toBe(400);
  });

  it("reports AI and storage as unavailable without config", async () => {
    const signIn = await call("/api/auth/sign-in/email", {
      method: "POST",
      body: JSON.stringify({ email: "ada@example.com", password: "correct horse battery" }),
    });
    const token = signIn.headers.get("set-auth-token") ?? "";
    const response = await call("/v1/ai/complete", {
      token,
      method: "POST",
      body: JSON.stringify({ prompt: "hi" }),
    });
    expect(response.status).toBe(503);
    const upload = await call("/v1/uploads", {
      token,
      method: "POST",
      body: JSON.stringify({ contentType: "image/png" }),
    });
    expect(upload.status).toBe(503);
  });
});
