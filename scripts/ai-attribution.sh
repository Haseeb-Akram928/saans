# Shared definition of "AI attribution" in commit messages.
# Sourced by .githooks/commit-msg and scripts/check-commit-messages.sh.
#
# POSIX extended regex, matched against the LOWERCASED message line by line.
# Use [.] instead of \. so the pattern survives `awk -v` unchanged.
AI_ATTRIBUTION_PATTERN='co-authored-by:.*(claude|anthropic)|generated (with|by) .*claude|^claude-session:|noreply@anthropic[.]com|claude[.]ai/code'
