import { expoClient } from "@better-auth/expo/client";
import { createAuthClient } from "better-auth/react";
import * as SecureStore from "expo-secure-store";
import { env } from "./env";

export const authClient = createAuthClient({
  baseURL: env.apiUrl,
  plugins: [expoClient({ scheme: "starter", storagePrefix: "starter", storage: SecureStore })],
});
