# Contributing to Saans

Thanks for helping make Pakistan's air-quality data easier to find and use. 🌫️→🌤️

## Getting set up

```bash
npm install
npm run dev      # API on :8787, web on :5173
npm test         # run before every PR
npm run typecheck
```

Node.js 24 or newer is required.

## Easy ways to help

- **Add a city.** Append it to [`apps/api/src/cities.ts`](apps/api/src/cities.ts) with its Urdu name and approximate centre coordinates.
- **Name a sensor in Urdu.** Most ground stations only have an English name. Add Urdu ones to `STATION_NAMES_UR` in [`apps/api/src/stations.ts`](apps/api/src/stations.ts).
- **Improve the Urdu.** All UI text is in [`apps/web/src/i18n.ts`](apps/web/src/i18n.ts) and the health advice is in [`packages/core/src/categories.ts`](packages/core/src/categories.ts). Native speakers are very welcome to review it.
- **Pick an issue** labelled `good first issue`.

## Adding a data source

1. Create `apps/api/src/sources/<name>.ts` that implements `AirQualitySource` from [`sources/types.ts`](apps/api/src/sources/types.ts). For ground sensors, implement `StationSource` and see `openaq.ts`.
2. Normalise everything to hourly UTC observations in µg/m³. Drop forecasts and obviously broken values.
3. Accept `fetchImpl` and `now` as options so tests never hit the network. See `open-meteo.ts` and its tests.
4. Document the source's licence and limitations in the README table.

## Pull requests

- Keep each PR focused on one change.
- Add or update tests for any logic change. AQI maths changes must cite the EPA source.
- Run `npm test` and `npm run typecheck` before pushing. CI runs both.
- Use [Conventional Commits](https://www.conventionalcommits.org/), e.g. `feat(api): add OpenAQ source` or `fix(web): RTL alignment in city list`.
- Fill in the pull request template. CI must be green before merge (see [docs/CI_CD.md](docs/CI_CD.md)).

## Commit messages and AI tools

You're welcome to use AI coding tools, but **commits and PRs must not carry AI attribution**: no `Co-Authored-By: Claude …`, no "Generated with Claude Code" lines, no `Claude-Session:` trailers. You are the author of what you submit.

- `npm install` sets `core.hooksPath=.githooks`, and the `commit-msg` hook strips those lines automatically.
- CI's **Commit messages** job fails if any slip through. Fix with `git commit --amend` or an interactive rebase.
- Agents read [CLAUDE.md](CLAUDE.md), which contains the same rule.

## Code of conduct

Be kind and assume good intent. Harassment of any kind is not tolerated.
