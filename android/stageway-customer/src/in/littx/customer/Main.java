package in.littx.customer;
import android.app.Activity; import android.content.Intent; import android.net.Uri; import android.os.Bundle; import android.os.Handler; import android.os.Looper;
import android.webkit.*; import android.util.Log; import org.json.JSONObject; import java.io.*; import java.net.HttpURLConnection; import java.net.URL; import java.nio.charset.StandardCharsets;
import androidx.credentials.Credential; import androidx.credentials.CredentialManager; import androidx.credentials.CustomCredential; import androidx.credentials.GetCredentialRequest; import androidx.credentials.GetCredentialResponse; import androidx.credentials.exceptions.GetCredentialException; import androidx.credentials.CredentialManagerCallback;
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption; import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;
public class Main extends Activity {
  private static final String TAG = "StagewayGoogle";
  private WebView web; private String base; private final Handler main = new Handler(Looper.getMainLooper());
  @Override public void onCreate(Bundle b) {
    super.onCreate(b);
    try { base = new BufferedReader(new InputStreamReader(getAssets().open("server.txt"))).readLine().trim().replaceAll("/+$", ""); }
    catch (IOException e) { throw new RuntimeException(e); }
    web = new WebView(this);
    WebSettings s = web.getSettings(); s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setUseWideViewPort(true); s.setLoadWithOverviewMode(false); s.setSupportZoom(false); s.setBuiltInZoomControls(false); s.setDisplayZoomControls(false); s.setTextZoom(100); s.setUserAgentString(s.getUserAgentString() + " StagewayAndroid/1"); web.setInitialScale(100);
    web.setWebChromeClient(new WebChromeClient());
    web.setWebViewClient(new WebViewClient() {
      // The bundled page is served on the server's own origin, so /api calls and cookies work.
      @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
        Uri u = r.getUrl();
        if (r.isForMainFrame() && "GET".equals(r.getMethod()) && u.toString().startsWith(base + "/") && "/".equals(u.getPath())) {
          try { return new WebResourceResponse("text/html", "utf-8", getAssets().open("app.html")); } catch (IOException e) { return null; }
        }
        return null;
      }
      public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
        String url = r.getUrl().toString();
        if ("stageway-auth".equals(r.getUrl().getScheme()) && "google-sign-in".equals(r.getUrl().getHost())) { signInWithGoogle(); return true; }
        if (url.startsWith("http://") || url.startsWith("https://")) return false;
        try { startActivity(new Intent(Intent.ACTION_VIEW, r.getUrl())); } catch (Exception ignored) {}
        return true;
      }
    });
    setContentView(web);
    Edge.apply(this, web);
    web.loadUrl(base + "/");
  }
  private void signInWithGoogle() {
    final String serverClientId = getString(R.string.google_server_client_id);
    GetSignInWithGoogleOption option = new GetSignInWithGoogleOption.Builder(serverClientId).build();
    GetCredentialRequest request = new GetCredentialRequest.Builder().addCredentialOption(option).build();
    CredentialManager.create(this).getCredentialAsync(this, request, null, command -> main.post(command), new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
      @Override public void onResult(GetCredentialResponse response) {
        Credential credential = response.getCredential();
        if (!(credential instanceof CustomCredential) || !GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(credential.getType())) {
          showGoogleError("Google returned an unsupported credential. Please try again."); return;
        }
        try { postGoogleIdToken(GoogleIdTokenCredential.createFrom(((CustomCredential) credential).getData()).getIdToken()); }
        catch (Exception error) { Log.w(TAG, "Google credential could not be read", error); showGoogleError("Google sign-in could not be read. Please try again."); }
      }
      @Override public void onError(GetCredentialException error) {
        Log.i(TAG, "Credential Manager sign-in did not complete: " + error.getType());
        showGoogleError(error.getMessage() == null ? "Google sign-in was cancelled or unavailable." : "Google sign-in failed. Please try again.");
      }
    });
  }
  private void postGoogleIdToken(String idToken) {
    new Thread(() -> {
      HttpURLConnection connection = null;
      try {
        connection = (HttpURLConnection) new URL(base + "/api/auth/google/native").openConnection();
        connection.setRequestMethod("POST"); connection.setConnectTimeout(15000); connection.setReadTimeout(20000); connection.setDoOutput(true);
        connection.setRequestProperty("Content-Type", "application/json; charset=utf-8"); connection.setRequestProperty("Accept", "application/json");
        byte[] body = new JSONObject().put("idToken", idToken).toString().getBytes(StandardCharsets.UTF_8);
        connection.getOutputStream().write(body);
        int status = connection.getResponseCode(); InputStream stream = status >= 200 && status < 400 ? connection.getInputStream() : connection.getErrorStream();
        ByteArrayOutputStream output = new ByteArrayOutputStream(); byte[] buffer = new byte[2048]; int count;
        while (stream != null && (count = stream.read(buffer)) != -1) output.write(buffer, 0, count);
        JSONObject payload = new JSONObject(output.toString("UTF-8"));
        if (status < 200 || status >= 300 || !payload.optBoolean("success") || payload.optString("token").isEmpty()) {
          showGoogleError(payload.optString("message", "Stageway could not verify Google sign-in.")); return;
        }
        JSONObject result = new JSONObject().put("success", true).put("token", payload.getString("token")).put("newBuyer", payload.optBoolean("newBuyer"));
        main.post(() -> { if (web != null) web.evaluateJavascript("window.stagewayNativeGoogleResult(" + JSONObject.quote(result.toString()) + ")", null); });
      } catch (Exception error) { Log.w(TAG, "Google token exchange failed", error); showGoogleError("Stageway could not verify Google sign-in. Check your connection and try again."); }
      finally { if (connection != null) connection.disconnect(); }
    }, "stageway-google-verify").start();
  }
  private void showGoogleError(String message) {
    final String json;
    try { json = new JSONObject().put("success", false).put("message", message).toString(); }
    catch (Exception ignored) { main.post(() -> { if (web != null) web.evaluateJavascript("window.stagewayNativeGoogleResult('{}')", null); }); return; }
    main.post(() -> { if (web != null) web.evaluateJavascript("window.stagewayNativeGoogleResult(" + JSONObject.quote(json) + ")", null); });
  }
  @Override public void onBackPressed() { if (web.canGoBack()) web.goBack(); else super.onBackPressed(); }
}
