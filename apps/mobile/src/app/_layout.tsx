import "../global.css";

import * as Sentry from "@sentry/react-native";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { PostHogProvider } from "posthog-react-native";
import type { ReactNode } from "react";
import { env } from "@/lib/env";
import { initLocale } from "@/lib/i18n";

initLocale();

if (env.sentryDsn) {
  Sentry.init({ dsn: env.sentryDsn, tracesSampleRate: 0.1 });
}

function Analytics({ children }: { children: ReactNode }) {
  if (!env.posthogKey) return children;
  return (
    <PostHogProvider projectToken={env.posthogKey} options={{ host: env.posthogHost }}>
      {children}
    </PostHogProvider>
  );
}

function RootLayout() {
  return (
    <Analytics>
      <Stack screenOptions={{ headerShown: false }} />
      <StatusBar style="auto" />
    </Analytics>
  );
}

export default Sentry.wrap(RootLayout);
