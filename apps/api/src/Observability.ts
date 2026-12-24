import * as Sentry from "@sentry/node";
import { Cause, Effect, Layer, Option, Redacted } from "effect";
import { FetchHttpClient, HttpRouter } from "effect/http";
import { Otlp } from "effect/observability";
import { Env } from "./Env.ts";

// Axiom accepts OTLP directly, so Effect's built-in exporter ships traces and
// logs without the OpenTelemetry SDK.
export const AxiomLayer = Layer.unwrap(
  Effect.gen(function* () {
    const env = yield* Env;
    const config = Option.all({ token: env.axiomToken, dataset: env.axiomDataset });
    if (Option.isNone(config)) return Layer.empty;
    return Otlp.layerJson({
      baseUrl: "https://api.axiom.co",
      headers: {
        Authorization: `Bearer ${Redacted.value(config.value.token)}`,
        "X-Axiom-Dataset": config.value.dataset,
      },
      resource: {
        serviceName: "practice-roll-api",
        attributes: { "deployment.environment": env.environment },
      },
    }).pipe(Layer.provide(FetchHttpClient.layer));
  }),
);

export const SentryMiddleware = Layer.unwrap(
  Effect.gen(function* () {
    const env = yield* Env;
    if (Option.isNone(env.sentryDsn)) return Layer.empty;
    Sentry.init({
      dsn: env.sentryDsn.value,
      environment: env.environment,
      dataCollection: { cookies: false, httpBodies: [] },
    });
    return HttpRouter.middleware(
      (httpEffect) =>
        Effect.tapCause(httpEffect, (cause) =>
          Cause.hasDies(cause)
            ? Effect.sync(() => Sentry.captureException(Cause.squash(cause)))
            : Effect.void,
        ),
      { global: true },
    );
  }),
);
