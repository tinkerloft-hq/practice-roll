import { Context, Effect, Layer, Schedule } from "effect";
import { FetchHttpClient, HttpClient, HttpClientRequest } from "effect/http";
import { HttpApiClient } from "effect/http-api";
import { Api } from "./Api.ts";

export interface ApiClientOptions {
  readonly baseUrl: string;
  /** Mobile forwards the Better Auth session cookie from secure storage; web relies on the browser's cookies. */
  readonly getHeaders?: () => Record<string, string> | Promise<Record<string, string>>;
  readonly credentials?: RequestCredentials;
}

export class ApiClient extends Context.Service<ApiClient, HttpApiClient.ForApi<typeof Api>>()(
  "practice-roll/ApiClient",
) {
  static readonly layer = (options: ApiClientOptions) =>
    Layer.effect(
      ApiClient,
      HttpApiClient.make(Api, {
        transformClient: (client) =>
          client.pipe(
            HttpClient.mapRequest(HttpClientRequest.prependUrl(options.baseUrl)),
            HttpClient.mapRequestEffect((request) =>
              Effect.promise(async () =>
                HttpClientRequest.setHeaders(request, (await options.getHeaders?.()) ?? {}),
              ),
            ),
            HttpClient.retryTransient({ schedule: Schedule.exponential(100), times: 3 }),
          ),
      }),
    ).pipe(
      Layer.provide(FetchHttpClient.layer),
      Layer.provide(
        Layer.succeed(FetchHttpClient.RequestInit, {
          credentials: options.credentials ?? "include",
        }),
      ),
    );
}

export type ApiClientShape = HttpApiClient.ForApi<typeof Api>;
