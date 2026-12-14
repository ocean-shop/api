#!/usr/bin/env bash
# Decides which conditional reviewers must run, from paths and added or removed lines of the branch diff.
# Removed lines count too: dropping a guard, a role check or throttling is a security change.
#
# Usage: classify-diff.sh
# Output:
#   SECURITY_REVIEW=true|false
#   DB_REVIEW=true|false
#   followed by the reasons, one per line.
set -uo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$(git rev-parse --show-toplevel)" || exit 1
# shellcheck source=lib.sh
source "$SCRIPT_DIR/lib.sh"

# Added or removed lines that make a change security-relevant even outside the security paths.
SECURITY_CODE_PATTERN='\.query\(|createQueryBuilder|process\.env|@Public\(|@Roles\(|@UseGuards\(|Throttle|\.cookie\(|bcrypt|[Jj]wt|enableCors|ValidationPipe|password|secret|token|otp|fetch\(|child_process|eval\('

security_reasons=()
db_reasons=()

is_security_path() {
  case "$1" in
    src/*/guards/* | src/*/decorators/* | src/*/dto/*) return 0 ;;
    # Controllers carry the route guards and roles: a new route without them adds no matching line.
    src/*.controller.ts) return 0 ;;
    src/modules/user/* | src/*auth* | src/*access* | src/*cookie*) return 0 ;;
    src/main.ts | src/app.module.ts | src/core/config/*) return 0 ;;
    .env.example | package.json | package-lock.json) return 0 ;;
  esac
  return 1
}

is_db_path() {
  case "$1" in
    src/*/entities/* | src/core/db/*) return 0 ;;
  esac
  return 1
}

merge_base="$(git merge-base "$AGENT_BASE_REF" HEAD 2>/dev/null || echo "$AGENT_BASE_REF")"

# The file's diff against the merge base, working tree included. An untracked file counts as all added;
# a deleted file shows up as all removed.
file_diff() {
  local file="$1"
  git diff -U0 "$merge_base" -- "$file" 2>/dev/null
  if [[ -f "$file" ]] && ! git ls-files --error-unmatch -- "$file" >/dev/null 2>&1; then
    sed 's/^/+/' "$file"
  fi
}

# Comma-separated security patterns found on the diff lines (stdin) that start with the given sign: + or -.
security_matches() {
  local sign="$1"
  grep -E "^[$sign]" | grep -vE '^(\+\+\+|---) (a/|b/|/dev/null)' |
    grep -oiE "$SECURITY_CODE_PATTERN" | sort -u | paste -sd, -
}

while read -r file; do
  [[ -z "$file" ]] && continue
  if is_security_path "$file"; then
    security_reasons+=("security: path \`$file\`")
  elif [[ "$file" == *.ts ]]; then
    diff="$(file_diff "$file")"
    added="$(security_matches '+' <<<"$diff")"
    removed="$(security_matches '-' <<<"$diff")"
    changes=()
    [[ -n "$added" ]] && changes+=("adds $added")
    [[ -n "$removed" ]] && changes+=("removes $removed")
    if [[ ${#changes[@]} -gt 0 ]]; then
      security_reasons+=("security: \`$file\` $(printf '%s; ' "${changes[@]}" | sed 's/; $//')")
    fi
  fi
  if is_db_path "$file"; then
    db_reasons+=("db: path \`$file\`")
  fi
done <<<"$(all_changed_files)"

echo "SECURITY_REVIEW=$([[ ${#security_reasons[@]} -gt 0 ]] && echo true || echo false)"
echo "DB_REVIEW=$([[ ${#db_reasons[@]} -gt 0 ]] && echo true || echo false)"
printf '%s\n' "${security_reasons[@]}" "${db_reasons[@]}" | sed '/^$/d'
