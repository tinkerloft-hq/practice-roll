# Agent notes

Start with README.md. This file covers what agents tend to get wrong here.

## Versions are newer than your training data

Effect 4, SvelteKit 3, Svelte 5, Expo SDK 58, Tailwind 4, Bun 1.5, TypeScript 6. Check the installed source before writing code from memory.

- **Bun:** installs, `bun lint`, `bun fmt`, `bun check` and `bun test`. Node 24 still runs the API. Tests import from `vitest`, but Bun runs them, so Vitest config files and Vitest-only features don't apply; the `vitest` package is installed only for its types. `bun build` is Bun's bundler, so run package scripts with `bun run build`, `bun run test`.

- **Effect 4:** read `node_modules/effect/AGENTS.md` and `node_modules/effect/ai-docs/` (from `apps/api`). HTTP lives in `effect/http` and `effect/http-api`; services are `Context.Service<Self, Shape>()("id")`; errors are `Schema.TaggedError`. Effect 3 names (`Effect.Tag`, `@effect/platform`, `Schema.TaggedError` without `()`) don't exist.
- **Svelte/SvelteKit:** use the Svelte MCP server (`.mcp.json`) to look up docs and run its autofixer on every `.svelte` file you touch. Kit config lives inside `sveltekit({...})` in `vite.config.ts`. Public env goes through `src/env.ts` and is read with `$app/env/public`. `#lib/...` imports need `.js` extensions.
- **Expo:** use the Expo MCP server. Mobile styling is Uniwind (Tailwind 4 classes on RN components), not NativeWind.

## Conventions

- The API contract lives in `packages/domain`; web and mobile only talk to the API through `ApiClient` there. Don't hand-write fetch calls to `/v1`.
- Request payload schemas are `Schema.Struct` so clients can pass plain objects. Responses and errors are classes.
- API code imports workspace files with `.ts` extensions; Node runs them directly.
- Optional integrations degrade when their keys are missing (log, 503, or no-op). Keep it that way so `bun run dev` works with only `DATABASE_URL` and `BETTER_AUTH_SECRET`.
- Generated, don't edit: `packages/db/src/schema/auth.ts`, `packages/db/migrations/`, `**/paraglide/`, `apps/web/worker-configuration.d.ts`, `packages/tokens/{web,native}.css`.
- Add dependency versions to the catalog in the root `package.json` (`workspaces.catalog`) and reference them as `catalog:`. In `apps/mobile`, use `bunx expo install` for Expo-managed packages instead.

## Checking work

Run the narrowest check that covers the change: `bun run --filter <pkg> check` / `test`, then `bun lint`. The API tests boot the full HTTP stack against PGlite, so they are the quickest way to verify an endpoint end to end.
