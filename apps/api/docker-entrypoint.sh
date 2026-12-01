#!/bin/sh
# Mounted volumes (Docker, Fly.io) are often owned by root. Fix ownership of the
# data directory, then drop to the unprivileged "node" user to run the API.
set -e

data_dir="$(dirname "${DB_PATH:-/data/saans.db}")"

if [ "$(id -u)" = "0" ]; then
  mkdir -p "$data_dir"
  chown -R node:node "$data_dir"
  exec su-exec node "$@"
fi

exec "$@"
