import { ApiClient, type ApiClientShape } from "@practice-roll/domain/client";
import { type Effect, ManagedRuntime } from "effect";
import { authClient } from "./auth";
import { env } from "./env";

const runtime = ManagedRuntime.make(
  ApiClient.layer({
    baseUrl: env.apiUrl,
    credentials: "omit",
    getHeaders: async (): Promise<Record<string, string>> => {
      const cookie = await authClient.getCookie();
      return cookie ? { cookie } : {};
    },
  }),
);

export const api = <A, E>(f: (client: ApiClientShape) => Effect.Effect<A, E>) =>
  runtime.runPromise(ApiClient.use(f));
