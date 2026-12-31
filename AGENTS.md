# Agent notes

Start with README.md. This file covers what agents tend to get wrong here.

## Versions are newer than your training data

Effect 4, SvelteKit 3, Svelte 5, Expo SDK 58, Tailwind 4, Bun 1.5, TypeScript 6. Check the installed source before writing code from memory.

- **Bun:** installs, `bun lint`, `bun fmt`, `bun check` and `bun test`. Node 24 still runs the API. Tests import from `vitest`, but Bun runs them, so Vitest config files and Vitest-only features don't apply; the `vitest` package is installed only for its types. `bun build` is Bun's bundler, so run package scripts with `bun run build`, `bun run test`.

- **Effect 4:** read `node_modules/effect/AGENTS.md` and `node_modules/effect/ai-docs/` (from `apps/api`). HTTP lives in `effect/http` and `effect/http-api`; services are `Context.Service<Self, Shape>()("id")`; errors are `Schema.TaggedError`. Effect 3 names (`Effect.Tag`, `@effect/platform`, `Schema.TaggedError` without `()`) don't exist.
- **Svelte/SvelteKit:** use the Svelte MCP server (`.mcp.json`) to look up docs and run its autofixer on every `.svelte` file you touch. Kit config lives inside `sveltekit({...})` in `vite.config.ts`. Public env goes through `src/env.ts` and is read with `$app/env/public`. `#lib/...` imports need `.js` extensions.
- **Expo:** use the Expo MCP server. Mobile styling is Uniwind (Tailwind 4 classes on RN components), not NativeWind.

## Engine and web

- `apps/web` talks to `apps/engine` directly from the browser, not through the API. That way each visitor spends their own Hugging Face GPU allowance, and no server of ours holds anyone's songs. Songs, parts and notes live in IndexedDB (`src/lib/store.ts`).
- Songs can also be split in the browser (`src/lib/device.ts`). `src/lib/splitter/` is a generated build of someone else's worker: don't edit it, see its README. Both ways must return the same `SongSplit`.
- Visits are counted with `count("name")` (`src/lib/count.ts`), which only reaches our own server. Never add a song's name, a file name or anything about the person.
- The engine is stateless. `practice_roll/jobs.py` is what the app asks for; `split.py` is the only file that knows which models are used.
- A section is cut from the original upload by the engine, never by the browser: ffmpeg and browsers disagree by a few milliseconds on where an MP3 starts.
- Check splitter or note changes with `bench/score.py` before believing them. Listening to one clip has misled us before.
- The five-note scales are Ethiopian (kiñit). The audience is worldwide, so don't build anything that assumes them.
- DeFormer is CC BY-NC: no payments, ads or paid tiers while the engine uses it.
- `apps/web` is prerendered and has no server, so server routes, form actions and `+page.server.ts` loads that depend on the request won't work.

## Conventions

- The API contract lives in `packages/domain`; web and mobile only talk to the API through `ApiClient` there. Don't hand-write fetch calls to `/v1`.
- Request payload schemas are `Schema.Struct` so clients can pass plain objects. Responses and errors are classes.
- API code imports workspace files with `.ts` extensions; Node runs them directly.
- Optional integrations degrade when their keys are missing (log, 503, or no-op). Keep it that way so `bun run dev` works with only `DATABASE_URL` and `BETTER_AUTH_SECRET`.
- Generated, don't edit: `packages/db/src/schema/auth.ts`, `packages/db/migrations/`, `**/paraglide/`, `packages/tokens/{web,native}.css`.
- Add dependency versions to the catalog in the root `package.json` (`workspaces.catalog`) and reference them as `catalog:`. In `apps/mobile`, use `bunx expo install` for Expo-managed packages instead.

## Checking work

Run the narrowest check that covers the change: `bun run --filter <pkg> check` / `test`, then `bun lint`. The API tests boot the full HTTP stack against PGlite, so they are the quickest way to verify an endpoint end to end.
