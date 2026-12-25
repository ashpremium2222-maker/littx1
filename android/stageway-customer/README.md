# Stageway customer Android wrapper

The preview build loads `https://www.stageway.in/` and serves the merged buyer page from `assets/app.html` at the site root, preserving same-origin API and cookie behavior.

Build with the supplied preview keystore:

```sh
ANDROID_SDK_ROOT="$HOME/Library/Android/sdk" \
KEYSTORE_PATH=/path/to/test.keystore \
KEY_ALIAS=test KEYSTORE_PASSWORD=android BUILD_VARIANT=preview ./build.sh
```

The preview APK uses package `in.littx.customer`, version code 5, and test certificate SHA-1 `BA:2F:DD:52:2D:4E:4D:26:14:AF:FD:ED:CA:88:AA:AE:C0:F8:1D:22`. Do not publish a release signed with this test key. A public release must use the owner’s private release keystore and its matching Android OAuth registration.
