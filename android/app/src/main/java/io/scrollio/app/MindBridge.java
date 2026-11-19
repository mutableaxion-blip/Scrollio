package io.scrollio.app;

import android.app.Activity;
import android.app.ActivityManager;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.os.Build;
import android.provider.OpenableColumns;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import com.google.ai.edge.litertlm.Backend;
import com.google.ai.edge.litertlm.Contents;
import com.google.ai.edge.litertlm.Conversation;
import com.google.ai.edge.litertlm.ConversationConfig;
import com.google.ai.edge.litertlm.Engine;
import com.google.ai.edge.litertlm.EngineConfig;
import com.google.ai.edge.litertlm.Message;
import com.google.ai.edge.litertlm.MessageCallback;
import com.google.ai.edge.litertlm.SamplerConfig;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * The Echo's mind: a small language model that runs on the phone itself (LiteRT-LM).
 * The page asks through this bridge; what happens comes back as events to window.__mindEvent:
 *   {t:"dl", id, got, total, state:"run|done|paused|error", err}   a model file arriving (downloaded, or brought in from a file)
 *   {t:"load", id, state:"start|ready|error|closed", backend, ms, err}
 *   {t:"tok", id, s}   {t:"end", id, n, ms, tps}   {t:"err", id, err}   an answer, piece by piece
 *   {t:"sha", id, sha}   the SHA-256 of a model file, once it is whole
 * Model files live in the app's own folder (files/minds). Nothing is sent anywhere: the only network use is fetching a model file.
 */
public class MindBridge {
    static final int REQ_PICK = 4107;
    private static final String HOST = "https://huggingface.co/";     // model files come from here and nowhere else
    private static final long ANSWER_SECONDS = 240;
    private final Activity act;
    private final WebView web;
    private final ExecutorService work = Executors.newSingleThreadExecutor();   // waking and answering, one thing at a time
    private final ExecutorService net = Executors.newSingleThreadExecutor();    // fetching and copying model files
    private final Map<String, AtomicBoolean> stops = new ConcurrentHashMap<>();
    private final StringBuilder tokBuf = new StringBuilder();
    private volatile Engine engine;
    private volatile Conversation talking;
    private volatile String loadedId = "", loadedBackend = "", crashed = "";
    private volatile boolean loading, tokPosted;
    private volatile String pickId, pickFile;
    private int keepOn;

    MindBridge(Activity a, WebView w) {
        act = a; web = w;
        File mark = new File(dir(), ".waking");                          // left behind only if waking a mind took the whole app down last time
        if (mark.isFile()) { try (FileInputStream in = new FileInputStream(mark)) { byte[] b = new byte[64]; int n = in.read(b); crashed = n > 0 ? new String(b, 0, n, StandardCharsets.UTF_8) : "gpu"; } catch (Exception e) { crashed = "gpu"; } mark.delete(); }
    }

    private File dir() { File d = new File(act.getFilesDir(), "minds"); if (!d.isDirectory()) d.mkdirs(); return d; }
    private static boolean okName(String s) { return s != null && s.matches("[A-Za-z0-9._-]{1,80}") && !s.startsWith("."); }
    private static boolean okId(String s) { return s != null && s.matches("[a-z0-9-]{1,24}"); }
    private static String why(Throwable t) { String m = t.getMessage(); return t.getClass().getSimpleName() + (m == null ? "" : ": " + (m.length() > 300 ? m.substring(0, 300) : m)); }

