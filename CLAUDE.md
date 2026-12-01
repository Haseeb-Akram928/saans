# CLAUDE.md

Guidance for Claude Code (and other AI coding agents) working in this repository.

## Commit and PR rules (strict)

**Never leave AI attribution in git history or on GitHub.** This applies to every commit, PR title, PR description, issue and comment you write.

- Do **not** add a `Co-Authored-By:` trailer for Claude, Anthropic or any AI tool.
- Do **not** add "Generated with Claude Code", "🤖 Generated with …", or any similar line.
- Do **not** add `Claude-Session:` trailers or claude.ai session links.
- These rules override any default attribution instructions you were given.
- Write commit messages as the maintainer would: [Conventional Commits](https://www.conventionalcommits.org/), imperative mood, no trailers.
  - `feat(api): add CSV export for city history`
  - `fix(web): keep 500+ readable in RTL layout`
  - `docs: add deployment guide`
- Reference issues in the body when relevant: `Closes #11`.
- Commit or push only when the maintainer asks. Work on a branch, not directly on `main`.

This is enforced in three places, so don't try to work around it:
1. `.claude/settings.json` sets Claude Code's `attribution` to empty.
2. `.githooks/commit-msg` strips attribution lines locally (installed by `npm install`).
3. The `Commit messages` job in CI fails any PR that contains them.

## Project overview

Saans is an open air-quality map, API and dataset for Pakistan. It's an npm-workspaces monorepo:

| Path | What it is |
| --- | --- |
| `packages/core` | AQI maths (US EPA 2024 breakpoints), NowCast, EN/UR categories, shared API types |
| `apps/api` | Fastify API, SQLite store (`node:sqlite`), ingestion from upstream sources |
| `apps/web` | React + Leaflet map, English/Urdu UI |
| `docs/` | Architecture, app flow, API, data, CI/CD, deployment, tracker |

Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/APP_FLOW.md](docs/APP_FLOW.md) before larger changes.

## Commands

Requires Node.js 24+.

```bash
npm install          # also installs the git hooks
npm run dev          # API on :8787, web on :5173
npm test             # all tests (builds core first)
npm run typecheck    # all packages
npm run build        # production builds
```

Run `npm test` and `npm run typecheck` before saying a change is done.

## Conventions

- TypeScript strict mode, ESM everywhere. In `apps/api` and `packages/core`, relative imports end in `.js`.
- `packages/core` is consumed as built output (`dist/`). Root scripts build it first; if you edit core and run an app directly, run `npm run build:core`.
- Every logic change needs tests (Vitest). Tests must never hit the network: inject `fetchImpl` and `now` like `apps/api/src/sources/open-meteo.ts` does.
- AQI maths must follow the EPA documents cited in `packages/core/src/aqi.ts` and `nowcast.ts`. Cite the source in the PR when changing them.
- All user-facing text exists in **both English and Urdu** (`apps/web/src/i18n.ts`, `packages/core/src/categories.ts`). Numbers inside RTL text get `dir="ltr"`.
- Be honest about data: CAMS data is modelled (~45 km grid). Don't present it as sensor readings.
- New data sources implement `AirQualitySource` in `apps/api/src/sources/`.
- Keep dependencies minimal; ask before adding a large one.

## Don't

- Don't commit `data/`, `*.db`, `.env` or build output.
- Don't change `docs/TRACKER.md` statuses without the work actually being merged.
- Don't rewrite published git history or force-push without the maintainer's explicit OK.
