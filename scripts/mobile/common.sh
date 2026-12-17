#!/usr/bin/env bash
# Run from the repository root. Each build workflow has its own counter.
set -euo pipefail
export NODE_ENV=production
if [[ -z "${MOBILE_BUILD_NUMBER:-}" && -n "${GITHUB_RUN_NUMBER:-}" ]]; then
  [[ "$GITHUB_RUN_NUMBER" =~ ^[1-9][0-9]{0,9}$ ]] || exit 2
  MOBILE_BUILD_NUMBER=$((GITHUB_RUN_NUMBER + 1))
fi
export MOBILE_BUILD_NUMBER="${MOBILE_BUILD_NUMBER:-1}"
if [[ ! "$MOBILE_BUILD_NUMBER" =~ ^[1-9][0-9]{0,9}$ ]] || (( MOBILE_BUILD_NUMBER > 2100000000 )); then
  echo "MOBILE_BUILD_NUMBER must be an integer in 1..2100000000" >&2
  exit 2
fi
mode="${1:-preview}"
case "$mode" in
  preview|release) ;;
  *) echo "Expected preview or release" >&2; exit 2 ;;
esac
if [[ -n "${GITHUB_STEP_SUMMARY:-}" ]]; then
  echo "Build number $MOBILE_BUILD_NUMBER ($mode)" >> "$GITHUB_STEP_SUMMARY"
fi

require_vars() {
  local key
  for key in "$@"; do
    if [[ -z "${!key:-}" ]]; then
      echo "Missing $key for $mode" >&2
      exit 2
    fi
  done
}
