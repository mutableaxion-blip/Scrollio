package io.scrollio.app;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ActivityInfo;
import android.content.pm.PackageManager;
import android.Manifest;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.util.Base64;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.zip.GZIPInputStream;
import org.json.JSONObject;

/** Scrollio: the one-file app (assets/index.html) in a WebView. Links to sources open in the browser. */
public class MainActivity extends Activity {
    private WebView web;
    private MindBridge mind;   // the Echo's mind: a small language model run on the phone
    private Voice voice;       // round 215: the phone's ear, for Leeriana's dictation
    private WebSquares squares;   // Readfeed 265: live web pages in the Grid's squares
    private ScreenRecord rec;     // Readfeed 281: the camera window records the screen (the Grid and you)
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
        FrameLayout root = new FrameLayout(this);   // Readfeed 265: the page, with the web squares' own views laid over it
        root.addView(web, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        setContentView(root);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(true);
        s.setTextZoom(100);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setWebChromeClient(new WebChromeClient() {
            /** round 134: eyes: the page asks for the front camera; Android asks the reader once, then the page is let in (the camera only).
             *  round 215: the microphone the same way (Leeriana's own ear listens through getUserMedia); anything else a page asks for is still refused. */
            @Override
            public void onPermissionRequest(final PermissionRequest request) {
                runOnUiThread(() -> {
                    List<String> want = new ArrayList<>(), need = new ArrayList<>();
                    for (String r : request.getResources()) {
                        String p = permissionFor(r); if (p == null) continue;
                        want.add(r); if (checkSelfPermission(p) != PackageManager.PERMISSION_GRANTED) need.add(p);
                    }
                    if (want.isEmpty()) { request.deny(); return; }
                    if (need.isEmpty()) { request.grant(want.toArray(new String[0])); return; }
                    if (pageAsk != null) pageAsk.deny();
                    pageAsk = request;
                    requestPermissions(need.toArray(new String[0]), REQ_PAGE);
                });
            }
            @Override
            public void onPermissionRequestCanceled(PermissionRequest request) { if (pageAsk == request) pageAsk = null; }
            /** Readfeed 258: a page's file box (your own books, the shelf's own picture) opens the phone's file picker; what is picked goes back to the page. */
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (fileBack != null) fileBack.onReceiveValue(null);
                fileBack = callback;
                Intent pick = new Intent(Intent.ACTION_GET_CONTENT);
                pick.addCategory(Intent.CATEGORY_OPENABLE);
                pick.setType("*/*");   // book files (EPUB, MOBI, FB2) have no type Android always knows, so every file is offered; the page reads what it can
                if (params != null && params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE) pick.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                try { startActivityForResult(Intent.createChooser(pick, null), REQ_FILE); }
                catch (Exception e) { fileBack = null; callback.onReceiveValue(null); return false; }
                return true;
            }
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
                if (p != null && p.startsWith("/rec/")) { WebResourceResponse r = rec == null ? null : rec.serve(p); return r != null ? r : missing(); }   // Readfeed 281: a finished screen recording, for the page to keep as a video square
                if (p == null || p.contains("..") || !(p.matches("/tts/[A-Za-z0-9_./-]{1,160}") || p.matches("/works/[a-z0-9-]{1,40}\\.(units|txt)\\.gzt"))) return missing();   // Readfeed 228: + a book's sort and text, for the sorts worker (fetched as bytes; the worker gunzips)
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
        voice = new Voice();
        web.addJavascriptInterface(voice, "LeerianaVoice");   // round 215: the name Leeriana's 🎤 already knocks on
        squares = new WebSquares(this, root, web);
        web.addJavascriptInterface(squares, "ReadfeedWeb");   // Readfeed 265: web squares on the Grid
        rec = new ScreenRecord(this, web);
        web.addJavascriptInterface(rec, "ReadfeedRec");   // Readfeed 281: screen recording for the camera window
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
        /** round 225 (the blob pool; the owner: "make sure the happiness is as strong as it can be when throwing a blob", then "Haptic and animation"):
         *  a short composed feeling for each thing a finger does to a drop. name: "press" (the finger lands: the lightest tick) · "hold" (a card opens: a soft swell
         *  ending in a tick) · "home" (let go, sprang back, nothing taken: two small low ticks, the second fainter) · "back" (up a level: a quick fall) ·
         *  "open" (into its kinds: a quick rise ending in a click) · "throw" (taken: up off the finger, a beat of flight, down, and a full hit); any other name does nothing.
         *  Only the throw reaches full strength, and it is the longest: nothing else may feel like it.
         *  Each row is { primitive, strength in hundredths, ms of quiet before it }: c12 wants Android 12's primitives (thud, low tick), c11 only Android 11's.
         *  A composition plays only where the phone says it has every primitive in it (and, on Android 12+, that it lasts under 400 ms); otherwise a waveform
         *  shaped like it (ms, 0..255) where the motor's strength can be set; otherwise the phone's own tick/click, or the bare on/off pattern (off, on, off, on …). */
        @JavascriptInterface
        public void hapticPlay(String name) {
            try {
                if (name == null) return;
                final int TICK = VibrationEffect.Composition.PRIMITIVE_TICK, LOW = VibrationEffect.Composition.PRIMITIVE_LOW_TICK, CLICK = VibrationEffect.Composition.PRIMITIVE_CLICK,
                    THUD = VibrationEffect.Composition.PRIMITIVE_THUD, RISE = VibrationEffect.Composition.PRIMITIVE_QUICK_RISE, FALL = VibrationEffect.Composition.PRIMITIVE_QUICK_FALL;
                int[][] c12 = null, c11; long[] wt, old; int[] wa; int pre = -1;
                switch (name) {
                    case "press": c11 = new int[][]{{TICK, 30, 0}};
                        wt = new long[]{10}; wa = new int[]{50}; old = new long[]{0, 10}; pre = VibrationEffect.EFFECT_TICK; break;
                    case "hold": c11 = new int[][]{{RISE, 25, 0}, {TICK, 50, 0}};
                        wt = new long[]{20, 20, 20, 20, 30, 10}; wa = new int[]{20, 40, 65, 90, 0, 140}; old = new long[]{0, 18}; pre = VibrationEffect.EFFECT_CLICK; break;
                    case "home": c12 = new int[][]{{LOW, 50, 0}, {LOW, 25, 70}}; c11 = new int[][]{{TICK, 40, 0}, {TICK, 20, 70}};
                        wt = new long[]{14, 70, 10}; wa = new int[]{70, 0, 35}; old = new long[]{0, 12, 70, 8}; break;
                    case "back": c11 = new int[][]{{FALL, 60, 0}};
                        wt = new long[]{15, 15, 20, 25}; wa = new int[]{150, 100, 60, 25}; old = new long[]{0, 20}; pre = VibrationEffect.EFFECT_CLICK; break;
                    case "open": c11 = new int[][]{{RISE, 50, 0}, {CLICK, 70, 0}};
                        wt = new long[]{25, 25, 25, 25, 10, 14}; wa = new int[]{25, 50, 85, 120, 0, 190}; old = new long[]{0, 10, 45, 22}; break;
                    case "throw": c12 = new int[][]{{RISE, 80, 0}, {THUD, 100, 50}, {CLICK, 100, 0}}; c11 = new int[][]{{RISE, 80, 0}, {FALL, 100, 50}, {CLICK, 100, 0}};
                        wt = new long[]{20, 20, 20, 25, 25, 50, 20, 20, 35}; wa = new int[]{40, 75, 115, 160, 200, 0, 110, 170, 255}; old = new long[]{0, 40, 60, 70}; break;
                    default: return;
                }
                Vibrator v = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
                if (v == null || !v.hasVibrator()) return;
                if (Build.VERSION.SDK_INT >= 30) for (int[][] c : new int[][][]{c12, c11}) {
                    if (c == null || (c == c12 && Build.VERSION.SDK_INT < 31)) continue;
                    int[] ids = new int[c.length]; int ms = 0;
                    for (int i = 0; i < c.length; i++) { ids[i] = c[i][0]; ms += c[i][2]; }
                    if (!v.areAllPrimitivesSupported(ids)) continue;
                    if (Build.VERSION.SDK_INT >= 31) { for (int d : v.getPrimitiveDurations(ids)) ms += d; if (ms > 400) continue; }   // each phone's primitives have their own lengths
                    VibrationEffect.Composition k = VibrationEffect.startComposition();
                    for (int[] p : c) k.addPrimitive(p[0], p[1] / 100f, p[2]);
                    v.vibrate(k.compose()); return;
                }
                if (Build.VERSION.SDK_INT >= 26 && v.hasAmplitudeControl()) v.vibrate(VibrationEffect.createWaveform(wt, wa, -1));
                else if (Build.VERSION.SDK_INT >= 29 && pre >= 0) v.vibrate(VibrationEffect.createPredefined(pre));
                else if (Build.VERSION.SDK_INT >= 26) v.vibrate(VibrationEffect.createWaveform(old, -1));
                else v.vibrate(old, -1);
            } catch (Throwable ex) { /* no such feeling on this phone; nothing is ever thrown into the page */ }
        }
        /** round 226 (Jordan: "Make the hidden rail buttons thicker. Please. Or if you can do something else, that would be great, because on the Samsung Tab 11,
         *  it's not, they won't open consistently."): the page's edge tabs (the bar's, the levers', the rails') hang at the left and right edges, where Android's
         *  back gesture starts, so a touch on a tab could go to the system instead of the page. json: [[x, y, w, h], ...], each tab's place in the page's CSS px;
         *  each becomes a rectangle in the WebView's own pixels (CSS px times the screen's density: the page is at initial-scale=1, user-scalable=no) that the
         *  back gesture leaves to the page (Android 10+; the system honours at most 200 dp of these per edge, from the bottom up, and never the very bottom, so
         *  the page sends at most 190 CSS px per edge, the rails' first). "[]" clears them; a list with no good rectangle in it, or not a list, changes nothing.
         *  Bad input is ignored; nothing is ever thrown into the page. */
        @JavascriptInterface
        public void gestureExclude(String json) {
            try {
                if (json == null || json.length() > 20000 || Build.VERSION.SDK_INT < 29) return;
                final float k = getResources().getDisplayMetrics().density;
                if (!(k > 0) || Float.isInfinite(k)) return;
                org.json.JSONArray a = new org.json.JSONArray(json);
                final List<android.graphics.Rect> out = new ArrayList<>();
                for (int i = 0; i < a.length() && out.size() < 32; i++) {
                    org.json.JSONArray q = a.optJSONArray(i); if (q == null || q.length() < 4) continue;
                    double x = q.optDouble(0), y = q.optDouble(1), w = q.optDouble(2), h = q.optDouble(3);
                    if (!(Math.abs(x) < 1e6 && Math.abs(y) < 1e6 && w > 0 && w < 1e6 && h > 0 && h < 1e6)) continue;   // NaN, a missing number, or nonsense: skipped
                    out.add(new android.graphics.Rect((int) Math.floor(x * k), (int) Math.floor(y * k), (int) Math.ceil((x + w) * k), (int) Math.ceil((y + h) * k)));
                }
                if (out.isEmpty() && a.length() > 0) return;   // rows, but not one a rectangle: the last exclusion stays
                runOnUiThread(() -> {
                    try {
                        final int W = web.getWidth(), H = web.getHeight(); final List<android.graphics.Rect> in = new ArrayList<>();
                        for (android.graphics.Rect r : out) if (W > 0 && H > 0 && r.intersect(0, 0, W, H)) in.add(r);   // kept to the WebView
                        new Api29().exclude(web, in);
                    } catch (Throwable ex) { /* the system would not take them: the tabs still work by touch */ }
                });
            } catch (Throwable ex) { /* not a list of rectangles: nothing changes */ }
        }
        /** round 226: the one call that exists only on Android 10+ (API 29), in a class of its own, so that on Android 7-9 class Library never names a method
         *  the system lacks; gestureExclude() only reaches it at SDK_INT >= 29. */
        private final class Api29 {
            void exclude(View v, List<android.graphics.Rect> r) { v.setSystemGestureExclusionRects(r); }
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

    /** The Android permission behind what a page asks for: the camera for pictures, the microphone for sound; null for anything else (never given). */
    private static String permissionFor(String resource) {
        if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(resource)) return Manifest.permission.CAMERA;
        if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(resource)) return Manifest.permission.RECORD_AUDIO;
        return null;
    }
    private static final int REQ_PAGE = 4108, REQ_VOICE = 4109, REQ_FILE = 4110;
    private PermissionRequest pageAsk;
    private ValueCallback<Uri[]> fileBack;   // Readfeed 258: the page waiting for a picked file
    @Override
    public void onRequestPermissionsResult(int request, String[] perms, int[] results) {
        super.onRequestPermissionsResult(request, perms, results);
        if (request == REQ_VOICE) { if (voice != null) voice.asked(results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED); return; }
        if (request != REQ_PAGE || pageAsk == null) return;
        PermissionRequest r = pageAsk; pageAsk = null;
        List<String> ok = new ArrayList<>();
        for (String res : r.getResources()) { String p = permissionFor(res); if (p != null && checkSelfPermission(p) == PackageManager.PERMISSION_GRANTED) ok.add(res); }
        if (ok.isEmpty()) r.deny(); else r.grant(ok.toArray(new String[0]));
    }

    /** round 215 (Readfeed 185; Jordan, 2026-12-02: “Can you fix dictation too it says it's not allowed”): the phone's own ear.
     *  Leeriana's 🎤 (on the writing page, on the keys under every box, in the Weaver, in Scroll Strips) asks window.LeerianaVoice.listen(lang) and hears back on
     *  window.LeerianaEar: the door it knows from the Leeriana app. Here that door was shut: the WebView's own Web Speech has no recognizer on Android, so every 🎤
     *  only ever said "Dictation: not-allowed". This is the phone's speech recognizer under that name, given to every frame of the page. What it hears goes to the
     *  top page as window.__earEvent({ t, v }), and Readfeed (round 215) hands it on to every frame: t = "partial" (the words so far) · "result" (a round's words)
     *  · "state" ("asking" while Android asks the reader for the microphone, then listening starts by itself; "ended" after a round) · "error" (a message: one
     *  that says "not allowed" or "no speech recognizer" stops the keys, any other makes them listen again, as the Leeriana app's do). A round ends at a pause;
     *  Leeriana asks again until 🎤 is tapped. Nothing is recorded here: the sound goes only to the recognizer the phone already has. */
    public class Voice {
        private SpeechRecognizer rec; private boolean live; private String waiting, badLang = "";
        @JavascriptInterface public void listen(String lang) { final String l = lang == null ? "" : lang.trim(); runOnUiThread(() -> start(l)); }
        @JavascriptInterface public void stopListening() { runOnUiThread(() -> { live = false; waiting = null; if (rec != null) try { rec.cancel(); } catch (Exception e) { /* already quiet */ } }); }
        private void start(String l) {
            if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
                waiting = l; ear("state", "asking"); requestPermissions(new String[] { Manifest.permission.RECORD_AUDIO }, REQ_VOICE); return;
            }
            if (!SpeechRecognizer.isRecognitionAvailable(MainActivity.this)) { ear("error", "no speech recognizer on this phone"); return; }
            try {
                if (rec == null) { rec = SpeechRecognizer.createSpeechRecognizer(MainActivity.this); rec.setRecognitionListener(ears); }
                Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
                i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
                i.putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, getPackageName());
                i.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
                i.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
                String lang = l.replace('_', '-');   // the keys' language ("en-US"); a language the recognizer refused is left out, and the phone's own is used
                if (lang.matches("[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*") && !lang.equalsIgnoreCase(badLang)) { i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang); i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, lang); } else lang = "";
                langAsked = lang; live = true; rec.cancel(); rec.startListening(i);
            } catch (Exception e) { live = false; ear("error", "the recognizer could not start: " + e.getMessage()); }
        }
        private String langAsked = "";   // the language this round was asked in ("" for the phone's own)
        /** Android's answer to the microphone question (REQ_VOICE): once it is allowed, listening starts by itself. */
        void asked(boolean granted) { String l = waiting; waiting = null; if (granted) { if (l != null) start(l); } else ear("error", "not allowed: the microphone was refused (9)"); }
        void close() { live = false; if (rec != null) try { rec.destroy(); } catch (Exception e) { /* gone */ } rec = null; }
        private String first(Bundle b, String key) { if (b == null) return ""; ArrayList<String> a = b.getStringArrayList(key); return a != null && !a.isEmpty() && a.get(0) != null ? a.get(0) : ""; }
        private final RecognitionListener ears = new RecognitionListener() {
            @Override public void onReadyForSpeech(Bundle params) { }
            @Override public void onBeginningOfSpeech() { }
            @Override public void onRmsChanged(float rmsdB) { }
            @Override public void onBufferReceived(byte[] buffer) { }
            @Override public void onEndOfSpeech() { }
            @Override public void onPartialResults(Bundle b) {
                if (!live) return;
                String t = (first(b, SpeechRecognizer.RESULTS_RECOGNITION) + " " + first(b, "android.speech.extra.UNSTABLE_TEXT")).trim();
                if (!t.isEmpty()) ear("partial", t);
            }
            @Override public void onResults(Bundle b) {
                if (!live) return; live = false;
                String t = first(b, SpeechRecognizer.RESULTS_RECOGNITION).trim();
                if (!t.isEmpty()) ear("result", t);
                ear("state", "ended");
            }
            @Override public void onError(int code) {
                if (!live) return; live = false;
                if ((code == SpeechRecognizer.ERROR_LANGUAGE_NOT_SUPPORTED || code == SpeechRecognizer.ERROR_LANGUAGE_UNAVAILABLE) && !langAsked.isEmpty()) { badLang = langAsked; start(""); return; }   // once more, in the phone's own language
                ear("error", errorText(code));
            }
            @Override public void onEvent(int type, Bundle params) { }
        };
        private void ear(String t, String v) {
            JSONObject o = new JSONObject();
            try { o.put("t", t); o.put("v", v == null ? "" : v); } catch (Exception e) { return; }
            final String js = "window.__earEvent&&window.__earEvent(" + JSONObject.quote(o.toString()) + ")";
            web.post(() -> web.evaluateJavascript(js, null));
        }
    }
    /** The recognizer's error codes, in words Leeriana's keys read ("not allowed" and "no speech recognizer" stop them; "no match" and "speech timeout" are a quiet round). */
    static String errorText(int code) {
        switch (code) {
            case SpeechRecognizer.ERROR_NETWORK_TIMEOUT: return "network timeout (1)";
            case SpeechRecognizer.ERROR_NETWORK: return "network (2)";
            case SpeechRecognizer.ERROR_AUDIO: return "audio (3)";
            case SpeechRecognizer.ERROR_SERVER: return "server (4)";
            case SpeechRecognizer.ERROR_CLIENT: return "client (5)";
            case SpeechRecognizer.ERROR_SPEECH_TIMEOUT: return "speech timeout (6)";
            case SpeechRecognizer.ERROR_NO_MATCH: return "no match (7)";
            case SpeechRecognizer.ERROR_RECOGNIZER_BUSY: return "recognizer busy (8)";
            case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS: return "not allowed: insufficient permissions (9)";
            case SpeechRecognizer.ERROR_TOO_MANY_REQUESTS: return "too many requests (10)";
            case SpeechRecognizer.ERROR_SERVER_DISCONNECTED: return "server disconnected (11)";
            case SpeechRecognizer.ERROR_LANGUAGE_NOT_SUPPORTED: return "not allowed: that language is not supported (12)";
            case SpeechRecognizer.ERROR_LANGUAGE_UNAVAILABLE: return "not allowed: that language is not on the phone (13)";
            default: return "error " + code;
        }
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request == ScreenRecord.REQ && rec != null) { rec.onResult(result, data); return; }   // Readfeed 281
        if (request == MindBridge.REQ_PICK && mind != null) mind.onPicked(result == RESULT_OK && data != null ? data.getData() : null);
        if (request == REQ_FILE && fileBack != null) {   // Readfeed 258: the page's file box gets what was picked
            Uri[] got = null;
            if (result == RESULT_OK && data != null) {
                if (data.getClipData() != null) { int n = data.getClipData().getItemCount(); got = new Uri[n]; for (int i = 0; i < n; i++) got[i] = data.getClipData().getItemAt(i).getUri(); }
                else if (data.getData() != null) got = new Uri[] { data.getData() };
            }
            fileBack.onReceiveValue(got); fileBack = null;
        }
    }
    @Override protected void onDestroy() { if (rec != null) rec.close(); if (squares != null) squares.closeAllNow(); if (voice != null) voice.close(); if (mind != null) mind.close(); super.onDestroy(); }

    @Override protected void onSaveInstanceState(Bundle out) { super.onSaveInstanceState(out); web.saveState(out); }
    @Override protected void onPause() { if (squares != null) squares.pauseAll(); web.onPause(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); }
}
