# Stack decisions

Recorded December 2026. Revisit an entry when its reason stops holding.

**Template, not a shared platform.** Each project copies this repo and owns its copy. Nothing ties projects together after the copy.

**SvelteKit for web, Expo for mobile, no shared UI.** TanStack Start would let web and mobile share React components, but React Native and DOM components still diverge enough that the sharing is partial. What they do share is the API contract, the client, translations and design tokens, all in `packages/`.

**Effect API on Postgres instead of Convex.** Convex's Sentry and Axiom integrations need a paid plan. An Effect API exports OpenTelemetry to Axiom and reports errors to Sentry on free tiers, keeps the data in a plain Postgres database, and runs on any VPS. The cost: realtime and offline sync aren't built in.

**No sync engine yet.** Add one per project when it needs offline-first or live data. PowerSync (offline-first, Postgres) was the front-runner, then Electric with TanStack DB.

**Better Auth.** Self-hosted, stores users in the same Postgres, and has first-party plugins for Expo and Polar. WorkOS remains an option for a project that needs enterprise SSO.

**Polar for payments.** Merchant of record, so it handles sales tax and VAT. It runs through the Better Auth plugin, which links checkouts to users and keeps an `entitlement` row per subscription in sync through webhooks.

**Drizzle over Effect SQL.** Drizzle has the schema, migrations, Better Auth adapter and studio in one tool. The `Database` service wraps it so handlers stay in Effect.

**Node 24 runs the API's TypeScript directly.** No bundler or build step for the server. Type stripping means no enums or parameter properties in API code.

**Bun for installs, linting, formatting, type checks and tests.** One tool replaces pnpm, oxlint with tsgolint, oxfmt, Prettier, tsc and Vitest, and each step got several times faster (type checks about 20×). `bun lint` reads the oxlint config, and `bun fmt` formats `.svelte` files natively. Node still runs the API. Turborepo stays for cached task runs, and knip and sherif for checks Bun doesn't have.

**What Bun doesn't cover yet.** `bun check` can't type `.svelte` files, so svelte-check stays for web. Bun's lint, format and check have no language server, so editors keep their own TypeScript. `bun test` reads Vitest-style tests but not Vitest's config, and the `vitest` package stays installed for its types. `packages/domain` runs its tests with `CI=false` because Bun 1.5 throws when `@effect/vitest` touches `it.only` while `CI` is set.

**TypeScript 6 for the editor and svelte-check.** svelte-check and Expo don't support TypeScript 7 yet. `bun check` and `bun lint` already check like TypeScript 7.1.
