package in.littx.customer;
import android.app.Activity; import android.view.*; import android.webkit.*;
/** Draws the app behind the status bar and tells the page how tall the bar is. */
public final class Edge {
  public static void apply(final Activity a, WebView web) {
    Window w = a.getWindow();
    w.setStatusBarColor(0); w.setNavigationBarColor(0xFF0A0912);
    w.getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
    int id = a.getResources().getIdentifier("status_bar_height", "dimen", "android");
    float px = id > 0 ? a.getResources().getDimension(id) : 0;
    final int top = Math.round(px / a.getResources().getDisplayMetrics().density);
    web.setBackgroundColor(0xFF0A0912);
    web.addJavascriptInterface(new Object() { @JavascriptInterface public int top() { return top; } }, "StagewayInsets");
    final View content = a.findViewById(android.R.id.content);
    content.setBackgroundColor(0xFF0A0912);
    content.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
      public WindowInsets onApplyWindowInsets(View v, WindowInsets i) { v.setPadding(0, 0, 0, i.getSystemWindowInsetBottom()); return i; }
    });
  }
}
