#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
DIST_DIR="$ROOT_DIR/dist/ipados-app"
WORK_DIR="$DIST_DIR/work"
BUILD_DIR="$DIST_DIR/build"

APP_NAME="${APP_NAME:-WonderSIS}"
DEVELOPMENT_TEAM="${DEVELOPMENT_TEAM:-PM966LBL55}"
VERSION="$(node -e "const m = require('$ROOT_DIR/manifest.json'); console.log(m.version);")"

echo "==> Preparing iPadOS standalone app workspace for WonderSIS v$VERSION"
rm -rf "$WORK_DIR" "$BUILD_DIR"
mkdir -p "$WORK_DIR" "$BUILD_DIR"

cp "$ROOT_DIR/ios-app/project.yml" "$WORK_DIR/project.yml"
cp -R "$ROOT_DIR/ios-app/WonderSISApp" "$WORK_DIR/WonderSISApp"

mkdir -p "$WORK_DIR/ExtensionAssets"
node "$ROOT_DIR/scripts/generate-ota-manifest.mjs"
cp -R "$ROOT_DIR/src" "$WORK_DIR/ExtensionAssets/src"
cp -R "$ROOT_DIR/icons" "$WORK_DIR/ExtensionAssets/icons"
if [[ -f "$ROOT_DIR/ios-app/ota-manifest.json" ]]; then
  cp "$ROOT_DIR/ios-app/ota-manifest.json" "$WORK_DIR/ExtensionAssets/ota-manifest.json"
fi

# Generate AppIcon.appiconset from icons/icon128.png using sips
ICON_SET="$WORK_DIR/WonderSISApp/Assets.xcassets/AppIcon.appiconset"
mkdir -p "$ICON_SET"
cat > "$WORK_DIR/WonderSISApp/Assets.xcassets/Contents.json" <<'EOF'
{
  "info" : {
    "author" : "xcode",
    "version" : 1
  }
}
EOF

SRC_ICON="$ROOT_DIR/icons/icon128.png"
if [[ -f "$SRC_ICON" ]]; then
  OPAQUE_ICON="$ICON_SET/icon-1024.png"
  swift - "$SRC_ICON" "$OPAQUE_ICON" <<'SWIFT'
import Foundation
import CoreGraphics
import ImageIO
import UniformTypeIdentifiers

let srcPath = CommandLine.arguments[1]
let dstPath = CommandLine.arguments[2]
let size = 1024

guard let srcUrl = URL(fileURLWithPath: srcPath) as CFURL?,
      let imgSrc = CGImageSourceCreateWithURL(srcUrl, nil),
      let cgImg = CGImageSourceCreateImageAtIndex(imgSrc, 0, nil) else {
  fputs("Failed to load source icon\n", stderr)
  exit(1)
}

let colorSpace = CGColorSpaceCreateDeviceRGB()
guard let ctx = CGContext(
  data: nil,
  width: size,
  height: size,
  bitsPerComponent: 8,
  bytesPerRow: size * 4,
  space: colorSpace,
  bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue
) else {
  fputs("Failed to create CGContext\n", stderr)
  exit(1)
}

ctx.setFillColor(red: 1.0, green: 1.0, blue: 1.0, alpha: 1.0)
ctx.fill(CGRect(x: 0, y: 0, width: size, height: size))
ctx.interpolationQuality = .high
ctx.draw(cgImg, in: CGRect(x: 0, y: 0, width: size, height: size))

guard let outImg = ctx.makeImage(),
      let dstUrl = URL(fileURLWithPath: dstPath) as CFURL?,
      let dest = CGImageDestinationCreateWithURL(dstUrl, UTType.png.identifier as CFString, 1, nil) else {
  fputs("Failed to write opaque PNG\n", stderr)
  exit(1)
}
CGImageDestinationAddImage(dest, outImg, nil)
if !CGImageDestinationFinalize(dest) {
  fputs("Failed to finalize PNG\n", stderr)
  exit(1)
}
SWIFT

  sips -z 152 152 "$OPAQUE_ICON" --out "$ICON_SET/icon-76@2x.png" >/dev/null
  sips -z 167 167 "$OPAQUE_ICON" --out "$ICON_SET/icon-83.5@2x.png" >/dev/null
  sips -z 120 120 "$OPAQUE_ICON" --out "$ICON_SET/icon-60@2x.png" >/dev/null
  cat > "$ICON_SET/Contents.json" <<'EOF'
{
  "images" : [
    { "filename" : "icon-60@2x.png", "idiom" : "iphone", "scale" : "2x", "size" : "60x60" },
    { "filename" : "icon-76@2x.png", "idiom" : "ipad", "scale" : "2x", "size" : "76x76" },
    { "filename" : "icon-83.5@2x.png", "idiom" : "ipad", "scale" : "2x", "size" : "83.5x83.5" },
    { "filename" : "icon-1024.png", "idiom" : "ios-marketing", "scale" : "1x", "size" : "1024x1024" }
  ],
  "info" : {
    "author" : "xcode",
    "version" : 1
  }
}
EOF
fi

echo "==> Generating Xcode project with xcodegen"
(cd "$WORK_DIR" && xcodegen generate)

XCODEPROJ="$WORK_DIR/WonderSISApp.xcodeproj"
SCHEME="WonderSISApp"

echo "==> Building iPadOS standalone app (SDK: iphoneos)"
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
  echo "    No DEVELOPMENT_TEAM provided; building unsigned .app bundle"
  BUILD_ARGS+=("CODE_SIGN_IDENTITY=" "CODE_SIGNING_REQUIRED=NO" "CODE_SIGNING_ALLOWED=NO")
fi

xcodebuild "${BUILD_ARGS[@]}"

APP_PATH="$BUILD_DIR/DerivedData/Build/Products/Release-iphoneos/${APP_NAME}.app"
if [[ ! -d "$APP_PATH" ]]; then
  echo "Error: expected built app not found at $APP_PATH" >&2
  exit 1
fi

ZIP_PATH="$DIST_DIR/${APP_NAME}-Standalone-iPadOS-v${VERSION}.zip"
(cd "$(dirname "$APP_PATH")" && zip -qry "$ZIP_PATH" "$(basename "$APP_PATH")")

if [[ -n "$DEVELOPMENT_TEAM" ]]; then
  IPA_DIR="$BUILD_DIR/Payload"
  IPA_PATH="$DIST_DIR/${APP_NAME}-Standalone-iPadOS-v${VERSION}.ipa"
  rm -rf "$IPA_DIR"
  mkdir -p "$IPA_DIR"
  cp -R "$APP_PATH" "$IPA_DIR/"
  (cd "$BUILD_DIR" && zip -qry "$IPA_PATH" "Payload")
  echo "==> Built signed IPA: $IPA_PATH"
fi

echo "==> Built App bundle: $APP_PATH"
echo "==> Packaged ZIP:     $ZIP_PATH"
