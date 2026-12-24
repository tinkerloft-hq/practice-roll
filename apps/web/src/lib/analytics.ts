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
