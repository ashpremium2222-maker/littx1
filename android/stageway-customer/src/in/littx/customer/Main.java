package in.littx.customer;
import android.app.Activity; import android.content.Intent; import android.net.Uri; import android.os.Bundle;
import android.webkit.*; import java.io.*;
public class Main extends Activity {
  private WebView web; private String base;
  @Override public void onCreate(Bundle b) {
    super.onCreate(b);
    try { base = new BufferedReader(new InputStreamReader(getAssets().open("server.txt"))).readLine().trim().replaceAll("/+$", ""); }
    catch (IOException e) { throw new RuntimeException(e); }
    web = new WebView(this);
    WebSettings s = web.getSettings(); s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true);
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
        if (url.startsWith("http://") || url.startsWith("https://")) return false;
        try { startActivity(new Intent(Intent.ACTION_VIEW, r.getUrl())); } catch (Exception ignored) {}
        return true;
      }
    });
    setContentView(web);
    web.loadUrl(base + "/");
  }
  @Override public void onBackPressed() { if (web.canGoBack()) web.goBack(); else super.onBackPressed(); }
}
