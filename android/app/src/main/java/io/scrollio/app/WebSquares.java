package io.scrollio.app;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Rect;
import android.net.Uri;
import android.view.View;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import java.util.HashMap;
import java.util.Map;
import org.json.JSONObject;

/** Readfeed 265 (Jordan, 2026-12-20: host websites on the Grid, "Implement that into the next build"): web squares. Each web square on the Grid is a real
 *  WebView of the phone's own, laid over its square, so sites that refuse to be shown in a frame still load. The page (window.ReadfeedWeb) opens, places,
 *  hides and closes them in CSS pixels from the top left of the page, every frame the Grid moves; a clip keeps each one inside the Grid's glass. Links stay
 *  inside the square (http and https); mail, phone and other links go to the phone. Nothing is read from the pages: only each square's address and whether
 *  it can go back or forward are told to the page. Readfeed's own page never visits these sites, so their sign-ins and cookies stay with the web squares. */
public class WebSquares {
    private final Activity act;
    private final FrameLayout root;
    private final WebView page;
    private final Map<String, WebView> views = new HashMap<>();

    WebSquares(Activity act, FrameLayout root, WebView page) { this.act = act; this.root = root; this.page = page; }

    private static boolean okId(String id) { return id != null && id.matches("[A-Za-z0-9]{1,32}"); }
    private static boolean okUrl(String url) { if (url == null) return false; Uri u = Uri.parse(url); String s = u.getScheme(); return ("http".equals(s) || "https".equals(s)) && u.getHost() != null; }
    private float density() { return act.getResources().getDisplayMetrics().density; }

    @JavascriptInterface public void open(String id, String url) {
        if (!okId(id) || !okUrl(url)) return;
        act.runOnUiThread(() -> { WebView v = views.get(id); if (v == null) v = make(id); String now = v.getUrl(); if (now == null || !now.equals(url)) v.loadUrl(url); });
    }

    /** x, y, w, h: the square's page place; cx, cy, cw, ch: the part of it on the Grid's glass (all in CSS pixels). */
    @JavascriptInterface public void place(String id, float x, float y, float w, float h, float cx, float cy, float cw, float ch) {
        if (!okId(id)) return;
        act.runOnUiThread(() -> {
            WebView v = views.get(id); if (v == null) return; float d = density();
            int W = Math.max(1, Math.round(w * d)), H = Math.max(1, Math.round(h * d));
            FrameLayout.LayoutParams lp = (FrameLayout.LayoutParams) v.getLayoutParams();
            if (lp.width != W || lp.height != H) { lp.width = W; lp.height = H; v.setLayoutParams(lp); }
            v.setTranslationX(Math.round(x * d)); v.setTranslationY(Math.round(y * d));
            int l = Math.round((cx - x) * d), t = Math.round((cy - y) * d), r = l + Math.round(cw * d), b = t + Math.round(ch * d);
            v.setClipBounds(l <= 0 && t <= 0 && r >= W && b >= H ? null : new Rect(Math.max(0, l), Math.max(0, t), Math.min(W, r), Math.min(H, b)));
            if (v.getVisibility() != View.VISIBLE) { v.setVisibility(View.VISIBLE); v.onResume(); }
        });
    }

    @JavascriptInterface public void hide(String id) { if (!okId(id)) return; act.runOnUiThread(() -> { WebView v = views.get(id); if (v != null && v.getVisibility() != View.GONE) { v.setVisibility(View.GONE); v.onPause(); } }); }
    @JavascriptInterface public void hideAll() { act.runOnUiThread(() -> { for (WebView v : views.values()) if (v.getVisibility() != View.GONE) { v.setVisibility(View.GONE); v.onPause(); } }); }

    @JavascriptInterface public void nav(String id, String what) {
        if (!okId(id)) return;
        act.runOnUiThread(() -> {
            WebView v = views.get(id); if (v == null) return;
            if ("back".equals(what) && v.canGoBack()) v.goBack();
            else if ("fwd".equals(what) && v.canGoForward()) v.goForward();
            else if ("reload".equals(what)) v.reload();
            else if ("stop".equals(what)) v.stopLoading();
        });
    }

    @JavascriptInterface public void close(String id) { if (!okId(id)) return; act.runOnUiThread(() -> { WebView v = views.remove(id); if (v != null) drop(v); }); }
    @JavascriptInterface public void closeAll() { act.runOnUiThread(this::closeAllNow); }
    void closeAllNow() { for (WebView v : views.values()) drop(v); views.clear(); }
    void pauseAll() { for (WebView v : views.values()) v.onPause(); }
    private void drop(WebView v) { root.removeView(v); v.stopLoading(); v.destroy(); }

    private WebView make(final String id) {
        final WebView v = new WebView(act);
        WebSettings s = v.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setSupportMultipleWindows(false);       // a link that asks for a new window opens in the square
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setBuiltInZoomControls(true);
        s.setDisplayZoomControls(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(v, true);   // sign-ins that pass through another site
        v.setWebChromeClient(new WebChromeClient());   // no camera, microphone or place for these pages: their asks are refused
        v.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                Uri u = req.getUrl(); String sc = u.getScheme();
                if ("http".equals(sc) || "https".equals(sc)) return false;
                try { act.startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception e) { /* nothing on the phone opens it */ }
                return true;
            }
            @Override public void doUpdateVisitedHistory(WebView view, String url, boolean reload) { tell(id, view); }
            @Override public void onPageFinished(WebView view, String url) { tell(id, view); }
        });
        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(1, 1);
        root.addView(v, lp);
        v.setVisibility(View.GONE);
        views.put(id, v);
        return v;
    }

    private void tell(String id, WebView v) {
        String url = v.getUrl(); if (url == null || !okUrl(url)) return;
        page.evaluateJavascript("window.__webSquare&&window.__webSquare(" + JSONObject.quote(id) + "," + JSONObject.quote(url) + "," + (v.canGoBack() ? 1 : 0) + "," + (v.canGoForward() ? 1 : 0) + ")", null);
    }
}
