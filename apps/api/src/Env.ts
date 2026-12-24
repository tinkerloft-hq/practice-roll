import { Config, Context, Layer, Option, Redacted } from "effect";

const optionalRedacted = (name: string) => Config.option(Config.Redacted(name));
const optionalString = (name: string) => Config.option(Config.String(name));

const EnvConfig = Config.all({
  port: Config.Port("PORT").pipe(Config.withDefault(3000)),
  databaseUrl: Config.Redacted("DATABASE_URL"),
  authSecret: Config.Redacted("BETTER_AUTH_SECRET"),
  authUrl: Config.String("BETTER_AUTH_URL").pipe(Config.withDefault("http://localhost:3000")),
  webOrigins: Config.String("WEB_ORIGINS").pipe(
    Config.withDefault("http://localhost:5173"),
    Config.map((value) =>
      value
        .split(",")
        .map((origin) => origin.trim())
        .filter(Boolean),
    ),
  ),
  mobileScheme: Config.String("MOBILE_SCHEME").pipe(Config.withDefault("practice-roll://")),
  emailFrom: Config.String("EMAIL_FROM").pipe(
    Config.withDefault("Practice Roll <hello@example.com>"),
  ),
  resendApiKey: optionalRedacted("RESEND_API_KEY"),
  polarAccessToken: optionalRedacted("POLAR_ACCESS_TOKEN"),
  polarWebhookSecret: optionalRedacted("POLAR_WEBHOOK_SECRET"),
  polarServer: Config.Literals(["sandbox", "production"], "POLAR_SERVER").pipe(
    Config.withDefault("sandbox"),
  ),
  polarProProductId: optionalString("POLAR_PRO_PRODUCT_ID"),
  openRouterApiKey: optionalRedacted("OPENROUTER_API_KEY"),
  r2AccountId: optionalString("R2_ACCOUNT_ID"),
  r2AccessKeyId: optionalString("R2_ACCESS_KEY_ID"),
  r2SecretAccessKey: optionalRedacted("R2_SECRET_ACCESS_KEY"),
  r2Bucket: optionalString("R2_BUCKET"),
  sentryDsn: optionalString("SENTRY_DSN"),
  axiomToken: optionalRedacted("AXIOM_TOKEN"),
  axiomDataset: optionalString("AXIOM_DATASET"),
  environment: Config.String("APP_ENV").pipe(Config.withDefault("development")),
});

export type EnvShape = Config.Success<typeof EnvConfig>;

export class Env extends Context.Service<Env, EnvShape>()("practice-roll/Env") {
  static readonly layer = Layer.effect(Env, EnvConfig);
}

export const redactedOrUndefined = (value: Option.Option<Redacted.Redacted>) =>
  Option.getOrUndefined(Option.map(value, Redacted.value));
