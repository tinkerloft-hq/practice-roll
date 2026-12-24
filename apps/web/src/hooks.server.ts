import { PUBLIC_SENTRY_DSN } from "$app/env/public";
import { initCloudflareSentryHandle, sentryHandle } from "@sentry/sveltekit";
import type { Handle } from "@sveltejs/kit/hooks";
import { sequence } from "@sveltejs/kit/hooks";
import { getTextDirection } from "#lib/paraglide/runtime.js";
import { paraglideMiddleware } from "#lib/paraglide/server.js";

const handleParaglide: Handle = ({ event, resolve }) =>
  paraglideMiddleware(event.request, ({ request, locale }) =>
    resolve(
      { ...event, request },
      {
        transformPageChunk: ({ html }) =>
          html
            .replace("%paraglide.lang%", locale)
            .replace("%paraglide.dir%", getTextDirection(locale)),
      },
    ),
  );

export const handle = PUBLIC_SENTRY_DSN
  ? sequence(
      initCloudflareSentryHandle({ dsn: PUBLIC_SENTRY_DSN }),
      sentryHandle(),
      handleParaglide,
    )
  : handleParaglide;
