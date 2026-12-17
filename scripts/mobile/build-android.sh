#!/usr/bin/env bash
source scripts/mobile/common.sh
# Homebrew installs the JDK keg-only and keeps the SDK outside Android Studio.
if [[ "$OSTYPE" == darwin* ]] && command -v brew >/dev/null; then
  prefix="$(brew --prefix)"
  jdk="$prefix/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home"
  if [[ -z "${JAVA_HOME:-}" && -x "$jdk/bin/java" ]]; then
    export JAVA_HOME="$jdk"
  fi
  if [[ -z "${ANDROID_HOME:-}" && -z "${ANDROID_SDK_ROOT:-}" ]]; then
    for sdk in "$HOME/Library/Android/sdk" "$prefix/share/android-commandlinetools"; do
      if [[ -x "$sdk/build-tools/36.0.0/apksigner" ]]; then
        export ANDROID_HOME="$sdk"
        break
      fi
    done
  fi
fi
if [[ -n "${JAVA_HOME:-}" ]]; then export PATH="$JAVA_HOME/bin:$PATH"; fi
umask 077
output="$PWD/dist/mobile/android/$mode"
mkdir -p "$output"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

if [[ "$mode" == preview ]]; then
  sdk="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
  signer="$sdk/build-tools/36.0.0/apksigner"
  [[ -x "$signer" ]] || { echo "Set ANDROID_HOME and install Android Build Tools 36.0.0" >&2; exit 1; }
  (cd android && ./gradlew --build-cache :app:assembleRelease)
  # Standalone preview with a disposable signing key. No upload key or Metro needed.
  export PREVIEW_PASSWORD
  PREVIEW_PASSWORD="$(openssl rand -hex 24)"
  keytool -genkeypair -storepass:env PREVIEW_PASSWORD -keypass:env PREVIEW_PASSWORD \
    -keystore "$tmp/preview.p12" -storetype PKCS12 -alias preview -keyalg RSA -keysize 2048 \
    -dname 'CN=Isajjim Preview' -validity 365 -noprompt
  "$signer" sign --ks "$tmp/preview.p12" --ks-pass env:PREVIEW_PASSWORD \
    --out "$output/isajjim.apk" android/app/build/outputs/apk/release/app-release-unsigned.apk
  "$signer" verify "$output/isajjim.apk"
else
  require_vars ANDROID_KEYSTORE_BASE64 ANDROID_STORE_PASSWORD ANDROID_KEY_ALIAS ANDROID_KEY_PASSWORD
  # Keep key material away from Gradle and JS bundling.
  (unset ANDROID_KEYSTORE_BASE64 ANDROID_STORE_PASSWORD ANDROID_KEY_ALIAS ANDROID_KEY_PASSWORD
   cd android && ./gradlew --build-cache :app:bundleRelease)
  printf '%s' "$ANDROID_KEYSTORE_BASE64" | tr -d '[:space:]' | openssl base64 -d -A > "$tmp/upload.jks"
  unset ANDROID_KEYSTORE_BASE64
  jarsigner -keystore "$tmp/upload.jks" -storepass:env ANDROID_STORE_PASSWORD \
    -keypass:env ANDROID_KEY_PASSWORD -signedjar "$output/isajjim.aab" \
    android/app/build/outputs/bundle/release/app-release.aab "$ANDROID_KEY_ALIAS"
  jarsigner -verify -strict -keystore "$tmp/upload.jks" -storepass:env ANDROID_STORE_PASSWORD \
    "$output/isajjim.aab" "$ANDROID_KEY_ALIAS"
fi
echo "Build $MOBILE_BUILD_NUMBER ready in $output"
