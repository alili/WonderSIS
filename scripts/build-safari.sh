#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
DIST_DIR="$ROOT_DIR/dist/safari"
EXT_SRC_DIR="$DIST_DIR/extension-src"
XCODE_DIR="$DIST_DIR/xcode"
BUILD_DIR="$DIST_DIR/build"

BUNDLE_ID="${BUNDLE_ID:-com.alili.WonderSIS}"
APP_NAME="${APP_NAME:-WonderSIS}"
DEVELOPMENT_TEAM="${DEVELOPMENT_TEAM:-PM966LBL55}"

VERSION="$(node -e "const m = require('$ROOT_DIR/manifest.json'); console.log(m.version);")"

echo "==> Preparing Safari (iPadOS / iOS) extension sources for WonderSIS v$VERSION"
rm -rf "$EXT_SRC_DIR" "$XCODE_DIR" "$BUILD_DIR"
mkdir -p "$EXT_SRC_DIR" "$XCODE_DIR" "$BUILD_DIR"

cp -R "$ROOT_DIR/icons" "$EXT_SRC_DIR/icons"
cp -R "$ROOT_DIR/popup" "$EXT_SRC_DIR/popup"
cp -R "$ROOT_DIR/src" "$EXT_SRC_DIR/src"

node -e '
const fs = require("fs");
const path = require("path");
const srcManifest = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));

// Remove Chrome-only permissions unsupported by Safari
srcManifest.permissions = (srcManifest.permissions || []).filter((p) => p !== "browsingData");

// Remove MAIN-world content_script entry (injected via web_accessible_resources in main.js)
srcManifest.content_scripts = (srcManifest.content_scripts || []).filter((cs) => cs.world !== "MAIN");

// Expose my-proposals-bridge.js for Safari MAIN-world <script> injection
const existingWebAcc = Array.isArray(srcManifest.web_accessible_resources) ? srcManifest.web_accessible_resources : [];
existingWebAcc.push({
  resources: ["src/content/my-proposals-bridge.js"],
  matches: ["https://m.aia.com.cn/*", "http://m.aia.com.cn/*"]
});
srcManifest.web_accessible_resources = existingWebAcc;

fs.writeFileSync(process.argv[2], JSON.stringify(srcManifest, null, 2) + "\n", "utf8");
' "$ROOT_DIR/manifest.json" "$EXT_SRC_DIR/manifest.json"

echo "==> Generating iOS/iPadOS Xcode project via safari-web-extension-converter"
xcrun safari-web-extension-converter "$EXT_SRC_DIR" \
  --project-location "$XCODE_DIR" \
  --app-name "$APP_NAME" \
  --bundle-identifier "$BUNDLE_ID" \
  --ios-only \
  --swift \
  --copy-resources \
  --no-open \
  --no-prompt \
  --force

XCODEPROJ="$XCODE_DIR/$APP_NAME/$APP_NAME.xcodeproj"
SCHEME="$APP_NAME"

echo "==> Building iOS/iPadOS target (SDK: iphoneos)"
BUILD_ARGS=(
  -project "$XCODEPROJ"
  -scheme "$SCHEME"
  -sdk iphoneos
  -configuration Release
  -derivedDataPath "$BUILD_DIR/DerivedData"
  "MARKETING_VERSION=$VERSION"
  "TARGETED_DEVICE_FAMILY=1,2"
  clean build
)

if [[ -n "$DEVELOPMENT_TEAM" ]]; then
  echo "    Using DEVELOPMENT_TEAM=$DEVELOPMENT_TEAM"
  BUILD_ARGS+=("DEVELOPMENT_TEAM=$DEVELOPMENT_TEAM" -allowProvisioningUpdates)
else
  echo "    No DEVELOPMENT_TEAM provided; building unsigned .app bundle for verification/re-signing"
  BUILD_ARGS+=("CODE_SIGN_IDENTITY=" "CODE_SIGNING_REQUIRED=NO" "CODE_SIGNING_ALLOWED=NO")
fi

xcodebuild "${BUILD_ARGS[@]}"

APP_PATH="$BUILD_DIR/DerivedData/Build/Products/Release-iphoneos/$APP_NAME.app"
if [[ ! -d "$APP_PATH" ]]; then
  echo "Error: expected built app not found at $APP_PATH" >&2
  exit 1
fi

ZIP_PATH="$DIST_DIR/${APP_NAME}-iPadOS-v${VERSION}.zip"
(cd "$(dirname "$APP_PATH")" && zip -qry "$ZIP_PATH" "$(basename "$APP_PATH")")

if [[ -n "$DEVELOPMENT_TEAM" ]]; then
  IPA_DIR="$BUILD_DIR/Payload"
  IPA_PATH="$DIST_DIR/${APP_NAME}-iPadOS-v${VERSION}.ipa"
  rm -rf "$IPA_DIR"
  mkdir -p "$IPA_DIR"
  cp -R "$APP_PATH" "$IPA_DIR/"
  (cd "$BUILD_DIR" && zip -qry "$IPA_PATH" "Payload")
  echo "==> Built signed IPA: $IPA_PATH"
fi

echo "==> Built App bundle: $APP_PATH"
echo "==> Packaged ZIP:     $ZIP_PATH"
