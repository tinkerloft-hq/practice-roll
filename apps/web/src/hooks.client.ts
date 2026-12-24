import { PUBLIC_SENTRY_DSN } from "$app/env/public";
import * as Sentry from "@sentry/sveltekit";

if (PUBLIC_SENTRY_DSN) {
  Sentry.init({ dsn: PUBLIC_SENTRY_DSN, tracesSampleRate: 0.1 });
}

export const handleError = Sentry.handleErrorWithSentry();
