#!/usr/bin/env bash
# Deterministic guard on what an agent changed.
#
# Usage:
#   diff-guard.sh [--scope any|spec-only|no-spec] [--stage] [--revert-on-fail]
#   diff-guard.sh --range origin/develop...origin/<branch>
#
#   --scope spec-only   unstaged changes must all be *.spec.ts (after qa)
#   --scope no-spec     unstaged changes must not touch *.spec.ts (after coder)
#   --stage             on success, checkpoint everything with `git add -A`
#   --revert-on-fail    restore the offending files to their last checkpoint
#   --range A...B       only check forbidden paths in a commit range (final check before the PR)
#
# Always checks forbidden paths and already-applied migrations.
# Exit 0 = clean, 1 = violations (details in .agent/run/guard-report.md).
set -uo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$(git rev-parse --show-toplevel)" || exit 1
# shellcheck source=lib.sh
source "$SCRIPT_DIR/lib.sh"

scope="any"
stage=false
revert=false
range=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    --scope) scope="$2"; shift 2 ;;
    --stage) stage=true; shift ;;
    --revert-on-fail) revert=true; shift ;;
    --range) range="$2"; shift 2 ;;
    *) echo "diff-guard: unknown argument $1" >&2; exit 2 ;;
  esac
done

case "$scope" in
  any | spec-only | no-spec) ;;
  *) echo "diff-guard: unknown scope $scope" >&2; exit 2 ;;
esac

ensure_run_dir
report="$AGENT_RUN_DIR/guard-report.md"
violations=()
offending=()

if [[ -n "$range" ]]; then
  files="$(range_files "$range")"
else
  files="$(all_changed_files)"
fi

while read -r file; do
  [[ -z "$file" ]] && continue
  if is_forbidden_path "$file"; then
    violations+=("forbidden path changed: \`$file\`")
    offending+=("$file")
  elif is_existing_migration "$file"; then
    violations+=("already-applied migration changed (add a new migration instead): \`$file\`")
    offending+=("$file")
  fi
done <<<"$files"

if [[ -z "$range" && "$scope" != "any" ]]; then
  while read -r file; do
    [[ -z "$file" ]] && continue
    case "$scope" in
      spec-only)
        if [[ "$file" != *.spec.ts ]]; then
          violations+=("qa may only change *.spec.ts: \`$file\`")
          offending+=("$file")
        fi
        ;;
      no-spec)
        if [[ "$file" == *.spec.ts ]]; then
          violations+=("coder must not change specs (return test-dispute instead): \`$file\`")
          offending+=("$file")
        fi
        ;;
    esac
  done <<<"$(unstaged_files)"
fi

# Restores one file to its checkpoint: the staged version if git knows it, otherwise removes it.
restore_file() {
  local file="$1"
  if git ls-files --error-unmatch -- "$file" >/dev/null 2>&1; then
    git checkout -- "$file" 2>/dev/null || true
  else
    rm -f -- "$file"
  fi
}

if [[ ${#violations[@]} -eq 0 ]]; then
  {
    echo "# Diff guard: PASS"
    echo
    echo "scope: \`$scope\`${range:+, range: \`$range\`}"
  } >"$report"
  if $stage; then
    git add -A
  fi
  echo "DIFF_GUARD_STATUS=pass"
  exit 0
fi

reverted=()
if $revert && [[ -z "$range" ]]; then
  for file in $(printf '%s\n' "${offending[@]}" | sort -u); do
    restore_file "$file"
    reverted+=("$file")
  done
fi

{
  echo "# Diff guard: FAIL"
  echo
  echo "scope: \`$scope\`${range:+, range: \`$range\`}"
  echo
  echo "## Violations"
  printf -- '- %s\n' "${violations[@]}"
  if [[ ${#reverted[@]} -gt 0 ]]; then
    echo
    echo "## Reverted to the last checkpoint"
    printf -- '- `%s`\n' "${reverted[@]}"
  fi
} >"$report"

cat "$report"
echo "DIFF_GUARD_STATUS=fail"
exit 1
