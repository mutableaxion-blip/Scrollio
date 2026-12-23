package io.scrollio.app;

import android.app.Activity;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.hardware.display.DisplayManager;
import android.hardware.display.VirtualDisplay;
import android.media.MediaRecorder;
import android.media.projection.MediaProjection;
import android.media.projection.MediaProjectionManager;
import android.Manifest;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.provider.MediaStore;
import android.util.DisplayMetrics;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import java.io.File;
import java.io.FileInputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.HashMap;
import java.util.Map;
import org.json.JSONObject;

/** Readfeed 281 (Jordan, 2026-12-22: "record simultaneously what you're working on in the grid and then yourself"). The camera window's
 *  "Grid and you" and "Only the Grid": the phone records its own screen (Android asks the reader each time), so the camera window, which floats
 *  on the page, is in the film with the Grid. The page calls window.ReadfeedRec.start(mic) and .stop(); when the film is finished the page hears
 *  window.ReadfeedCam.native("saved", address) and takes the film as a video square, read from that address (the app's own files, nothing sent
 *  anywhere). A copy also goes to the phone's Gallery (Movies/Readfeed), on Android 10 and later. */
public class ScreenRecord {
    static final int REQ = 4111;
    static final String HOST = "appassets.androidplatform.net";
    private final Activity act;
    private final WebView web;
    private boolean mic;

    ScreenRecord(Activity act, WebView web) { this.act = act; this.web = web; }

    @JavascriptInterface public void start(boolean withMic) {
        act.runOnUiThread(() -> {
            if (RecordService.running) return;
            mic = withMic && act.checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED;
            MediaProjectionManager pm = (MediaProjectionManager) act.getSystemService(Context.MEDIA_PROJECTION_SERVICE);
            if (pm == null) { tell("failed", ""); return; }
            try { act.startActivityForResult(pm.createScreenCaptureIntent(), REQ); } catch (Exception e) { tell("failed", ""); }
        });
    }
    @JavascriptInterface public void stop() {
        act.runOnUiThread(() -> { if (!RecordService.running) return; Intent i = new Intent(act, RecordService.class).setAction(RecordService.STOP); act.startService(i); });
    }
    @JavascriptInterface public boolean recording() { return RecordService.running; }

    /** Android's answer to "start recording the screen?" */
    void onResult(int result, Intent data) {
        if (result != Activity.RESULT_OK || data == null) { tell("denied", ""); return; }
        RecordService.listener = this;
        Intent i = new Intent(act, RecordService.class).setAction(RecordService.START).putExtra("code", result).putExtra("data", data).putExtra("mic", mic);
        try { if (Build.VERSION.SDK_INT >= 26) act.startForegroundService(i); else act.startService(i); } catch (Exception e) { tell("failed", ""); }
    }
    void finished(File f) {
        if (f == null || !f.exists() || f.length() == 0) { tell("failed", ""); return; }
        toGallery(f);
        tell("saved", "https://" + HOST + "/rec/" + f.getName());
    }
    void failed() { tell("failed", ""); }
    void tell(String ev, String data) {
        act.runOnUiThread(() -> web.evaluateJavascript("window.ReadfeedCam && window.ReadfeedCam.native(" + JSONObject.quote(ev) + "," + JSONObject.quote(data) + ")", null));
    }

    static File dir(Context c) {
        File base = c.getExternalFilesDir(Environment.DIRECTORY_MOVIES); if (base == null) base = c.getFilesDir();
        File d = new File(base, "rec"); if (!d.exists()) d.mkdirs(); return d;
    }
    /** The film, to the page: https://appassets.androidplatform.net/rec/<name>.mp4 */
    WebResourceResponse serve(String path) {
        if (path == null || !path.matches("/rec/[A-Za-z0-9_-]{1,64}\\.mp4")) return null;
        File f = new File(dir(act), path.substring(5)); if (!f.isFile()) return null;
        try {
            WebResourceResponse r = new WebResourceResponse("video/mp4", null, new FileInputStream(f));
            Map<String, String> h = new HashMap<>(); h.put("Access-Control-Allow-Origin", "*"); h.put("Cache-Control", "no-cache"); h.put("Content-Length", String.valueOf(f.length()));
            r.setResponseHeaders(h); return r;
        } catch (Exception e) { return null; }
    }
    private void toGallery(File f) {
        if (Build.VERSION.SDK_INT < 29) return;   // older phones would need the storage permission: the film stays in the app's own folder
        try {
            ContentResolver cr = act.getContentResolver(); ContentValues v = new ContentValues();
            v.put(MediaStore.Video.Media.DISPLAY_NAME, f.getName()); v.put(MediaStore.Video.Media.MIME_TYPE, "video/mp4");
            v.put(MediaStore.Video.Media.RELATIVE_PATH, Environment.DIRECTORY_MOVIES + "/Readfeed"); v.put(MediaStore.Video.Media.IS_PENDING, 1);
            Uri u = cr.insert(MediaStore.Video.Media.EXTERNAL_CONTENT_URI, v); if (u == null) return;
            try (InputStream in = new FileInputStream(f); OutputStream out = cr.openOutputStream(u)) { if (out == null) return; byte[] b = new byte[65536]; int n; while ((n = in.read(b)) > 0) out.write(b, 0, n); }
            v.clear(); v.put(MediaStore.Video.Media.IS_PENDING, 0); cr.update(u, v, null, null);
        } catch (Exception e) { /* the film is still kept in the app's own folder */ }
    }
    void close() { if (RecordService.running) try { act.startService(new Intent(act, RecordService.class).setAction(RecordService.STOP)); } catch (Exception e) { /* already stopped */ } }

