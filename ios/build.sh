#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
(cd ../web && npm ci --omit=optional --ignore-scripts --no-audit --no-fund)
node bundle.cjs
xcodegen generate
out="$PWD/output"
mkdir -p "$out/Payload"
xcodebuild -project ShunHome.xcodeproj -scheme ShunHome -configuration Release -sdk iphoneos -destination 'generic/platform=iOS' -derivedDataPath "$out/Derived" CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO CURRENT_PROJECT_VERSION="${GITHUB_RUN_NUMBER:-1}" build
app="$out/Derived/Build/Products/Release-iphoneos/ShunHome.app"
test -x "$app/ShunHome"
test -s "$app/Offline/home.html"
test -s "$app/Offline/local.js"
plutil -lint "$app/Info.plist"
for key in NSCameraUsageDescription NSFaceIDUsageDescription NSPhotoLibraryUsageDescription; do
  /usr/libexec/PlistBuddy -c "Print :$key" "$app/Info.plist"
done
ditto "$app" "$out/Payload/ShunHome.app"
cd "$out"
ditto -c -k --keepParent Payload ShunHome-unsigned.ipa
unzip -tq ShunHome-unsigned.ipa
shasum -a 256 ShunHome-unsigned.ipa > SHA256.txt
