# Security policy

## Reporting a vulnerability

Please **don't open a public issue** for security problems.

Report privately through GitHub: **Security → Report a vulnerability** on this repository ([direct link](https://github.com/Haseeb-Akram928/saans/security/advisories/new)).

Include what you found, how to reproduce it, and what impact you think it has. You'll get a reply within 7 days. Once a fix ships, you'll be credited in the release notes unless you'd rather not be.

## Supported versions

Only the latest release and `main` receive fixes.

## Scope

In scope: the API (`apps/api`), the web app (`apps/web`), the core library, the Docker image and the CI/CD workflows.

Out of scope: the accuracy of upstream air-quality data (open a normal issue for that), and third-party services such as Open-Meteo, OpenStreetMap tiles and GitHub.

## What we do

- CodeQL scans every PR and runs weekly.
- Dependabot keeps npm packages, GitHub Actions and the Docker base image up to date.
- The API is read-only, has no user accounts and stores no personal data.
- The container runs as an unprivileged user.
