#!/usr/bin/env bash
set -euo pipefail
for script in scripts/mobile/*.sh; do bash -n "$script"; done

# Exercise the actual dispatch checks without signing, network traffic or a store account.
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
export GITHUB_OUTPUT="$tmp/output" GITHUB_STEP_SUMMARY="$tmp/summary"
export GITHUB_REPOSITORY=FitTruck/Isajjim-Frontend GITHUB_REF_NAME=dev GITHUB_REF_TYPE=branch
export SOURCE_RUN_ID=321
cat > "$tmp/gh" <<'MOCK'
#!/usr/bin/env bash
[[ "$1" == api && "$2" == "repos/$GITHUB_REPOSITORY/actions/runs/321" ]] || exit 2
printf '%s\n' "$BUILD_RUN"
MOCK
chmod +x "$tmp/gh"
export PATH="$tmp:$PATH"

expect_failure() {
  if "$@" >/dev/null 2>&1; then
    echo "Unexpected success: $*" >&2
    exit 1
  fi
}

export PLATFORM BUILD_RUN
for PLATFORM in android ios; do
  BUILD_RUN='{"head_repository":{"full_name":"FitTruck/Isajjim-Frontend"},"head_branch":"dev","event":"workflow_dispatch","path":".github/workflows/'"$PLATFORM"'-build.yml","conclusion":"success","run_attempt":2,"head_sha":"abcdeabcdeabcdeabcdeabcdeabcdeabcdeabcde"}'
  bash scripts/mobile/verify-run.sh
  grep -Fxq "artifact=$PLATFORM-release-321-2" "$GITHUB_OUTPUT"
  for patch in '.head_branch="other"' '.head_repository.full_name="other/fork"' \
    '.event="pull_request"' '.conclusion="failure"' '.path="another.yml"' '.run_attempt=null'; do
    expect_failure env BUILD_RUN="$(jq "$patch" <<< "$BUILD_RUN")" bash scripts/mobile/verify-run.sh
  done
  expect_failure env -u ANDROID_KEYSTORE_BASE64 -u IOS_P12_BASE64 bash "scripts/mobile/build-$PLATFORM.sh" release
done
expect_failure env SOURCE_RUN_ID="../" bash scripts/mobile/verify-run.sh
expect_failure env MOBILE_BUILD_NUMBER=0 bash scripts/mobile/common.sh
expect_failure env MOBILE_BUILD_NUMBER=2100000001 bash scripts/mobile/common.sh
expect_failure bash scripts/mobile/common.sh invalid
GITHUB_RUN_NUMBER=37 MOBILE_BUILD_NUMBER='' bash -c 'source scripts/mobile/common.sh; [[ "$MOBILE_BUILD_NUMBER" == 38 ]]'
echo "Mobile build and deployment checks passed"
