import { Context, Effect, Layer, Option, Redacted } from "effect";
import { Database } from "../Database.ts";
import { Env, redactedOrUndefined } from "../Env.ts";
import { Email } from "../services/Email.ts";
import { type Auth, createAuth } from "./config.ts";

export class BetterAuth extends Context.Service<BetterAuth, Auth>()("practice-roll/BetterAuth") {
  static readonly layer = Layer.effect(
    BetterAuth,
    Effect.gen(function* () {
      const env = yield* Env;
      const { client } = yield* Database;
      const email = yield* Email;
      const webOrigin = env.webOrigins[0] ?? env.authUrl;
      return createAuth({
        db: client,
        secret: Redacted.value(env.authSecret),
        baseURL: env.authUrl,
        trustedOrigins: [...env.webOrigins, env.mobileScheme],
        sendEmail: (message) => Effect.runPromise(email.send(message)),
        polar: Option.match(env.polarAccessToken, {
          onNone: () => undefined,
          onSome: (token) => ({
            accessToken: Redacted.value(token),
            webhookSecret: redactedOrUndefined(env.polarWebhookSecret),
            server: env.polarServer,
            proProductId: Option.getOrUndefined(env.polarProProductId),
            successUrl: `${webOrigin}/billing/success?checkout_id={CHECKOUT_ID}`,
          }),
        }),
      });
    }),
  );
}
