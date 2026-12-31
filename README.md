# Zemaroll

A free stem splitter for musicians. Add a song and it comes apart into vocals, guitar, piano, bass, drums and everything else. Mute your part, slow it down, change the key, loop the hard bit and play along, or download the parts.

**Use it at [zemaroll.tinkerloft.app](https://zemaroll.tinkerloft.app).** There's no account and nothing to install.

![The parts of a song, each with its own waveform, volume, solo and mute](docs/images/parts.png)

- **Two places to split.** Online takes about two minutes, with a daily limit. On a computer with a graphics card, a recent Chrome or Edge can do it there instead, with no limit, and the song never leaves the machine.
- **Horns and plucked strings** as parts of their own, a 30-second passage at a time (online only).
- **Practice tools:** solo, mute, volume, loop, 50% and 75% speed at the same pitch, and up to six semitones up or down.
- **Downloads** as M4A or WAV, one part or all of them.
- **Notes** of each part on a piano roll. A computer reads them and often gets them wrong.

Songs and parts are kept in your browser. Known gaps are listed in [docs/product.md](docs/product.md).

## Licence

The code is [MIT](LICENSE). The models aren't ours, and their terms are stricter:

- **DeFormer** (Meta), used for the 30-second close split, is CC BY-NC 4.0: non-commercial only. `apps/engine/practice_roll/deformer_speed.py` rewrites parts of it, so treat that file the same way.
- **BS-RoFormer-SW**, used for whole songs, has no stated licence and nobody has said who trained it. Its weights aren't in this repo; the apps download them from Hugging Face.

So this site carries no payments or ads, and anything you run with these models shouldn't either.

The in-browser splitter is the worker from [Stemyla](https://github.com/lloydmeta/stemyla) by Lloyd Chan ([MIT](apps/web/src/lib/splitter/LICENSE-MIT)).

## The repo

`practice-roll` is the project's old name, still used for packages, containers and the Hugging Face Space. It was built from the Tinkerloft starter.

| Path              | What                                                                                                                                            |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/engine`     | Python service that splits songs and reads notes. Runs on a laptop or as a Hugging Face ZeroGPU Space. See its [README](apps/engine/README.md). |
| `apps/api`        | Effect 4 HTTP API on Node 24 (runs TypeScript directly, no build). Better Auth, Polar, Resend, OpenRouter, R2, Sentry, Axiom.                   |
| `apps/web`        | SvelteKit 3, built to static files. shadcn-svelte, Tailwind 4, Paraglide, Sentry.                                                               |
| `apps/mobile`     | Expo SDK 58 with Expo Router, Uniwind, React Native Reusables, Paraglide, PostHog, Sentry.                                                      |
| `packages/domain` | The API contract (`HttpApi` + schemas) and a typed client that web and mobile share.                                                            |
| `packages/db`     | Drizzle schema, migrations, and a PGlite test database.                                                                                         |
| `packages/i18n`   | Paraglide messages (English only), compiled separately for web and mobile.                                                                      |
| `packages/tokens` | Design tokens in `tokens.json`, built into `web.css` (shadcn variables) and `native.css` (Uniwind themes).                                      |
| `packages/config` | Shared tsconfig.                                                                                                                                |

`web` and `engine` are the product so far. `api`, `mobile`, `domain` and `db` are the starter's, renamed and otherwise untouched, for when there are accounts.

## Setup

Needs Bun 1.5, Node 24, [uv](https://docs.astral.sh/uv/) and ffmpeg.

```sh
bun install
cp apps/web/.env.example apps/web/.env
bun run dev --filter @practice-roll/web --filter @practice-roll/engine
```

Web runs on http://localhost:5173 and the engine on http://127.0.0.1:7860. The first quick split downloads a 700 MB model and the first close split a 600 MB one.

The API and mobile app aren't used yet. To run them, copy their `.env.example` files, set `DATABASE_URL` and `BETTER_AUTH_SECRET`, and run `bun run --filter @practice-roll/db db:migrate`.

## Commands

| Command                           | Does                                                                      |
| --------------------------------- | ------------------------------------------------------------------------- |
| `bun check`                       | Typecheck every package (svelte-check for web, `bun check` elsewhere)     |
| `bun run test`                    | `bun test` in each package. API tests run against PGlite, so no Docker    |
| `bun run build`                   | Build web into `apps/web/build`                                           |
| `bun lint`                        | Lint with type-aware rules (config in `.oxlintrc.json` and `bunfig.toml`) |
| `bun fmt`                         | Format everything, `.svelte` files included (config in `bunfig.toml`)     |
| `bun run knip` / `bun run sherif` | Unused code and dependencies / monorepo consistency                       |

Lefthook formats and lints staged files on commit and runs sherif on push.

## Changing things

- **API endpoint:** add it to a group in `packages/domain/src/Api.ts`, handle it in `apps/api/src/http/`, and call it from web or mobile with `api((client) => client.<group>.<endpoint>(...))`.
- **Database:** edit `packages/db/src/schema/app.ts`, then run `bun run --filter @practice-roll/db db:generate`. Better Auth owns `schema/auth.ts`; after changing auth plugins, regenerate it with `bun run --filter @practice-roll/api auth:schema`.
- **UI components:** in `apps/web`, run `bunx shadcn-svelte@latest add <component>`; in `apps/mobile`, run `bunx @react-native-reusables/cli@latest add <component>`.
- **Translations:** edit `packages/i18n/messages/*.json`. Each app compiles them on `check` and on install (mobile) or in the Vite plugin (web).
- **Theme:** edit `packages/tokens/tokens.json` and run `bun run --filter @practice-roll/tokens tokens`.

## Deploying

- **Web:** https://zemaroll.tinkerloft.app. Push to `main` to update it. `practice-roll-web-deploy.timer` on `hostinger-apps` checks every minute, builds the `Dockerfile` and starts the new container, going back to the old one if it isn't healthy. A commit that fails is skipped until the next push; read why on the server with `journalctl -u practice-roll-web-deploy -n 50`. The box runs its own copies of `deploy/{compose.yaml,deploy}` in `/opt/stack/apps/practice-roll-web` and of the units in `/etc/systemd/system`, so copy them over after changing them. The engine it uses is `PUBLIC_ENGINE_URL` in the `Dockerfile`.
- **Engine:** see its [README](apps/engine/README.md).
- **API:** any host with Node 24 and Postgres: `bun install --production --filter @practice-roll/api` and then `node apps/api/src/main.ts`. Put web and API on subdomains of the same site (`app.example.com` and `api.example.com`) so Better Auth's cookies are first-party, and set `WEB_ORIGINS` and `BETTER_AUTH_URL` to match.
- **Mobile:** EAS Build and EAS Update. Set `EXPO_PUBLIC_*` in EAS environment variables.
- **Polar webhooks:** point them at `<api>/api/auth/polar/webhooks` and set `POLAR_WEBHOOK_SECRET`.
- **Visits and splits:** the site's Caddy logs one line for each, with no address or cookie. `deploy/counts` adds them up. `zemaroll-counts.timer` copies the lines off the server every two minutes, because a deploy clears its log.

## Credits

- Demo song in `apps/web/src/lib/assets/demo`: "Long Stroll" by Kevin MacLeod (incompetech.com), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), shortened and split into parts.
- Piano notes in `apps/web/src/lib/assets/piano`: Salamander Grand Piano by Alexander Holm, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), shortened. The file names are MIDI note numbers.

See [docs/decisions.md](docs/decisions.md) for why the stack looks like this.
