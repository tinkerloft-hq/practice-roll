import { defineEnvVars } from "@sveltejs/kit/env";

const optional = (value: string | undefined) => (value ? value : undefined);

export const variables = defineEnvVars({
  PUBLIC_API_URL: {
    public: true,
    description: "Base URL of the Effect API (Better Auth is mounted at /api/auth)",
    schema: (value) => value || "http://localhost:3000",
  },
  PUBLIC_POSTHOG_KEY: { public: true, schema: optional },
  PUBLIC_POSTHOG_HOST: { public: true, schema: (value) => value || "https://us.i.posthog.com" },
  PUBLIC_SENTRY_DSN: { public: true, schema: optional },
});
