package io.scrollio.app;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.zip.GZIPInputStream;

/** Scrollio: the one-file app (assets/index.html) in a WebView. Links to sources open in the browser. */
public class MainActivity extends Activity {
    private WebView web;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        web.setBackgroundColor(0xFFF9DFC8);   // the page's own colour while it loads (never a black screen)
        getWindow().getDecorView().setBackgroundColor(0xFFF9DFC8);
        setContentView(web);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(true);
        s.setTextZoom(100);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri u = request.getUrl();
                String scheme = u.getScheme();
                if ("http".equals(scheme) || "https".equals(scheme) || "mailto".equals(scheme)) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception e) { /* nothing can open it */ }
                    return true;
                }
                return false;
            }
        });
        web.addJavascriptInterface(new Library(), "ScrollioBridge");
        if (state == null) web.loadUrl("file:///android_asset/index.html"); else web.restoreState(state);
    }

    /** Scrolio's library: the whole text of a quoted work, from the APK's assets (works/<key>.txt.gz), for the reading layer. */
    public class Library {
        @JavascriptInterface
        public String work(String key) {
            if (key == null || !key.matches("[a-z0-9-]{1,40}")) return "";
            // the Android build unpacks .gz assets itself (works/<key>.txt in the APK); a packed one is read through gzip
            try (InputStream in = getAssets().open("works/" + key + ".txt")) { return readAll(in); } catch (IOException e) { /* try the packed one */ }
            try (InputStream in = new GZIPInputStream(getAssets().open("works/" + key + ".txt.gz"), 65536)) { return readAll(in); } catch (IOException e) { return ""; }
        }
        private String readAll(InputStream in) throws IOException {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[65536]; int n;
            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            return new String(out.toByteArray(), StandardCharsets.UTF_8);
        }
    }

    /** The phone's back button closes the whole work first (if it is open), and only then leaves the app. */
    @Override
    public void onBackPressed() {
        web.evaluateJavascript("(window.__scrollioBack && window.__scrollioBack()) ? 1 : 0", v -> { if (!"1".equals(v)) finish(); });
    }

    @Override protected void onSaveInstanceState(Bundle out) { super.onSaveInstanceState(out); web.saveState(out); }
    @Override protected void onPause() { web.onPause(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); }
}