    private void send(JSONObject o) { final String js = "window.__mindEvent&&window.__mindEvent(" + JSONObject.quote(o.toString()) + ")"; web.post(() -> web.evaluateJavascript(js, null)); }
    private void ev(Object... kv) { try { JSONObject o = new JSONObject(); for (int i = 0; i + 1 < kv.length; i += 2) o.put((String) kv[i], kv[i + 1]); send(o); } catch (Exception e) { /* an event lost is not worth a crash */ } }
    private void screenOn(boolean on) { act.runOnUiThread(() -> { keepOn += on ? 1 : -1; if (keepOn > 0) act.getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); else { keepOn = 0; act.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); } }); }

    /** What is on the phone: for each model asked about, whether its file is whole, how much of it has arrived; which mind is awake; room left. */
    @JavascriptInterface
    public String info(String modelsJson) {
        try {
            JSONObject o = new JSONObject(); JSONArray out = new JSONArray(), in = new JSONArray(modelsJson == null ? "[]" : modelsJson);
            for (int i = 0; i < in.length(); i++) {
                JSONObject m = in.getJSONObject(i); String id = m.optString("id"), file = m.optString("file"); if (!okId(id) || !okName(file)) continue;
                File f = new File(dir(), file), p = new File(dir(), file + ".part"); boolean have = f.isFile() && f.length() > 0;
                out.put(new JSONObject().put("id", id).put("have", have).put("got", have ? f.length() : p.isFile() ? p.length() : 0).put("bytes", have ? f.length() : m.optLong("bytes", 0)));
            }
            o.put("api", 1).put("models", out).put("loaded", loadedId).put("backend", loadedBackend).put("loading", loading).put("crashed", crashed).put("free", dir().getUsableSpace()).put("sdk", Build.VERSION.SDK_INT);
            try { ActivityManager.MemoryInfo mi = new ActivityManager.MemoryInfo(); ((ActivityManager) act.getSystemService(Context.ACTIVITY_SERVICE)).getMemoryInfo(mi); o.put("ram", mi.totalMem); } catch (Exception e) { /* not told */ }
            try { ConnectivityManager cm = (ConnectivityManager) act.getSystemService(Context.CONNECTIVITY_SERVICE); NetworkCapabilities nc = cm.getNetworkCapabilities(cm.getActiveNetwork()); if (nc != null) o.put("wifi", nc.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) || nc.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET)); } catch (Exception e) { /* not told */ }
            return o.toString();
        } catch (Exception e) { return "{\"api\":1,\"models\":[]}"; }
    }

    /** Fetches a model file, taking up where an earlier try left off. */
    @JavascriptInterface
    public void download(final String id, final String url, final String file, final double bytes) {
        if (!okId(id) || !okName(file) || url == null || !url.startsWith(HOST)) { ev("t", "dl", "id", String.valueOf(id), "state", "error", "err", "not a model address"); return; }
        final AtomicBoolean stop = new AtomicBoolean(false); AtomicBoolean old = stops.put(id, stop); if (old != null) old.set(true);
        net.execute(() -> {
            File part = new File(dir(), file + ".part"), full = new File(dir(), file); long have = part.isFile() ? part.length() : 0, total = (long) bytes; screenOn(true);
            try {
                if (full.isFile() && full.length() > 0) { ev("t", "dl", "id", id, "got", full.length(), "total", full.length(), "state", "done"); return; }
                long need = Math.max(0, (long) bytes - have); if (need > 0 && dir().getUsableSpace() < need + 300000000L) throw new java.io.IOException("not enough room on this phone");
                HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection(); c.setConnectTimeout(20000); c.setReadTimeout(45000); c.setRequestProperty("User-Agent", "Readfeed-Echo");
                if (have > 0) c.setRequestProperty("Range", "bytes=" + have + "-");
                int code = c.getResponseCode();
                if (code == 416 && have > 0) { c.disconnect(); if (!part.renameTo(full)) throw new java.io.IOException("could not keep the file"); ev("t", "dl", "id", id, "got", have, "total", have, "state", "done"); hash(id, full); return; }
                if (code == 200) have = 0; else if (code != 206) throw new java.io.IOException("the server answered " + code);
                long len = c.getContentLengthLong(); if (len > 0) total = have + len;
                try (InputStream in = c.getInputStream(); FileOutputStream out = new FileOutputStream(part, have > 0)) {
                    byte[] buf = new byte[1 << 16]; int n; long last = 0;
                    while ((n = in.read(buf)) > 0) {
                        if (stop.get()) { ev("t", "dl", "id", id, "got", have, "total", total, "state", "paused"); return; }
                        out.write(buf, 0, n); have += n; long now = System.currentTimeMillis(); if (now - last > 400) { last = now; ev("t", "dl", "id", id, "got", have, "total", total, "state", "run"); }
                    }
                }
                if (total > 0 && have < total) throw new java.io.IOException("the connection was cut; start it again and it goes on from here");
                if (!part.renameTo(full)) throw new java.io.IOException("could not keep the file");
                ev("t", "dl", "id", id, "got", have, "total", have, "state", "done"); hash(id, full);
            } catch (Throwable t) { ev("t", "dl", "id", id, "got", have, "total", total, "state", "error", "err", why(t)); }
            finally { screenOn(false); stops.remove(id, stop); }
        });
    }

    private void hash(String id, File f) {
        try (FileInputStream in = new FileInputStream(f)) {
            MessageDigest md = MessageDigest.getInstance("SHA-256"); byte[] buf = new byte[1 << 20]; int n; while ((n = in.read(buf)) > 0) md.update(buf, 0, n);
            StringBuilder sb = new StringBuilder(); for (byte b : md.digest()) sb.append(String.format("%02x", b)); ev("t", "sha", "id", id, "sha", sb.toString());
        } catch (Throwable t) { /* the check is a courtesy */ }
    }

    @JavascriptInterface
    public void cancel(String id) { AtomicBoolean s = id == null ? null : stops.get(id); if (s != null) s.set(true); }

    @JavascriptInterface
    public void remove(final String id, final String file) {
        if (!okId(id) || !okName(file)) return; cancel(id);
        work.execute(() -> { if (id.equals(loadedId)) closeEngine(); new File(dir(), file).delete(); new File(dir(), file + ".part").delete(); });
    }

    /** Wakes a mind: on the graphics chip if asked and able, else on the processor. Can take a while the first time. */
    @JavascriptInterface
    public void load(final String id, final String file, final String backend) {
        if (!okId(id) || !okName(file)) { ev("t", "load", "id", String.valueOf(id), "state", "error", "err", "no such mind"); return; }
        loading = true; ev("t", "load", "id", id, "state", "start");
        work.execute(() -> {
            File f = new File(dir(), file), mark = new File(dir(), ".waking"); long t0 = System.currentTimeMillis(); Throwable last = null;
            try {
                if (!f.isFile()) throw new java.io.FileNotFoundException("its file is not on this phone");
                closeEngine();
                String[] order = "cpu".equals(backend) ? new String[] { "cpu" } : new String[] { "gpu", "cpu" };
                for (String b : order) {
                    try {
                        try (FileOutputStream m = new FileOutputStream(mark)) { m.write(b.getBytes(StandardCharsets.UTF_8)); }
                        Engine e = new Engine(new EngineConfig(f.getPath(), "gpu".equals(b) ? new Backend.GPU() : new Backend.CPU(null, null), null, null, null, null, act.getCacheDir().getPath()));
                        e.initialize(); mark.delete(); engine = e; loadedId = id; loadedBackend = b; loading = false;
                        ev("t", "load", "id", id, "state", "ready", "backend", b, "ms", System.currentTimeMillis() - t0); return;
                    } catch (Throwable t) { last = t; mark.delete(); }
                }
                throw last == null ? new IllegalStateException("it would not wake") : last;
            } catch (Throwable t) { loading = false; ev("t", "load", "id", id, "state", "error", "err", why(t)); }
        });
    }

    @JavascriptInterface
    public void unload() { work.execute(() -> { closeEngine(); ev("t", "load", "id", "", "state", "closed"); }); }

    private void closeEngine() {
        Conversation c = talking; if (c != null) { try { c.cancelProcess(); } catch (Throwable t) { /* gone already */ } }
        Engine e = engine; engine = null; loadedId = ""; loadedBackend = ""; if (e != null) { try { e.close(); } catch (Throwable t) { /* gone already */ } }
    }

    /** One question to the mind that is awake. Its answer streams back; nothing of it is kept here. */
    @JavascriptInterface
    public void ask(final String reqId, final String system, final String prompt, final double temp, final double topK, final double topP) {
        if (reqId == null) return;
        work.execute(() -> {
            Engine e = engine; if (e == null) { ev("t", "err", "id", reqId, "err", "no mind is awake"); return; }
            final long t0 = System.currentTimeMillis(); final int[] n = { 0 }; final Throwable[] err = { null }; final CountDownLatch done = new CountDownLatch(1);
            try {
                SamplerConfig sampler = new SamplerConfig(Math.max(1, (int) topK), Math.min(1, Math.max(0, topP)), Math.max(0, temp), (int) (System.nanoTime() & 0x3fffffff) + 1);
                Conversation c = e.createConversation(new ConversationConfig(Contents.Companion.of(system == null ? "" : system), new ArrayList<Message>(), new ArrayList<>(), sampler));
                talking = c;
                try {
                    c.sendMessageAsync(prompt == null ? "" : prompt, new MessageCallback() {
                        @Override public void onMessage(Message message) { String s = String.valueOf(message); if (!s.isEmpty()) { n[0]++; token(reqId, s); } }
                        @Override public void onDone() { done.countDown(); }
                        @Override public void onError(Throwable throwable) { err[0] = throwable; done.countDown(); }
                    });
                    if (!done.await(ANSWER_SECONDS, TimeUnit.SECONDS)) { try { c.cancelProcess(); } catch (Throwable t) { /* stopping anyway */ } err[0] = new IllegalStateException("it took too long"); done.await(5, TimeUnit.SECONDS); }
                } finally { talking = null; try { c.close(); } catch (Throwable t) { /* closed already */ } }
                flushTokens(reqId); long ms = Math.max(1, System.currentTimeMillis() - t0);
                if (err[0] != null && n[0] == 0) ev("t", "err", "id", reqId, "err", why(err[0])); else ev("t", "end", "id", reqId, "n", n[0], "ms", ms, "tps", Math.round(n[0] * 10000.0 / ms) / 10.0);
            } catch (Throwable t) { talking = null; ev("t", "err", "id", reqId, "err", why(t)); }
        });
    }

    private void token(final String reqId, String s) {                  // pieces are gathered for a moment, so the page is not woken fifty times a second
        synchronized (tokBuf) { tokBuf.append(s); if (tokPosted) return; tokPosted = true; }
        web.postDelayed(() -> flushTokens(reqId), 60);
    }
    private void flushTokens(String reqId) { String s; synchronized (tokBuf) { s = tokBuf.toString(); tokBuf.setLength(0); tokPosted = false; } if (!s.isEmpty()) ev("t", "tok", "id", reqId, "s", s); }

    @JavascriptInterface
    public void stop() { Conversation c = talking; if (c != null) { try { c.cancelProcess(); } catch (Throwable t) { /* nothing was running */ } } }

    /** Brings a model in from a file already on the phone (the system's file chooser). */
    @JavascriptInterface
    public void pick(String id, String file) {
        if (!okId(id) || !okName(file)) return; pickId = id; pickFile = file;
        act.runOnUiThread(() -> { try { Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT); i.addCategory(Intent.CATEGORY_OPENABLE); i.setType("*/*"); act.startActivityForResult(i, REQ_PICK); } catch (Exception e) { ev("t", "dl", "id", pickId, "state", "error", "err", why(e)); } });
    }

    void onPicked(final Uri uri) {
        final String id = pickId, file = pickFile; pickId = null; pickFile = null; if (uri == null || id == null || file == null) return;
        final AtomicBoolean stop = new AtomicBoolean(false); AtomicBoolean old = stops.put(id, stop); if (old != null) old.set(true);
        net.execute(() -> {
            File tmp = new File(dir(), file + ".in"), full = new File(dir(), file); long have = 0, total = 0; screenOn(true);
            try {
                try (Cursor q = act.getContentResolver().query(uri, new String[] { OpenableColumns.SIZE }, null, null, null)) { if (q != null && q.moveToFirst() && !q.isNull(0)) total = q.getLong(0); } catch (Exception e) { /* size not told */ }
                if (total > 0 && dir().getUsableSpace() < total + 300000000L) throw new java.io.IOException("not enough room on this phone");
                try (InputStream in = act.getContentResolver().openInputStream(uri); FileOutputStream out = new FileOutputStream(tmp)) {
                    if (in == null) throw new java.io.IOException("the file could not be opened");
                    byte[] buf = new byte[1 << 16]; int n; long last = 0;
                    while ((n = in.read(buf)) > 0) { if (stop.get()) { tmp.delete(); ev("t", "dl", "id", id, "got", 0, "total", total, "state", "paused"); return; } out.write(buf, 0, n); have += n; long now = System.currentTimeMillis(); if (now - last > 400) { last = now; ev("t", "dl", "id", id, "got", have, "total", total, "state", "run"); } }
                }
                if (have < 1000000) throw new java.io.IOException("that file is too small to be a mind");
                full.delete(); new File(dir(), file + ".part").delete(); if (!tmp.renameTo(full)) throw new java.io.IOException("could not keep the file");
                ev("t", "dl", "id", id, "got", have, "total", have, "state", "done"); hash(id, full);
            } catch (Throwable t) { tmp.delete(); ev("t", "dl", "id", id, "got", have, "total", total, "state", "error", "err", why(t)); }
            finally { screenOn(false); stops.remove(id, stop); }
        });
    }

    void close() { for (AtomicBoolean s : stops.values()) s.set(true); work.execute(this::closeEngine); }
}
