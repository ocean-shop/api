#!/usr/bin/env bash
# Finalize an agent run (runs in GitHub Actions after Claude, no LLM): final guard, PR, labels.
#
# Env:
#   ISSUE_NUMBER, GITHUB_REPOSITORY, GH_TOKEN   required (GH_TOKEN = workflow token, used for labels/comments)
#   BRANCH             branch Claude worked on (claude-code-action output branch_name)
#   APP_TOKEN          Claude GitHub App token (action output github_token); tried first for opening the PR.
#                      claude-code-action revokes it when its step ends, so it usually fails here and the
#                      workflow token is used. That needs the repo/org setting "Allow GitHub Actions to
#                      create and approve pull requests" (Settings → Actions → General → Workflow permissions).
#   CLAUDE_CONCLUSION  action output conclusion
# Reads from the orchestrator: .agent/run/result.json ({"status","title","reason"}) and .agent/run/pr-body.md
set -uo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$(git rev-parse --show-toplevel)" || exit 1
# shellcheck source=lib.sh
source "$SCRIPT_DIR/lib.sh"

: "${ISSUE_NUMBER:?ISSUE_NUMBER is required}"
: "${GITHUB_REPOSITORY:?GITHUB_REPOSITORY is required}"
: "${GH_TOKEN:?GH_TOKEN is required}"
BRANCH="${BRANCH:-}"
APP_TOKEN="${APP_TOKEN:-}"

ensure_run_dir
result_file="$AGENT_RUN_DIR/result.json"
body_file="$AGENT_RUN_DIR/pr-body.md"
final_body="$AGENT_RUN_DIR/pr-body.final.md"

status="$(json_field "$result_file" status)"
title="$(json_field "$result_file" title)"
reason="$(json_field "$result_file" reason)"

if [[ "$status" != "done" && "$status" != "blocked" ]]; then
  status="blocked"
  reason="${reason:-Оркестратор не записав результат (conclusion: ${CLAUDE_CONCLUSION:-unknown}). Ймовірно, вичерпано ліміт ходів або часу.}"
fi

comment() {
  gh issue comment "$ISSUE_NUMBER" --repo "$GITHUB_REPOSITORY" --body-file - >/dev/null <<<"$1" || true
}

set_final_label() {
  gh issue edit "$ISSUE_NUMBER" --repo "$GITHUB_REPOSITORY" \
    --remove-label "$LABEL_TRIGGER,$LABEL_IN_PROGRESS" \
    --add-label "$1" >/dev/null || true
}

# 1. Is there a pushed branch with commits?
git fetch --quiet origin "$AGENT_BASE_BRANCH" || true
if [[ -z "$BRANCH" ]] || ! git fetch --quiet origin "+refs/heads/$BRANCH:refs/remotes/origin/$BRANCH" 2>/dev/null; then
  comment "🤖 Агент завершив роботу без запушеної гілки, PR не створено.

**Причина:** ${reason:-невідома}"
  set_final_label "$LABEL_BLOCKED"
  exit 0
fi

ahead="$(git rev-list --count "origin/$AGENT_BASE_BRANCH..origin/$BRANCH" 2>/dev/null || echo 0)"
if [[ "$ahead" == "0" ]]; then
  comment "🤖 Агент не зробив жодного коміту в \`$BRANCH\`, PR не створено.

**Причина:** ${reason:-невідома}"
  set_final_label "$LABEL_BLOCKED"
  exit 0
fi

# 2. Last line of defence: forbidden paths in what was actually pushed.
if ! bash "$SCRIPT_DIR/diff-guard.sh" --range "origin/$AGENT_BASE_BRANCH...origin/$BRANCH" >/dev/null 2>&1; then
  status="blocked"
  reason="Фінальна перевірка знайшла зміни в заборонених файлах. Деталі нижче."
  guard_details="$(cat "$AGENT_RUN_DIR/guard-report.md" 2>/dev/null)"
fi

# 3. PR body: the orchestrator's text plus deterministic footer.
if [[ -z "$title" ]]; then
  issue_title="$(gh issue view "$ISSUE_NUMBER" --repo "$GITHUB_REPOSITORY" --json title --jq .title 2>/dev/null)"
  title="feat: ${issue_title:-Resolve issue #$ISSUE_NUMBER}"
fi

{
  if [[ "$status" == "blocked" ]]; then
    echo "> ⚠️ **Агент зупинився, PR відкрито як draft.** ${reason}"
    echo
  fi
  if [[ -s "$body_file" ]]; then
    cat "$body_file"
  else
    echo "Опис від оркестратора відсутній. Див. коментар агента в issue #$ISSUE_NUMBER."
  fi
  if [[ -n "${guard_details:-}" ]]; then
    echo
    echo "$guard_details"
  fi
  echo
  if [[ "$status" == "done" ]]; then
    echo "Closes #$ISSUE_NUMBER"
  else
    echo "Refs #$ISSUE_NUMBER"
  fi
  echo
  echo "🤖 Generated with [Claude Code](https://claude.com/claude-code)"
} >"$final_body"

# 4. Open the PR (or reuse an existing one). The App token makes claude[bot] the author.
existing_pr="$(gh pr list --repo "$GITHUB_REPOSITORY" --head "$BRANCH" --state open --json url --jq '.[0].url' 2>/dev/null)"

create_pr() {
  local token="$1"
  local draft_flag=()
  [[ "$status" == "blocked" ]] && draft_flag=(--draft)
  GH_TOKEN="$token" gh pr create --repo "$GITHUB_REPOSITORY" \
    --base "$AGENT_BASE_BRANCH" --head "$BRANCH" \
    --title "$title" --body-file "$final_body" "${draft_flag[@]}"
}

if [[ -n "$existing_pr" ]]; then
  pr_url="$existing_pr"
  gh pr edit "$pr_url" --repo "$GITHUB_REPOSITORY" --body-file "$final_body" >/dev/null || true
else
  pr_url=""
  if [[ -n "$APP_TOKEN" ]]; then
    pr_url="$(create_pr "$APP_TOKEN" 2>"$AGENT_RUN_DIR/pr-create-app.err")" || pr_url=""
  fi
  if [[ -z "$pr_url" ]]; then
    pr_url="$(create_pr "$GH_TOKEN" 2>"$AGENT_RUN_DIR/pr-create.err")" || pr_url=""
  fi
fi

if [[ -z "$pr_url" ]]; then
  # Show why: the errors would otherwise stay hidden in .agent/run/*.err.
  pr_errors=""
  for err_file in "$AGENT_RUN_DIR/pr-create-app.err" "$AGENT_RUN_DIR/pr-create.err"; do
    [[ -s "$err_file" ]] || continue
    echo "::group::$(basename "$err_file")"
    cat "$err_file"
    echo "::endgroup::"
    echo "::error title=PR not created ($(basename "$err_file"))::$(tail -n 1 "$err_file")"
    pr_errors+="- \`$(basename "$err_file")\`: $(tail -n 1 "$err_file")"$'\n'
  done

  comment "🤖 Агент запушив гілку \`$BRANCH\`, але не зміг відкрити PR. Відкрийте його вручну.

**Статус агента:** $status${reason:+ — $reason}
${pr_errors:+
**Помилки \`gh pr create\`:**
$pr_errors}"
  set_final_label "$LABEL_BLOCKED"
  exit 1
fi

if [[ "$status" == "done" ]]; then
  comment "🤖 Готово: $pr_url"
  set_final_label "$LABEL_DONE"
else
  comment "🤖 Агент зупинився, відкрито draft PR: $pr_url

**Причина:** $reason"
  set_final_label "$LABEL_BLOCKED"
fi
