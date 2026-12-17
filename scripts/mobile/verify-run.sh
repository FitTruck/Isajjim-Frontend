#!/usr/bin/env bash
set -euo pipefail

[[ "$PLATFORM" == android || "$PLATFORM" == ios ]] || exit 2
[[ "$SOURCE_RUN_ID" =~ ^[1-9][0-9]*$ ]] || { echo 'Expected a numeric GitHub Run ID' >&2; exit 2; }
[[ "$GITHUB_REF_TYPE" == branch ]] || { echo 'Select the branch used for the build' >&2; exit 2; }

run="$(gh api "repos/$GITHUB_REPOSITORY/actions/runs/$SOURCE_RUN_ID")"
if ! jq -e --arg repo "$GITHUB_REPOSITORY" --arg branch "$GITHUB_REF_NAME" \
    --arg path ".github/workflows/$PLATFORM-build.yml" '
    .head_repository.full_name == $repo and .head_branch == $branch and
    .path == $path and .event == "workflow_dispatch" and .conclusion == "success" and
    (.run_attempt | tostring | test("^[1-9][0-9]*$")) and (.head_sha | test("^[a-f0-9]{40}$"))
  ' <<< "$run" >/dev/null; then
  echo "Select a successful $PLATFORM build from this repository and branch" >&2
  exit 1
fi

attempt="$(jq -r .run_attempt <<< "$run")"
sha="$(jq -r .head_sha <<< "$run")"
echo "artifact=$PLATFORM-release-$SOURCE_RUN_ID-$attempt" >> "$GITHUB_OUTPUT"
echo "Source run $SOURCE_RUN_ID (attempt $attempt), commit $sha" >> "$GITHUB_STEP_SUMMARY"
