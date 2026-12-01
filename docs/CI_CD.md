# CI/CD pipeline

Every change goes through the same path: **pull request → CI → merge → CI on main → CD**. Releases are cut by pushing a version tag.

```mermaid
flowchart TB
  subgraph PR["Pull request"]
    direction LR
    C1[Commit messages<br/>no AI attribution]
    C2[Typecheck · test · build]
    C3[Docker build +<br/>container smoke test]
    C4[CodeQL]
  end

  subgraph Main["Push to main"]
    M1[CI again on the merge result]
  end

  subgraph CD["CD (only after CI on main is green)"]
    D1[Publish API image<br/>ghcr.io/…/saans-api:sha-…, :latest]
    D2[Deploy web<br/>GitHub Pages]
    D3[Deploy API<br/>Fly.io]
    D4[Smoke test /health]
  end

  subgraph Release["Tag vX.Y.Z"]
    R1[Full CI] --> R2[Image :X.Y.Z, :X.Y] --> R3[GitHub Release<br/>with generated notes]
  end

  PR -->|merge| Main
  Main -->|workflow_run: success| CD
  D1 --> D3 --> D4
```

## Workflows

| File | Trigger | What it does |
| --- | --- | --- |
| [`ci.yml`](../.github/workflows/ci.yml) | PR, push to `main`, manual, called by release | Commit-message check, typecheck, tests, builds, Docker image build and smoke test |
| [`cd.yml`](../.github/workflows/cd.yml) | CI finished on `main` with success, or manual | Publishes the API image, deploys web and API (each deploy is opt-in) |
| [`release.yml`](../.github/workflows/release.yml) | Tag `v*.*.*` | Runs CI, publishes a versioned image, creates a GitHub Release |
| [`codeql.yml`](../.github/workflows/codeql.yml) | PR, push to `main`, weekly | Static security analysis of TypeScript |
| [`dependabot.yml`](../.github/dependabot.yml) | Weekly / monthly | Grouped PRs for npm, GitHub Actions and Docker base image updates |

### CI jobs (`ci.yml`)

| Job | Fails when |
| --- | --- |
| **Commit messages** | Any new commit (or the PR description) contains `Co-Authored-By: Claude…`, "Generated with Claude Code", `Claude-Session:` or similar. Uses [`scripts/check-commit-messages.sh`](../scripts/check-commit-messages.sh) |
| **Typecheck, test & build** | Any TypeScript error, failing test or broken build. Uploads `apps/web/dist` as an artifact |
| **Docker image** | The image doesn't build, or the container doesn't answer `GET /health` within 30 seconds |

All jobs run in parallel. In-progress runs for the same PR are cancelled when you push again.

### CD jobs (`cd.yml`)

CD never runs on unverified code: it is triggered by `workflow_run` only when CI on `main` **succeeded**, and it checks out exactly the commit CI tested.

| Job | Runs when | Result |
| --- | --- | --- |
| **Publish API image** | Always | `ghcr.io/haseeb-akram928/saans-api:sha-<commit>` and `:latest` |
| **Deploy web** | Repo variable `API_URL` is set | Web app built with that API URL, deployed to GitHub Pages |
| **Deploy API** | Repo variable `FLY_APP` is set | `flyctl deploy` of the same commit, then a `/health` check |

Deploy jobs are skipped, not failed, until you configure them, so the pipeline is green from day one. Setup steps are in [DEPLOYMENT.md](DEPLOYMENT.md).

## Configuration

| Name | Kind | Used by | Purpose |
| --- | --- | --- | --- |
| `GITHUB_TOKEN` | automatic | CD, release | Push images to GHCR, deploy Pages, create releases |
| `API_URL` | variable | CD (web, API smoke test) | Public API base URL, e.g. `https://saans-api.fly.dev` |
| `FLY_APP` | variable | CD (API) | Fly.io app name |
| `FLY_API_TOKEN` | **secret** | CD (API) | Deploy token from `fly tokens create deploy` |

Set them under **Settings → Secrets and variables → Actions**.

## Recommended branch protection

Under **Settings → Branches → Add rule** for `main`:

- Require a pull request before merging
- Require status checks: `Commit messages`, `Typecheck, test & build`, `Docker image`
- Require branches to be up to date before merging
- Do not allow force pushes

## Local equivalents

```bash
npm run typecheck && npm test && npm run build   # quality job
npm run check:commits                            # commit-message job (vs origin/main)
docker build -f apps/api/Dockerfile -t saans-api . && docker run --rm -p 8787:8787 saans-api
```

## Rollback

- **API:** `fly releases --app <app>` then `fly deploy --app <app> --image ghcr.io/haseeb-akram928/saans-api:sha-<good commit>`. Every main commit has an image.
- **Web:** re-run the CD workflow for a good commit (Actions → CD → Run workflow), or revert the bad commit on `main`.
- **Data:** the SQLite file lives on a Fly volume; take snapshots before risky migrations (`fly volumes snapshots create`).

## Cutting a release

```bash
git switch main && git pull
# update CHANGELOG.md, bump "version" in package.json, commit via PR
git tag v0.2.0
git push origin v0.2.0
```

The release workflow publishes `saans-api:0.2.0` and `:0.2`, and creates a GitHub Release with notes generated from merged PR titles.
