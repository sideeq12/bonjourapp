#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."

# Test-only tarball overrides bypass React Native's Debug/Release switching.
# Never inherit them into a distribution build, including from a developer shell.
unset RCT_TESTONLY_RNCORE_TARBALL_PATH RCT_USE_LOCAL_RN_DEP HERMES_ENGINE_TARBALL_PATH
unset RCT_USE_PREBUILT_RNCORE RCT_USE_RN_DEP EXPO_USE_PRECOMPILED_MODULES

archive_path="${1:-/tmp/Bonjour-Release.xcarchive}"
build_number="$(node -p 'require("./app.json").expo.ios.buildNumber')"
app_version="$(node -p 'require("./app.json").expo.version')"
team_id="$(node -p 'require("./app.json").expo.ios.appleTeamId')"
npx expo prebuild --platform ios --no-install
# Refresh podspecs whose source may otherwise remain cached from a test override.
(
  cd ios
  if [[ ! -f Podfile.lock ]]; then
    pod install
  fi
  pod update React-Core-prebuilt ReactNativeDependencies hermes-engine --no-repo-update
)
xcodebuild archive \
  -workspace ios/Bonjour.xcworkspace -scheme Bonjour \
  -configuration Release -destination 'generic/platform=iOS' \
  -archivePath "$archive_path" \
  DEVELOPMENT_TEAM="$team_id" CODE_SIGNING_ALLOWED=NO \
  MARKETING_VERSION="$app_version" CURRENT_PROJECT_VERSION="$build_number"
python3 scripts/prepare_ios_archive.py "$archive_path" --team "$team_id" --entitlements ios/Bonjour/Bonjour.entitlements
python3 scripts/check_ios_archive.py "$archive_path" --expected-build "$build_number"
echo "Release archive passed the runtime guard: $archive_path"
