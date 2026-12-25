#!/bin/sh
set -eu
APP_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
cd "$APP_DIR"
SDK_ROOT=${ANDROID_SDK_ROOT:-${ANDROID_HOME:-"$HOME/Library/Android/sdk"}}
PLATFORM=${ANDROID_PLATFORM:-android-37.0}
BUILD_TOOLS=${ANDROID_BUILD_TOOLS:-36.0.0}
ANDROID_JAR="$SDK_ROOT/platforms/$PLATFORM/android.jar"
TOOLS="$SDK_ROOT/build-tools/$BUILD_TOOLS"
for tool in "$ANDROID_JAR" "$TOOLS/aapt" "$TOOLS/d8" "$TOOLS/zipalign" "$TOOLS/apksigner"; do
  [ -x "$tool" ] || [ -f "$tool" ] || { echo "Missing Android build tool: $tool" >&2; exit 1; }
done
KEYSTORE=${KEYSTORE_PATH:-"$APP_DIR/test.keystore"}
KEY_ALIAS=${KEY_ALIAS:-test}
KEYSTORE_PASSWORD=${KEYSTORE_PASSWORD:-android}
BUILD_VARIANT=${BUILD_VARIANT:-preview}
if [ "$BUILD_VARIANT" = release ] && [ "$(basename -- "$KEYSTORE")" = test.keystore ]; then
  echo "Refusing to sign a release build with test.keystore." >&2
  exit 1
fi
if [ ! -f "$KEYSTORE" ]; then
  echo "Signing keystore not found: $KEYSTORE. Set KEYSTORE_PATH to the supplied test key for preview builds." >&2
  exit 1
fi
rm -rf obj out
mkdir -p obj out
javac -encoding UTF-8 -nowarn --release 8 -cp "$ANDROID_JAR" -d obj src/in/littx/customer/Main.java
"$TOOLS/d8" --min-api 24 --lib "$ANDROID_JAR" --output out obj/in/littx/customer/Main.class
"$TOOLS/aapt" package -f -M AndroidManifest.xml -S res -A assets -I "$ANDROID_JAR" -F out/raw.apk
(cd out && "$TOOLS/aapt" add raw.apk classes.dex >/dev/null)
"$TOOLS/zipalign" -f 4 out/raw.apk out/aligned.apk
"$TOOLS/apksigner" sign --ks "$KEYSTORE" --ks-key-alias "$KEY_ALIAS" --ks-pass "pass:$KEYSTORE_PASSWORD" --key-pass "pass:$KEYSTORE_PASSWORD" --out out/stageway.apk out/aligned.apk
"$TOOLS/apksigner" verify out/stageway.apk
