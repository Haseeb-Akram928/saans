# Deployment

Saans deploys as two pieces:

| Piece | What | Recommended host | Why |
| --- | --- | --- | --- |
| API | Node 24 container + SQLite file on a persistent disk | **Fly.io** with a volume | Always-on process (ingest timer), persistent disk, region near Pakistan |
| Web | Static files | **GitHub Pages** | Free, deploys from Actions, no extra account |

Any Docker host with a persistent volume works for the API (Railway, Render, a VPS). Any static host works for the web app (Vercel, Netlify, Cloudflare Pages).

## Environment variables (API)

| Variable | Default | Notes |
| --- | --- | --- |
| `PORT` | `8787` | Most hosts set this for you |
| `HOST` | `0.0.0.0` | |
| `DB_PATH` | `./data/saans.db` (`/data/saans.db` in Docker) | Must be on a persistent disk in production |
| `INGEST_INTERVAL_MINUTES` | `30` | Minimum 5 |
| `OPENAQ_API_KEY` | not set | [Free key](https://explore.openaq.org/register) for ground stations. They are skipped without it. Keep it secret |

For local development, copy `apps/api/.env.example` to `apps/api/.env`. `npm run dev` and `npm run ingest` load it. In production, set real environment variables.

The web app reads `VITE_API_URL` (API base URL) and `VITE_BASE` (path prefix, e.g. `/saans/` on GitHub Pages) **at build time**.

## Run with Docker locally

```bash
docker build -f apps/api/Dockerfile -t saans-api .
docker run --rm -p 8787:8787 -v saans-data:/data saans-api
curl localhost:8787/health
```

The image runs as the unprivileged `node` user and keeps its database in the `/data` volume.

## API on Fly.io

One-time setup, run from the repository root:

```bash
# 1. Install flyctl and sign in: https://fly.io/docs/flyctl/install/
fly auth login

# 2. Create the app (pick a unique name and put it in fly.toml)
fly apps create saans-api

# 3. Create a 1 GB volume in the same region as fly.toml
fly volumes create saans_data --region bom --size 1 --app saans-api

# 4. First deploy
fly deploy --app saans-api

# 5. Check it
curl https://saans-api.fly.dev/health
```

To turn on ground stations, add your OpenAQ key as a secret:

```bash
fly secrets set OPENAQ_API_KEY=your-key --app saans-api
```

Then let CD take over:

```bash
fly tokens create deploy --app saans-api   # copy the token
```

In GitHub, under **Settings → Secrets and variables → Actions**:

- Secret `FLY_API_TOKEN` = the token
- Variable `FLY_APP` = `saans-api`
- Variable `API_URL` = `https://saans-api.fly.dev`

Every green commit on `main` now deploys the API.

> The API must stay running for ingestion to work, so `fly.toml` disables auto-stop and keeps one machine running. That fits Fly's smallest machine size.

## Web on GitHub Pages

1. **Settings → Pages → Build and deployment → Source: GitHub Actions.**
2. Make sure the `API_URL` variable is set (see above).
3. Push to `main`, or run **Actions → CD → Run workflow**.

The site will be at `https://haseeb-akram928.github.io/saans/`. The workflow sets `VITE_BASE=/saans/` automatically.

## Backups

SQLite lives in one file, so backups are simple:

- **Fly volume snapshots:** taken daily by default. Create one manually with `fly volumes snapshots create <volume-id>`.
- **Copy the file:** `fly ssh sftp get /data/saans.db ./saans-backup.db --app saans-api`.

## Updating

Merge to `main`. CD publishes a new image and deploys it. To pin or roll back, see [CI_CD.md → Rollback](CI_CD.md#rollback).

## Troubleshooting

| Symptom | Check |
| --- | --- |
| `/health` shows `lastIngestAt: null` | Logs (`fly logs`): can the machine reach `air-quality-api.open-meteo.com`? |
| `/health` shows `lastStationIngestAt: null` | The first run takes 3–4 minutes. After that: is `OPENAQ_API_KEY` set? Logs say `skipping ground stations` without it, and `401` if the key is wrong |
| Web shows "Could not load air quality data" | Is `VITE_API_URL` correct in the build? Open `<API_URL>/v1/latest` in a browser |
| Data resets after every deploy | `DB_PATH` isn't on the volume, or the volume isn't mounted at `/data` |
| Pages shows a blank page | `VITE_BASE` must match the repo name, e.g. `/saans/` |
