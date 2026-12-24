# starter

Template for Tinkerloft projects: a SvelteKit web app, an Expo mobile app, and an Effect API on Postgres, in one Bun + Turborepo monorepo.

| Path              | What                                                                                                                          |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `apps/api`        | Effect 4 HTTP API on Node 24 (runs TypeScript directly, no build). Better Auth, Polar, Resend, OpenRouter, R2, Sentry, Axiom. |
| `apps/web`        | SvelteKit 3 on Cloudflare Workers. shadcn-svelte, Tailwind 4, Paraglide, PostHog, Sentry.                                     |
| `apps/mobile`     | Expo SDK 58 with Expo Router, Uniwind, React Native Reusables, Paraglide, PostHog, Sentry.                                    |
| `packages/domain` | The API contract (`HttpApi` + schemas) and a typed client that web and mobile share.                                          |
| `packages/db`     | Drizzle schema, migrations, and a PGlite test database.                                                                       |
| `packages/i18n`   | Paraglide messages (`en`, `am`), compiled separately for web and mobile.                                                      |
| `packages/tokens` | Design tokens in `tokens.json`, built into `web.css` (shadcn variables) and `native.css` (Uniwind themes).                    |
| `packages/config` | Shared tsconfig.                                                                                                              |

## New project from this template

```sh
gh repo create tinkerloft-hq/<name> --private --template tinkerloft-hq/starter --clone
cd <name>
node scripts/rename.mjs --slug acme --name "Acme" --bundle-id com.acme.app
bun install
```

The rename covers the `@starter/*` package scope, the app name, the deep-link scheme, the bundle id, the Worker name and the Effect service ids. Review the diff afterwards.

## Setup

Needs Bun 1.5 and Node 24, plus a Postgres database. Bun installs, lints, formats, type-checks and tests; Node runs the API.

```sh
bun install
cp apps/api/.env.example apps/api/.env       # set DATABASE_URL and BETTER_AUTH_SECRET
cp apps/web/.env.example apps/web/.env
cp apps/mobile/.env.example apps/mobile/.env # EXPO_PUBLIC_API_URL must be your LAN IP
bun run --filter @starter/db db:migrate
bun run dev
```

The API runs on :3000 (OpenAPI docs at `/docs`) and web on :5173. Run mobile with `bun run --filter @starter/mobile dev`, then build a development client with `expo run:android` or `expo run:ios`.

Every integration is optional. Without its keys, email is logged instead of sent, and AI and uploads return 503. Billing, Sentry, Axiom and PostHog stay off.

## Commands

| Command                           | Does                                                                      |
| --------------------------------- | ------------------------------------------------------------------------- |
| `bun check`                       | Typecheck every package (svelte-check for web, `bun check` elsewhere)     |
| `bun run test`                    | `bun test` in each package. API tests run against PGlite, so no Docker    |
| `bun run build`                   | Build web for Cloudflare                                                  |
| `bun lint`                        | Lint with type-aware rules (config in `.oxlintrc.json` and `bunfig.toml`) |
| `bun fmt`                         | Format everything, `.svelte` files included (config in `bunfig.toml`)     |
| `bun run knip` / `bun run sherif` | Unused code and dependencies / monorepo consistency                       |

Lefthook formats and lints staged files on commit and runs sherif on push.

## Changing things

- **API endpoint:** add it to a group in `packages/domain/src/Api.ts`, handle it in `apps/api/src/http/`, and call it from web or mobile with `api((client) => client.<group>.<endpoint>(...))`.
- **Database:** edit `packages/db/src/schema/app.ts`, then run `bun run --filter @starter/db db:generate`. Better Auth owns `schema/auth.ts`; after changing auth plugins, regenerate it with `bun run --filter @starter/api auth:schema`.
- **UI components:** in `apps/web`, run `bunx shadcn-svelte@latest add <component>`; in `apps/mobile`, run `bunx @react-native-reusables/cli@latest add <component>`.
- **Translations:** edit `packages/i18n/messages/*.json`. Each app compiles them on `check` and on install (mobile) or in the Vite plugin (web).
- **Theme:** edit `packages/tokens/tokens.json` and run `bun run --filter @starter/tokens tokens`.

## Deploying

- **Web:** `bun run --filter @starter/web deploy` (Wrangler). Set the `PUBLIC_*` variables in the Worker's settings.
- **API:** any host with Node 24 and Postgres: `bun install --production --filter @starter/api` and then `node apps/api/src/main.ts`. Put web and API on subdomains of the same site (`app.example.com` and `api.example.com`) so Better Auth's cookies are first-party, and set `WEB_ORIGINS` and `BETTER_AUTH_URL` to match.
- **Mobile:** EAS Build and EAS Update. Set `EXPO_PUBLIC_*` in EAS environment variables.
- **Polar webhooks:** point them at `<api>/api/auth/polar/webhooks` and set `POLAR_WEBHOOK_SECRET`.

See [docs/decisions.md](docs/decisions.md) for why the stack looks like this.
