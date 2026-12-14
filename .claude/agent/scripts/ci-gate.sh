#!/usr/bin/env bash
# Deterministic CI gate for the agent pipeline: the same checks as .github/workflows/ci.yml,
# plus automatic fixes, a migration round-trip and the forbidden-path guard.
#
# Usage: ci-gate.sh
# Writes .agent/run/ci-report.md (with a route per failure: coder or qa) and logs to .agent/run/ci-logs/.
# On a clean guard it checkpoints the working tree with `git add -A` (auto-fixes included).
# Exit 0 = pass, 1 = fail.
set -uo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$(git rev-parse --show-toplevel)" || exit 1
# shellcheck source=lib.sh
source "$SCRIPT_DIR/lib.sh"

export CI=true FORCE_COLOR=0 NO_COLOR=1

LOG_TAIL_LINES=80
ensure_run_dir
logs="$AGENT_RUN_DIR/ci-logs"
report="$AGENT_RUN_DIR/ci-report.md"
jest_json="$AGENT_RUN_DIR/jest.json"
rm -rf "$logs"
mkdir -p "$logs"

# Each failure: "step|route|log file". Route tells the orchestrator which agent fixes it.
failures=()
auto_fixed=()
notes=()

run_step() {
  local name="$1"
  shift
  "$@" >"$logs/$name.log" 2>&1
}

# 1. Build
build_ok=true
if ! run_step build npm run build; then
  build_ok=false
  failures+=("build|coder|build.log")
fi

# 2. Prettier: fix automatically, report only what stays broken.
if ! run_step format npm run format:check; then
  run_step format-write npm run format:write
  if run_step format npm run format:check; then
    auto_fixed+=("prettier (format:write)")
  else
    failures+=("format|coder|format.log")
  fi
fi

# 3. ESLint: --fix first, the rest goes to coder.
if ! run_step lint npm run lint:check; then
  run_step lint-fix npm run lint
  if run_step lint npm run lint:check; then
    auto_fixed+=("eslint --fix")
  else
    failures+=("lint|coder|lint.log")
  fi
fi

# 4. Unit tests with the coverage gate. Failing tests go to coder, a coverage miss goes to qa.
if $build_ok; then
  rm -f "$jest_json"
  if ! run_step tests npm run test:cov -- --json --outputFile="$jest_json"; then
    failed_count="$(node -e '
      const fs = require("fs");
      const path = require("path");
      const file = path.resolve(process.argv[1]);
      if (!fs.existsSync(file)) { console.log(-1); process.exit(0); }
      const result = JSON.parse(fs.readFileSync(file, "utf8"));
      const lines = [];
      for (const suite of result.testResults ?? []) {
        if (suite.status !== "failed") continue;
        const failedTests = (suite.assertionResults ?? []).filter((t) => t.status === "failed");
        lines.push(`## ${path.relative(process.cwd(), suite.name)}`);
        if (failedTests.length === 0) lines.push((suite.message ?? "").slice(0, 2000));
        for (const test of failedTests) {
          lines.push(`- ${test.fullName}`);
          lines.push((test.failureMessages ?? []).join("\n").slice(0, 1500));
        }
        lines.push("");
      }
      fs.writeFileSync(process.argv[2], lines.join("\n"));
      console.log((result.numFailedTests ?? 0) + (result.numRuntimeErrorTestSuites ?? 0));
    ' "$jest_json" "$logs/failing-tests.log")"
    if [[ "$failed_count" == "0" ]]; then
      failures+=("coverage|qa|tests.log")
    elif [[ "$failed_count" == "-1" ]]; then
      failures+=("tests|coder|tests.log")
    else
      failures+=("tests|coder|failing-tests.log")
    fi
  fi
else
  notes+=("unit tests skipped: the build failed")
fi

# 5. Migration round-trip for migrations added on this branch: run -> revert each -> run.
mapfile -t new_migrations < <(new_migration_files)
if [[ ${#new_migrations[@]} -gt 0 ]]; then
  if [[ -f "$AGENT_RUN_DIR/db-unavailable" || -z "${DATABASE_URL:-}" ]]; then
    notes+=("migration round-trip skipped: no database in this run (${#new_migrations[@]} new migration(s))")
  else
    migration_ok=true
    run_step migrations npm run migration:run || migration_ok=false
    if $migration_ok; then
      for _ in "${new_migrations[@]}"; do
        if ! npm run migration:revert >>"$logs/migrations.log" 2>&1; then
          migration_ok=false
          break
        fi
      done
    fi
    if $migration_ok; then
      npm run migration:run >>"$logs/migrations.log" 2>&1 || migration_ok=false
    fi
    if ! $migration_ok; then
      failures+=("migrations|coder|migrations.log")
    fi
  fi
fi

# 6. Forbidden paths and already-applied migrations.
guard_ok=true
if ! bash "$SCRIPT_DIR/diff-guard.sh" --scope any >"$logs/guard.log" 2>&1; then
  guard_ok=false
  failures+=("guard|coder|guard.log")
fi

# Checkpoint the accepted state (including auto-fixes) unless the guard found forbidden changes.
if $guard_ok; then
  git add -A
fi

status="pass"
[[ ${#failures[@]} -gt 0 ]] && status="fail"
routes="$(printf '%s\n' "${failures[@]}" | cut -d'|' -f2 | sort -u | paste -sd, -)"

{
  echo "# CI gate: ${status^^}"
  echo
  if [[ ${#auto_fixed[@]} -gt 0 ]]; then
    echo "Auto-fixed: ${auto_fixed[*]}"
    echo
  fi
  for note in "${notes[@]}"; do
    echo "> $note"
  done
  [[ ${#notes[@]} -gt 0 ]] && echo
  if [[ "$status" == "fail" ]]; then
    echo "| step | route | log |"
    echo "| --- | --- | --- |"
    for failure in "${failures[@]}"; do
      IFS='|' read -r step route log <<<"$failure"
      echo "| $step | $route | \`$logs/$log\` |"
    done
    for failure in "${failures[@]}"; do
      IFS='|' read -r step route log <<<"$failure"
      echo
      echo "## $step (route: $route)"
      echo
      echo '```'
      tail -n "$LOG_TAIL_LINES" "$logs/$log" 2>/dev/null
      echo '```'
    done
  fi
} >"$report"

head -n 20 "$report"
echo "CI_GATE_STATUS=$status"
echo "CI_GATE_ROUTES=${routes:-none}"
echo "CI_GATE_REPORT=$report"
[[ "$status" == "pass" ]]
