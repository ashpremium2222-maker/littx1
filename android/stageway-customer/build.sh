#!/bin/sh
set -eu
APP_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
cd "$APP_DIR"
SDK_ROOT=${ANDROID_SDK_ROOT:-${ANDROID_HOME:-"$HOME/Library/Android/sdk"}}
KEYSTORE=${KEYSTORE_PATH:-"$APP_DIR/test.keystore"}
KEY_ALIAS=${KEY_ALIAS:-test}
KEYSTORE_PASSWORD=${KEYSTORE_PASSWORD:-android}
if [ "${BUILD_VARIANT:-preview}" = release ] && { [ -z "${KEYSTORE_PATH:-}" ] || [ "$(basename "$KEYSTORE")" = test.keystore ]; }; then
  echo "Release builds require an explicitly supplied private release keystore; the preview test key is not allowed." >&2
  exit 1
fi
BUILD_VARIANT=${BUILD_VARIANT:-preview}
if [ "$BUILD_VARIANT" = release ] && [ "$(basename -- "$KEYSTORE")" = test.keystore ]; then
  echo "Refusing to sign a release build with test.keystore." >&2
  exit 1
fi
if [ ! -f "$KEYSTORE" ]; then
  echo "Signing keystore not found: $KEYSTORE. Set KEYSTORE_PATH to the supplied test key for preview builds." >&2
  exit 1
fi
GRADLE=${GRADLE_BIN:-"$APP_DIR/gradlew"}
command -v "$GRADLE" >/dev/null 2>&1 || [ -x "$GRADLE" ] || { echo "Gradle wrapper not found. Set GRADLE_BIN to Gradle 9.9.3 or newer." >&2; exit 1; }
export KEYSTORE_PATH="$KEYSTORE" KEY_ALIAS KEYSTORE_PASSWORD
if [ "$BUILD_VARIANT" = release ]; then TASK=assembleRelease; OUT=build/outputs/apk/release/StagewayCustomer-release.apk; else TASK=assembleDebug; OUT=build/outputs/apk/debug/StagewayCustomer-debug.apk; fi
"$GRADLE" --no-daemon "$TASK"
mkdir -p out
cp "$OUT" out/stageway.apk
"$SDK_ROOT/build-tools/36.0.0/apksigner" verify out/stageway.apk
