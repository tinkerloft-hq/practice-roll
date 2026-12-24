import { expo } from "@better-auth/expo";
import { checkout, polar, portal, webhooks } from "@polar-sh/better-auth";
import { createPolarCore } from "@polar-sh/sdk/2026-10";
import type { Database } from "@practice-roll/db";
import { schema } from "@practice-roll/db";
import { betterAuth, type BetterAuthPlugin } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { bearer } from "better-auth/plugins";
import { syncPolarSubscription, type PolarSubscription } from "./billing.ts";

export interface AuthOptions {
  readonly db: Database;
  readonly secret: string;
  readonly baseURL: string;
  readonly trustedOrigins: ReadonlyArray<string>;
  readonly sendEmail: (message: { to: string; subject: string; text: string }) => Promise<void>;
  readonly polar?:
    | {
        readonly accessToken: string;
        readonly webhookSecret: string | undefined;
        readonly server: "sandbox" | "production";
        readonly proProductId: string | undefined;
        readonly successUrl: string;
      }
    | undefined;
}

const polarPlugins = (
  db: Database,
  options: NonNullable<AuthOptions["polar"]>,
): BetterAuthPlugin[] => {
  const client = createPolarCore({ accessToken: options.accessToken, environment: options.server });
  const onSubscription = (payload: { data: PolarSubscription }) =>
    syncPolarSubscription(db, payload.data);
  return [
    polar({
      client,
      createCustomerOnSignUp: true,
      use: [
        checkout({
          products: options.proProductId ? [{ productId: options.proProductId, slug: "pro" }] : [],
          successUrl: options.successUrl,
          authenticatedUsersOnly: true,
        }),
        portal(),
        ...(options.webhookSecret
          ? [
              webhooks({
                secret: options.webhookSecret,
                onSubscriptionCreated: onSubscription,
                onSubscriptionUpdated: onSubscription,
                onSubscriptionActive: onSubscription,
                onSubscriptionCanceled: onSubscription,
                onSubscriptionRevoked: onSubscription,
              }),
            ]
          : []),
      ],
    }),
  ];
};

export const createAuth = (options: AuthOptions) =>
  betterAuth({
    baseURL: options.baseURL,
    secret: options.secret,
    trustedOrigins: [...options.trustedOrigins],
    database: drizzleAdapter(options.db, { provider: "pg", schema, usePlural: false }),
    emailAndPassword: {
      enabled: true,
      sendResetPassword: ({ user, url }) =>
        options.sendEmail({
          to: user.email,
          subject: "Reset your password",
          text: `Reset your password: ${url}`,
        }),
    },
    emailVerification: {
      sendOnSignUp: true,
      sendVerificationEmail: ({ user, url }) =>
        options.sendEmail({
          to: user.email,
          subject: "Verify your email",
          text: `Verify your email: ${url}`,
        }),
    },
    advanced: { database: { generateId: "uuid" } },
    plugins: [expo(), bearer(), ...(options.polar ? polarPlugins(options.db, options.polar) : [])],
  });

export type Auth = ReturnType<typeof createAuth>;
