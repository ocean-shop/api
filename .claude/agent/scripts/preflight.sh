#!/usr/bin/env bash
# Preflight for an `agent`-labelled issue (runs in GitHub Actions before Claude, no LLM).
#
# Env: ISSUE_NUMBER, GITHUB_REPOSITORY, GH_TOKEN, GITHUB_OUTPUT
# Output (GITHUB_OUTPUT): skip=true|false
#   skip=true when an open agent PR for this issue already exists: continue that work with @claude in the PR.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$(git rev-parse --show-toplevel)"
# shellcheck source=lib.sh
source "$SCRIPT_DIR/lib.sh"

: "${ISSUE_NUMBER:?ISSUE_NUMBER is required}"
: "${GITHUB_REPOSITORY:?GITHUB_REPOSITORY is required}"
: "${GH_TOKEN:?GH_TOKEN is required}"
: "${GITHUB_OUTPUT:?GITHUB_OUTPUT is required}"

ensure_run_dir

# Labels used as the pipeline state machine. --force keeps existing ones and updates them.
gh label create "$LABEL_IN_PROGRESS" --repo "$GITHUB_REPOSITORY" --color FBCA04 --description "Agent is working on this issue" --force >/dev/null
gh label create "$LABEL_DONE" --repo "$GITHUB_REPOSITORY" --color 0E8A16 --description "Agent opened a ready PR" --force >/dev/null
gh label create "$LABEL_BLOCKED" --repo "$GITHUB_REPOSITORY" --color D93F0B --description "Agent stopped: see the draft PR or the comment" --force >/dev/null

existing_pr="$(
  gh pr list --repo "$GITHUB_REPOSITORY" --state open --limit 200 --json headRefName,url \
    --jq ".[] | select(.headRefName | startswith(\"${AGENT_BRANCH_PREFIX}${ISSUE_NUMBER}-\")) | .url" | head -n 1
)"

if [[ -n "$existing_pr" ]]; then
  gh issue comment "$ISSUE_NUMBER" --repo "$GITHUB_REPOSITORY" --body-file - >/dev/null <<EOF
🤖 Для цієї задачі вже є відкритий PR агента: $existing_pr

Новий запуск пропущено, щоб не дублювати роботу. Допрацювати його можна коментарем з \`@claude\` у PR. Щоб почати з нуля, закрийте PR і знову поставте мітку \`$LABEL_TRIGGER\`.
EOF
  gh issue edit "$ISSUE_NUMBER" --repo "$GITHUB_REPOSITORY" --remove-label "$LABEL_TRIGGER" >/dev/null || true
  echo "skip=true" >>"$GITHUB_OUTPUT"
  exit 0
fi

gh issue edit "$ISSUE_NUMBER" --repo "$GITHUB_REPOSITORY" \
  --add-label "$LABEL_IN_PROGRESS" \
  --remove-label "$LABEL_DONE,$LABEL_BLOCKED" >/dev/null

date +%s >"$AGENT_RUN_DIR/started-at"
echo "skip=false" >>"$GITHUB_OUTPUT"
