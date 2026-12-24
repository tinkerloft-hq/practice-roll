import { PUBLIC_API_URL } from "$app/env/public";
import { ApiClient, type ApiClientShape } from "@starter/domain/client";
import { type Effect, ManagedRuntime } from "effect";

const runtime = ManagedRuntime.make(
  ApiClient.layer({ baseUrl: PUBLIC_API_URL, credentials: "include" }),
);

export const api = <A, E>(f: (client: ApiClientShape) => Effect.Effect<A, E>) =>
  runtime.runPromise(ApiClient.use(f));
