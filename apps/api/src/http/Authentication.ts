import {
  Authentication,
  CurrentUser,
  SessionUser,
  Unauthorized,
  UserId,
} from "@practice-roll/domain";
import { Effect, Layer } from "effect";
import { HttpServerRequest } from "effect/http";
import { BetterAuth } from "../auth/BetterAuth.ts";

export const AuthenticationLive = Layer.effect(
  Authentication,
  Effect.gen(function* () {
    const auth = yield* BetterAuth;
    return Authentication.of(
      Effect.fn("Authentication")(function* (httpEffect) {
        const request = yield* HttpServerRequest.HttpServerRequest;
        const session = yield* Effect.tryPromise(() =>
          auth.api.getSession({ headers: new Headers(request.headers) }),
        ).pipe(Effect.orElseSucceed(() => null));
        if (!session) {
          return yield* new Unauthorized({ message: "Sign in to continue" });
        }
        const user = new SessionUser({
          id: UserId.make(session.user.id),
          email: session.user.email,
          name: session.user.name,
        });
        return yield* Effect.provideService(httpEffect, CurrentUser, user);
      }),
    );
  }),
);
