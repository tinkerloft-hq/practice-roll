import { PUBLIC_API_URL } from "$app/env/public";
import { createAuthClient } from "better-auth/svelte";

export const authClient = createAuthClient({ baseURL: PUBLIC_API_URL });
