#!/usr/bin/env bash
umask 077
tmp="$(mktemp -d)"
keychain="$tmp/signing.keychain-db"
password="$(openssl rand -hex 24)"
old_keychains=()
while IFS= read -r path; do
  [[ -z "$path" ]] || old_keychains+=("$path")
done < <(security list-keychains -d user | sed -E 's/^[[:space:]]*"//;s/"$//')
[[ ${#old_keychains[@]} -gt 0 ]] || { echo "Cannot read keychain list" >&2; exit 1; }
installed_profile=''
cleanup_signing() {
  security list-keychains -d user -s "${old_keychains[@]}" || true
  security delete-keychain "$keychain" 2>/dev/null || true
  if [[ -n "$installed_profile" ]]; then rm -f "$installed_profile"; fi
  rm -rf "$tmp"
}
trap cleanup_signing EXIT

printf '%s' "$IOS_P12_BASE64" | tr -d '[:space:]' | openssl base64 -d -A > "$tmp/signing.p12"
printf '%s' "$IOS_PROFILE_BASE64" | tr -d '[:space:]' | openssl base64 -d -A > "$tmp/app.mobileprovision"
unset IOS_P12_BASE64 IOS_PROFILE_BASE64
security cms -D -i "$tmp/app.mobileprovision" > "$tmp/profile.plist"
read_profile() { /usr/libexec/PlistBuddy -c "Print :$1" "$tmp/profile.plist"; }
uuid="$(read_profile UUID)"
team="$(read_profile TeamIdentifier:0)"
if [[ ! "$uuid" =~ ^[0-9A-Fa-f-]{36}$ || ! "$team" =~ ^[A-Z0-9]{10}$ ||
      "$(read_profile Entitlements:application-identifier)" != "$team.com.isajjim" ||
      "$(read_profile Entitlements:aps-environment)" != production ||
      "$(read_profile Entitlements:get-task-allow)" != false ]] ||
    read_profile ProvisionedDevices &>/dev/null || read_profile ProvisionsAllDevices &>/dev/null; then
  echo "Expected an App Store Connect profile for com.isajjim with push enabled" >&2
  exit 1
fi
if ! read_profile Entitlements:com.apple.developer.applesignin &>/dev/null; then
  echo "The provisioning profile does not include Sign in with Apple; regenerate it and update IOS_PROFILE_BASE64" >&2
  exit 1
fi

security create-keychain -p "$password" "$keychain"
security set-keychain-settings -lut 7200 "$keychain"
security unlock-keychain -p "$password" "$keychain"
security import "$tmp/signing.p12" -P "$IOS_P12_PASSWORD" -f pkcs12 -T /usr/bin/codesign -k "$keychain"
unset IOS_P12_PASSWORD
security set-key-partition-list -S apple-tool:,apple: -s -k "$password" "$keychain" >/dev/null
security list-keychains -d user -s "$keychain" "${old_keychains[@]}"
profiles="$HOME/Library/Developer/Xcode/UserData/Provisioning Profiles"
mkdir -p "$profiles"
if [[ ! -e "$profiles/$uuid.mobileprovision" ]]; then
  installed_profile="$profiles/$uuid.mobileprovision"
  cp "$tmp/app.mobileprovision" "$installed_profile"
fi

cat > "$tmp/export.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
  <key>method</key><string>app-store-connect</string>
  <key>destination</key><string>export</string>
  <key>signingStyle</key><string>manual</string>
  <key>teamID</key><string>$team</string>
  <key>manageAppVersionAndBuildNumber</key><false/>
  <key>provisioningProfiles</key><dict><key>com.isajjim</key><string>$uuid</string></dict>
</dict></plist>
PLIST
