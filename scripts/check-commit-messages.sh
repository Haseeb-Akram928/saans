#!/bin/sh
# Fails when any commit in a range carries AI-tool attribution.
# Usage: scripts/check-commit-messages.sh <rev-range>
#   e.g. scripts/check-commit-messages.sh origin/main..HEAD
set -eu

. "$(dirname "$0")/ai-attribution.sh"

range="${1:?usage: check-commit-messages.sh <rev-range>}"
bad=0
count=0

for sha in $(git rev-list "$range"); do
  count=$((count + 1))
  if git log -1 --format=%B "$sha" | tr '[:upper:]' '[:lower:]' | grep -Eq "$AI_ATTRIBUTION_PATTERN"; then
    echo "::error::$(git log -1 --format='%h "%s"' "$sha") contains AI attribution. Reword it without Co-Authored-By/Generated-with lines."
    bad=1
  fi
done

if [ "$bad" -eq 0 ]; then
  echo "OK: no AI attribution in $count commit(s)."
fi
exit "$bad"