    /** The recording itself: a foreground service, as Android asks of anything that records the screen. */
    public static class RecordService extends Service {
        static final String START = "io.scrollio.app.REC_START", STOP = "io.scrollio.app.REC_STOP", CHANNEL = "readfeed-rec";
        static volatile boolean running;
        static volatile ScreenRecord listener;
        private MediaProjection proj;
        private VirtualDisplay vd;
        private MediaRecorder rec;
        private File out;

        @Override public IBinder onBind(Intent i) { return null; }

        @Override public int onStartCommand(Intent intent, int flags, int id) {
            String a = intent == null ? null : intent.getAction();
            if (STOP.equals(a)) { finish(); return START_NOT_STICKY; }
            if (!START.equals(a) || running) return START_NOT_STICKY;
            boolean mic = intent.getBooleanExtra("mic", false);
            try { foreground(mic); } catch (Exception e) { fail(); return START_NOT_STICKY; }
            try {
                MediaProjectionManager pm = (MediaProjectionManager) getSystemService(Context.MEDIA_PROJECTION_SERVICE);
                Intent data = Build.VERSION.SDK_INT >= 33 ? intent.getParcelableExtra("data", Intent.class) : intent.getParcelableExtra("data");
                proj = pm.getMediaProjection(intent.getIntExtra("code", 0), data);
                if (proj == null) { fail(); return START_NOT_STICKY; }
                proj.registerCallback(new MediaProjection.Callback() { @Override public void onStop() { finish(); } }, new Handler(Looper.getMainLooper()));
                DisplayMetrics dm = getResources().getDisplayMetrics();
                int w = dm.widthPixels, h = dm.heightPixels; float k = Math.min(1f, 1280f / Math.max(w, h)); w = Math.round(w * k) & ~1; h = Math.round(h * k) & ~1;
                out = new File(dir(this), "Readfeed_" + System.currentTimeMillis() + ".mp4");
                rec = Build.VERSION.SDK_INT >= 31 ? new MediaRecorder(this) : new MediaRecorder();
                if (mic) rec.setAudioSource(MediaRecorder.AudioSource.MIC);
                rec.setVideoSource(MediaRecorder.VideoSource.SURFACE);
                rec.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4);
                rec.setOutputFile(out.getAbsolutePath());
                rec.setVideoEncoder(MediaRecorder.VideoEncoder.H264);
                if (mic) { rec.setAudioEncoder(MediaRecorder.AudioEncoder.AAC); rec.setAudioEncodingBitRate(128000); rec.setAudioSamplingRate(44100); }
                rec.setVideoSize(w, h); rec.setVideoFrameRate(30); rec.setVideoEncodingBitRate(6000000);
                rec.prepare();
                vd = proj.createVirtualDisplay("Readfeed", w, h, dm.densityDpi, DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR, rec.getSurface(), null, null);
                rec.start(); running = true;
            } catch (Exception e) { release(); fail(); }
            return START_NOT_STICKY;
        }
        private void foreground(boolean mic) {
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            Notification.Builder b;
            if (Build.VERSION.SDK_INT >= 26) { if (nm != null) nm.createNotificationChannel(new NotificationChannel(CHANNEL, "Screen recording", NotificationManager.IMPORTANCE_LOW)); b = new Notification.Builder(this, CHANNEL); }
            else b = new Notification.Builder(this);
            Intent open = new Intent(this, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP);
            PendingIntent pi = PendingIntent.getActivity(this, 0, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
            PendingIntent stop = PendingIntent.getService(this, 1, new Intent(this, RecordService.class).setAction(STOP), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
            b.setSmallIcon(android.R.drawable.presence_video_online).setContentTitle("Readfeed is recording the screen").setContentText("Tap Stop here or in the camera window").setContentIntent(pi).setOngoing(true)
                .addAction(new Notification.Action.Builder(null, "Stop", stop).build());
            Notification n = b.build();
            if (Build.VERSION.SDK_INT >= 29) {
                int type = ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION;
                if (mic && Build.VERSION.SDK_INT >= 30) type |= ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE;
                startForeground(4111, n, type);
            } else startForeground(4111, n);
        }
        private void release() {
            if (rec != null) { try { if (running) rec.stop(); } catch (Exception e) { if (out != null) out.delete(); out = null; } try { rec.release(); } catch (Exception e) { /* gone */ } rec = null; }
            if (vd != null) { try { vd.release(); } catch (Exception e) { /* gone */ } vd = null; }
            if (proj != null) { MediaProjection p = proj; proj = null; try { p.stop(); } catch (Exception e) { /* gone */ } }
        }
        private void finish() {
            boolean was = running; release(); running = false;
            try { if (Build.VERSION.SDK_INT >= 24) stopForeground(STOP_FOREGROUND_REMOVE); else stopForeground(true); } catch (Exception e) { /* not in front */ }
            stopSelf(); ScreenRecord l = listener; if (was && l != null) l.finished(out); out = null;
        }
        private void fail() { running = false; try { if (Build.VERSION.SDK_INT >= 24) stopForeground(STOP_FOREGROUND_REMOVE); else stopForeground(true); } catch (Exception e) { /* not in front */ } stopSelf(); ScreenRecord l = listener; if (l != null) l.failed(); }
        @Override public void onDestroy() { if (running) finish(); super.onDestroy(); }
    }
}
