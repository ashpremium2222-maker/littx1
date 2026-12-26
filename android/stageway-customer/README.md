# Stageway customer Android wrapper

The preview build loads `https://www.stageway.in/` and serves the merged buyer page from `assets/app.html` at the site root, preserving same-origin API and cookie behavior.

Build with the supplied preview keystore:

```sh
ANDROID_SDK_ROOT="$HOME/Library/Android/sdk" \
KEYSTORE_PATH=/path/to/test.keystore \
KEY_ALIAS=test KEYSTORE_PASSWORD=android BUILD_VARIANT=preview ./build.sh
```

The preview APK uses package `in.littx.customer`, version code 11, and test certificate SHA-1 `BA:2F:DD:52:2D:4E:4D:26:14:AF:FD:ED:CA:88:AA:AE:C0:F8:1D:22`. Do not publish a release signed with this test key. `BUILD_VARIANT=release` requires an explicitly supplied non-test keystore. A public release must use the owner’s private release keystore and its matching Android OAuth registration.

Native Google sign-in uses Credential Manager and sends the returned ID token to `/api/auth/google/native`. The Android OAuth client must be registered in the same Google Cloud project as the web OAuth client, for package `in.littx.customer` and the SHA-1 of the key that signs the installed APK. The server must set `GOOGLE_ANDROID_CLIENT_ID` to that Android OAuth client ID; the Google ID token is still verified by the server before a Stageway buyer session is created.

The Android wrapper applies transparent status-bar insets through `Edge.java`, honors the page viewport at 100% scale, and disables WebView overview/zoom scaling. The HTML shell is fixed edge-to-edge so keyboard resizing cannot leave it as a centered narrow canvas. The page switches to a reduced-effects mode on lower-memory or slower devices. The embedded page must stay byte-for-byte in sync with `vibora-littx.html`.
