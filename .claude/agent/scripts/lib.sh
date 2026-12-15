#!/usr/bin/env bash
# Shared helpers for the agent pipeline scripts. Source this file, don't execute it.

AGENT_RUN_DIR="${AGENT_RUN_DIR:-.agent/run}"
AGENT_BASE_REF="${AGENT_BASE_REF:-origin/develop}"
AGENT_BASE_BRANCH="${AGENT_BASE_BRANCH:-develop}"

LABEL_TRIGGER="agent"
LABEL_IN_PROGRESS="agent:in-progress"
LABEL_DONE="agent:done"
LABEL_BLOCKED="agent:blocked"

MIGRATIONS_DIR="src/core/db/migrations"
AGENT_BRANCH_PREFIX="claude/issue-"

ensure_run_dir() {
  mkdir -p "$AGENT_RUN_DIR"
}

# Every file this branch touches: committed since the merge base, staged, unstaged and untracked.
all_changed_files() {
  {
    git diff --name-only "$AGENT_BASE_REF"...HEAD 2>/dev/null || true
    git diff --name-only --cached
    git diff --name-only
    git ls-files --others --exclude-standard
  } | sed '/^$/d' | sort -u
}

# Changes made after the last checkpoint (`git add -A`): unstaged and untracked files.
# The pipeline stages accepted work, so this is exactly what the last agent changed.
unstaged_files() {
  {
    git diff --name-only
    git ls-files --others --exclude-standard
  } | sed '/^$/d' | sort -u
}

range_files() {
  git diff --name-only "$1"
}

# Paths no agent may change during an unattended run (see .claude/rules/security.md).
is_forbidden_path() {
  local file="$1"
  case "$file" in
    .env.example) return 1 ;;
    .env | .env.*) return 0 ;;
    .github/* | .claude/* | railway.json | package.json | package-lock.json) return 0 ;;
    dist/* | coverage/* | node_modules/*) return 0 ;;
  esac
  return 1
}

# A migration that already exists on the base branch: it may be applied somewhere, so it is immutable.
is_existing_migration() {
  local file="$1"
  [[ "$file" == "$MIGRATIONS_DIR"/* ]] || return 1
  git cat-file -e "$AGENT_BASE_REF:$file" 2>/dev/null
}

# Migrations added on this branch (absent on the base branch and present on disk).
new_migration_files() {
  all_changed_files | while read -r file; do
    [[ "$file" == "$MIGRATIONS_DIR"/*.ts ]] || continue
    [[ -f "$file" ]] || continue
    git cat-file -e "$AGENT_BASE_REF:$file" 2>/dev/null && continue
    echo "$file"
  done
}

# Prints a JSON field of a file, or nothing when the file or field is missing.
json_field() {
  local file="$1" field="$2"
  node -e '
    try {
      const data = require(require("path").resolve(process.argv[1]));
      const value = data[process.argv[2]];
      if (value !== undefined && value !== null) process.stdout.write(String(value));
    } catch {}
  ' "$file" "$field"
}
