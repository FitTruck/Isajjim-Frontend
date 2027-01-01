#!/usr/bin/env bash
source scripts/mobile/common.sh
if [[ "$mode" == release ]]; then
  require_vars IOS_P12_BASE64 IOS_P12_PASSWORD IOS_PROFILE_BASE64
fi
xcodebuild -version
output="$PWD/dist/mobile/ios/$mode"
mkdir -p "$output"
version="$(node -p "require('./app.json').expo.version")"
build=(xcodebuild -workspace ios/app.xcworkspace -scheme app -configuration Release
       -derivedDataPath "$PWD/ios/build/DerivedData" "CURRENT_PROJECT_VERSION=$MOBILE_BUILD_NUMBER"
       "MARKETING_VERSION=$version")
if [[ "${COMPILER_CACHE:-}" == xcode ]]; then
  build+=(COMPILATION_CACHE_ENABLE_CACHING=YES COMPILATION_CACHE_KEEP_CAS_DIRECTORY=YES
          "COMPILATION_CACHE_CAS_PATH=$HOME/ios-compiler-cache" COMPILATION_CACHE_ENABLE_DIAGNOSTIC_REMARKS=YES)
fi

if [[ "$mode" == preview ]]; then
  "${build[@]}" -destination 'generic/platform=iOS Simulator' CODE_SIGNING_ALLOWED=NO build
  ditto -c -k --keepParent ios/build/DerivedData/Build/Products/Release-iphonesimulator/app.app \
    "$output/isajjim-simulator.zip"
else
  source scripts/mobile/ios-signing.sh
  "${build[@]}" -destination 'generic/platform=iOS' -archivePath "$tmp/app.xcarchive" \
    ISAJJIM_APS_ENVIRONMENT=production CODE_SIGN_STYLE=Manual CODE_SIGN_IDENTITY='Apple Distribution' \
    "DEVELOPMENT_TEAM=$team" "ISAJJIM_PROFILE=$uuid" archive
  xcodebuild -exportArchive -archivePath "$tmp/app.xcarchive" \
    -exportPath "$tmp/export" -exportOptionsPlist "$tmp/export.plist"
  ipa=("$tmp/export/"*.ipa)
  [[ ${#ipa[@]} == 1 && -f "${ipa[0]}" ]] || { echo "Expected a single IPA" >&2; exit 1; }
  cp "${ipa[0]}" "$output/isajjim.ipa"
fi
echo "Build $MOBILE_BUILD_NUMBER ready in $output"
