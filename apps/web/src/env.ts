import { defineEnvVars } from "@sveltejs/kit/env";

const optional = (value: string | undefined) => (value ? value : undefined);

export const variables = defineEnvVars({
  PUBLIC_ENGINE_URL: {
    public: true,
    description: "The splitting engine: a local address or a Hugging Face Space (owner/name)",
    schema: (value) => value || "http://127.0.0.1:7860",
  },
  PUBLIC_POSTHOG_KEY: { public: true, schema: optional },
  PUBLIC_POSTHOG_HOST: { public: true, schema: (value) => value || "https://us.i.posthog.com" },
  PUBLIC_SENTRY_DSN: { public: true, schema: optional },
});
