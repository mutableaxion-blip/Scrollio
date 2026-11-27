package io.scrollio.app;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ActivityInfo;
import android.content.pm.PackageManager;
import android.Manifest;
import android.webkit.PermissionRequest;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.util.Base64;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;
import java.util.zip.GZIPInputStream;

/** Scrollio: the one-file app (assets/index.html) in a WebView. Links to sources open in the browser. */
public class MainActivity extends Activity {
    private WebView web;
    private MindBridge mind;   // the Echo's mind: a small language model run on the phone
    /** The read-aloud voice (assets/tts) is given to its frame under this https address, so its scripts, its worker and its model store all work. Nothing is fetched from that host. */
    private static final String ASSET_HOST = "appassets.androidplatform.net";
    /** round 121 (Jordan): "Enable landscape viewing". How the screen turns, kept on the phone: "turn" = with the phone, upright or sideways, even when the
     *  phone's own rotation is locked; "phone" = as the phone is set (its rotation lock decides); "upright" = always upright. Menu > Screen changes it. */
    private static final String TURN_DEFAULT = "turn";
    private SharedPreferences prefs() { return getSharedPreferences("readfeed", MODE_PRIVATE); }
    private void applyTurn(String mode) {
        setRequestedOrientation("upright".equals(mode) ? ActivityInfo.SCREEN_ORIENTATION_PORTRAIT
            : "phone".equals(mode) ? ActivityInfo.SCREEN_ORIENTATION_FULL_USER
            : ActivityInfo.SCREEN_ORIENTATION_SENSOR);   // with the phone: upright and both sideways ways, the phone's lock aside
    }

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        applyTurn(prefs().getString("turn", TURN_DEFAULT));   // round 121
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
        web.setWebChromeClient(new WebChromeClient() {
            /** round 134: eyes: the page asks for the front camera; Android asks the reader once, then the page is let in (the camera only). */
            @Override
            public void onPermissionRequest(final PermissionRequest request) {
                runOnUiThread(() -> {
                    boolean wantsCamera = false;
                    for (String r : request.getResources()) if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(r)) wantsCamera = true;
                    if (!wantsCamera) { request.deny(); return; }
                    if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) { request.grant(new String[] { PermissionRequest.RESOURCE_VIDEO_CAPTURE }); return; }
                    if (camAsk != null) camAsk.deny();
                    camAsk = request;
                    requestPermissions(new String[] { Manifest.permission.CAMERA }, REQ_CAMERA);
                });
            }
            @Override
            public void onPermissionRequestCanceled(PermissionRequest request) { if (camAsk == request) camAsk = null; }
        });
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri u = request.getUrl();
                String scheme = u.getScheme();
                if (ASSET_HOST.equals(u.getHost())) return false;   // the app's own files
                if ("http".equals(scheme) || "https".equals(scheme) || "mailto".equals(scheme)) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception e) { /* nothing can open it */ }
                    return true;
                }
                return false;
            }
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri u = request.getUrl();
                if (!"https".equals(u.getScheme()) || !ASSET_HOST.equals(u.getHost())) return null;   // everything else goes its usual way
                String p = u.getPath();
                if (p == null || p.contains("..") || !p.matches("/tts/[A-Za-z0-9_./-]{1,160}")) return missing();
                try {
                    InputStream in = getAssets().open(p.substring(1));
                    String mime = mimeOf(p);
                    WebResourceResponse r = new WebResourceResponse(mime, mime.startsWith("text/") || mime.equals("application/json") ? "utf-8" : null, in);
                    Map<String, String> h = new HashMap<>();
                    h.put("Access-Control-Allow-Origin", "*");
                    h.put("Cache-Control", "no-cache");
                    r.setResponseHeaders(h);
                    return r;
                } catch (IOException e) { return missing(); }
            }
        });
        web.addJavascriptInterface(new Library(), "ScrollioBridge");
        mind = new MindBridge(this, web);
        web.addJavascriptInterface(mind, "ScrollioMind");
        if (state == null) web.loadUrl("file:///android_asset/index.html"); else web.restoreState(state);
    }

    private static String mimeOf(String path) {
        if (path.endsWith(".html")) return "text/html";
        if (path.endsWith(".js") || path.endsWith(".mjs")) return "text/javascript";
        if (path.endsWith(".wasm")) return "application/wasm";
        if (path.endsWith(".json")) return "application/json";
        if (path.endsWith(".css")) return "text/css";
        return "application/octet-stream";
    }
    private static WebResourceResponse missing() {
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", new HashMap<String, String>(), new ByteArrayInputStream(new byte[0]));
    }

    /** Scrolio's library: the whole text of a quoted work, from the APK's assets (works/<key>.txt.gz), for the reading layer. */
    public class Library {
        /** round 160 (Readfeed 134): a hard click for a key press (Lil ol Ax: "Make a hard haptic click everytime a key is pressed").
         *  kind: "heavy" (the default), "click" or "tick": the phone's own predefined clicks (Android 10+); older phones get a short full-strength pulse. */
        @JavascriptInterface
        public void haptic(String kind) {
            try {
                Vibrator v = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
                if (v == null || !v.hasVibrator()) return;
                if (Build.VERSION.SDK_INT >= 29) {
                    int e = "tick".equals(kind) ? VibrationEffect.EFFECT_TICK : "click".equals(kind) ? VibrationEffect.EFFECT_CLICK : VibrationEffect.EFFECT_HEAVY_CLICK;
                    v.vibrate(VibrationEffect.createPredefined(e));
                } else if (Build.VERSION.SDK_INT >= 26) v.vibrate(VibrationEffect.createOneShot("tick".equals(kind) ? 10 : 24, 255));
                else v.vibrate("tick".equals(kind) ? 10 : 24);
            } catch (Exception ex) { /* no click on this phone */ }
        }
        /** round 121: how the screen turns ("turn", "phone", "upright"); null or "" only asks. */
        @JavascriptInterface
        public String orientation(String mode) {
            if (mode != null && mode.matches("turn|phone|upright")) {
                prefs().edit().putString("turn", mode).apply();
                final String m = mode; runOnUiThread(() -> applyTurn(m));
            }
            return prefs().getString("turn", TURN_DEFAULT);
        }
        @JavascriptInterface
        public String work(String key) {
            if (key == null || !key.matches("[a-z0-9-]{1,40}")) return "";
            // kept packed in the APK as works/<key>.txt.gzt (the Android build would unpack a .gz and store it larger); older builds: works/<key>.txt, or .txt.gz
            try (InputStream in = new GZIPInputStream(getAssets().open("works/" + key + ".txt.gzt"), 65536)) { return readAll(in); } catch (IOException e) { /* try the unpacked one */ }
            try (InputStream in = getAssets().open("works/" + key + ".txt")) { return readAll(in); } catch (IOException e) { /* try the packed one */ }
            try (InputStream in = new GZIPInputStream(getAssets().open("works/" + key + ".txt.gz"), 65536)) { return readAll(in); } catch (IOException e) { return ""; }
        }
        /** round 125: a textbook's figures, tables, headings and symbols (works/<key>.meta.gzt, packed); "" for a book with none. */
        @JavascriptInterface
        public String workMeta(String key) {
            if (key == null || !key.matches("[a-z0-9-]{1,40}")) return "";
            try (InputStream in = new GZIPInputStream(getAssets().open("works/" + key + ".meta.gzt"), 65536)) { return readAll(in); } catch (IOException e) { return ""; }
        }
        /** round 142: the library's sort for the Weaver: works/<name>.units.gzt (a book's sentences, clauses and phrases; or library-catalog, library-words), unpacked; "" if not here. */
        @JavascriptInterface
        public String units(String name) {
            if (name == null || !name.matches("[a-z0-9-]{1,40}")) return "";
            try (InputStream in = new GZIPInputStream(getAssets().open("works/" + name + ".units.gzt"), 65536)) { return readAll(in); } catch (IOException e) { return ""; }
        }
        /** A packed file of the app's own (the Echo's index), handed over in pieces: its size, then base64 slices. Read once, kept until its last piece is given. */
        private byte[] asset; private String assetPath = "";
        private synchronized byte[] assetBytes(String path) {
            if (path == null || !path.matches("echo/[A-Za-z0-9._-]{1,60}")) return null;
            if (asset != null && path.equals(assetPath)) return asset;
            try (InputStream in = getAssets().open(path)) { ByteArrayOutputStream out = new ByteArrayOutputStream(1 << 20); byte[] buf = new byte[65536]; int n; while ((n = in.read(buf)) > 0) out.write(buf, 0, n); asset = out.toByteArray(); assetPath = path; return asset; } catch (IOException e) { return null; }
        }
        @JavascriptInterface
        public int assetSize(String path) { byte[] b = assetBytes(path); return b == null ? 0 : b.length; }
        @JavascriptInterface
        public String assetChunk(String path, int off, int len) {
            byte[] b = assetBytes(path); if (b == null || off < 0 || len <= 0 || off >= b.length) return "";
            int n = Math.min(len, b.length - off); String s = Base64.encodeToString(b, off, n, Base64.NO_WRAP);
            if (off + n >= b.length) synchronized (this) { asset = null; assetPath = ""; }
            return s;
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

    private static final int REQ_CAMERA = 4108;
    private PermissionRequest camAsk;
    @Override
    public void onRequestPermissionsResult(int request, String[] perms, int[] results) {
        super.onRequestPermissionsResult(request, perms, results);
        if (request != REQ_CAMERA || camAsk == null) return;
        PermissionRequest r = camAsk; camAsk = null;
        if (results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED) r.grant(new String[] { PermissionRequest.RESOURCE_VIDEO_CAPTURE }); else r.deny();
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request == MindBridge.REQ_PICK && mind != null) mind.onPicked(result == RESULT_OK && data != null ? data.getData() : null);
    }
    @Override protected void onDestroy() { if (mind != null) mind.close(); super.onDestroy(); }

    @Override protected void onSaveInstanceState(Bundle out) { super.onSaveInstanceState(out); web.saveState(out); }
    @Override protected void onPause() { web.onPause(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); }
}
