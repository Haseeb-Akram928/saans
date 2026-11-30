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
- **Improve the Urdu.** All UI text is in [`apps/web/src/i18n.ts`](apps/web/src/i18n.ts) and the health advice is in [`packages/core/src/categories.ts`](packages/core/src/categories.ts). Native speakers are very welcome to review it.
- **Pick an issue** labelled `good first issue`.

## Adding a data source

1. Create `apps/api/src/sources/<name>.ts` that implements `AirQualitySource` from [`sources/types.ts`](apps/api/src/sources/types.ts).
2. Normalise everything to hourly UTC observations in µg/m³. Drop forecasts and obviously broken values.
3. Accept `fetchImpl` and `now` as options so tests never hit the network. See `open-meteo.ts` and its tests.
4. Document the source's licence and limitations in the README table.

## Pull requests

- Keep each PR focused on one change.
- Add or update tests for any logic change. AQI maths changes must cite the EPA source.
- Run `npm test` and `npm run typecheck` before pushing. CI runs both.
- Use clear commit messages, e.g. `feat(api): add OpenAQ source` or `fix(web): RTL alignment in city list`.

## Code of conduct

Be kind and assume good intent. Harassment of any kind is not tolerated.
