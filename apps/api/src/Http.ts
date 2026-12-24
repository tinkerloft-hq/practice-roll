import { Api } from "@practice-roll/domain";
import { Effect, Layer } from "effect";
import { HttpEffect, HttpRouter } from "effect/http";
import { HttpApiBuilder, HttpApiScalar } from "effect/http-api";
import { BetterAuth } from "./auth/BetterAuth.ts";
import { Env } from "./Env.ts";
import { AuthenticationLive } from "./http/Authentication.ts";
import { AiHandlers, MeHandlers, SystemHandlers, UploadsHandlers } from "./http/Misc.ts";
import { NotesHandlers } from "./http/Notes.ts";
import { SentryMiddleware } from "./Observability.ts";

const ApiRoutes = HttpApiBuilder.layer(Api, { openapiPath: "/v1/openapi.json" }).pipe(
  Layer.provide([SystemHandlers, MeHandlers, NotesHandlers, AiHandlers, UploadsHandlers]),
  Layer.provide(AuthenticationLive),
);

const AuthRoutes = Layer.unwrap(
  Effect.gen(function* () {
    const auth = yield* BetterAuth;
    return HttpRouter.add("*", "/api/auth/*", HttpEffect.fromWebHandler(auth.handler));
  }),
);

const Cors = Layer.unwrap(
  Effect.gen(function* () {
    const env = yield* Env;
    return HttpRouter.cors({ allowedOrigins: env.webOrigins, credentials: true });
  }),
);

export const HttpLive = Layer.mergeAll(
  ApiRoutes,
  AuthRoutes,
  HttpApiScalar.layer(Api, { path: "/docs" }),
  Cors,
  SentryMiddleware,
);
