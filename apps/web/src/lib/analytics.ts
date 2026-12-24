import { PUBLIC_POSTHOG_HOST, PUBLIC_POSTHOG_KEY } from "$app/env/public";
import { posthog } from "posthog-js";

export const initAnalytics = () => {
  if (!PUBLIC_POSTHOG_KEY) return;
  posthog.init(PUBLIC_POSTHOG_KEY, {
    api_host: PUBLIC_POSTHOG_HOST,
    capture_exceptions: false,
    person_profiles: "identified_only",
  });
};

export const identify = (user: { id: string; email: string }) => {
  if (PUBLIC_POSTHOG_KEY) posthog.identify(user.id, { email: user.email });
};

export const resetAnalytics = () => {
  if (PUBLIC_POSTHOG_KEY) posthog.reset();
};
