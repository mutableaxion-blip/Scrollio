// Readfeed for Windows: the same one-file page as the Android app, with the whole library beside the page.
// The page is served from app://readfeed/ (the assets folder), so the books, the figures, the doors and the voices load offline.
// The Android bridge (ScrollioBridge: work, workMeta, units, assetSize, assetChunk) is answered here, from the same packed files.
const { app, BrowserWindow, protocol, net, ipcMain, shell, session, Menu } = require("electron");
const path = require("path"), fs = require("fs"), zlib = require("zlib");

const DESK = { WIDTH: 460, HEIGHT: 960, MIN_W: 340, MIN_H: 520, BG: "#f9dfc8", HOST: "readfeed", APP_HOST: "appassets.androidplatform.net" };
const ASSETS = app.isPackaged ? path.join(process.resourcesPath, "assets") : path.join(__dirname, "assets");

protocol.registerSchemesAsPrivileged([{ scheme: "app", privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }]);

const MIME = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".wasm": "application/wasm", ".json": "application/json", ".css": "text/css",
  ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".mp3": "audio/mpeg", ".txt": "text/plain; charset=utf-8", ".gz": "application/gzip" };
function fileFor(rel) {                                     // an asset path inside the assets folder, or null
  const p = path.normalize(path.join(ASSETS, decodeURIComponent(rel)));
  return p.startsWith(ASSETS) && fs.existsSync(p) && fs.statSync(p).isFile() ? p : null;
}
function serve(rel) {
  const p = fileFor(rel || "index.html");
  if (!p) return new Response("Not Found", { status: 404 });
  return new Response(fs.readFileSync(p), { headers: { "Content-Type": MIME[path.extname(p).toLowerCase()] || "application/octet-stream", "Access-Control-Allow-Origin": "*", "Cache-Control": "no-cache" } });
}

// the bridge: a book's whole text, a textbook's figure list, the Echo's packed index in base64 pieces
const KEY = /^[a-z0-9-]{1,40}$/;
function gunzipText(p) { try { return zlib.gunzipSync(fs.readFileSync(p)).toString("utf8"); } catch (e) { return ""; } }
ipcMain.on("work", (e, key) => {
  if (typeof key !== "string" || !KEY.test(key)) { e.returnValue = ""; return; }
  const a = fileFor("works/" + key + ".txt.gzt"), b = fileFor("works/" + key + ".txt"), c = fileFor("works/" + key + ".txt.gz");
  e.returnValue = a ? gunzipText(a) : b ? fs.readFileSync(b, "utf8") : c ? gunzipText(c) : "";
});
ipcMain.on("workMeta", (e, key) => { const p = typeof key === "string" && KEY.test(key) ? fileFor("works/" + key + ".meta.gzt") : null; e.returnValue = p ? gunzipText(p) : ""; });
ipcMain.on("units", (e, name) => { const p = typeof name === "string" && KEY.test(name) ? fileFor("works/" + name + ".units.gzt") : null; e.returnValue = p ? gunzipText(p) : ""; });   // round 142: the library's sort
let held = { path: "", bytes: null };
function assetBytes(rel) {
  if (typeof rel !== "string" || !/^echo\/[A-Za-z0-9._-]{1,60}$/.test(rel)) return null;
  if (held.bytes && held.path === rel) return held.bytes;
  const p = fileFor(rel); if (!p) return null; held = { path: rel, bytes: fs.readFileSync(p) }; return held.bytes;
}
ipcMain.on("assetSize", (e, rel) => { const b = assetBytes(rel); e.returnValue = b ? b.length : 0; });
ipcMain.on("assetChunk", (e, rel, off, len) => {
  const b = assetBytes(rel); if (!b || off < 0 || len <= 0 || off >= b.length) { e.returnValue = ""; return; }
  const n = Math.min(len, b.length - off); e.returnValue = b.subarray(off, off + n).toString("base64"); if (off + n >= b.length) held = { path: "", bytes: null };
});

function makeWindow() {
  const win = new BrowserWindow({ width: DESK.WIDTH, height: DESK.HEIGHT, minWidth: DESK.MIN_W, minHeight: DESK.MIN_H, backgroundColor: DESK.BG, title: "Readfeed", autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, sandbox: false, nodeIntegration: false, spellcheck: false, webviewTag: true } });   // Readfeed 265: webviewTag, for web squares
  win.setMenuBarVisibility(false);
  win.webContents.setVisualZoomLevelLimits(1, 1);         // a touchpad pinch reaches the page (the text size), never zooms the whole window
  const inside = u => u.startsWith("app://" + DESK.HOST + "/") || u.startsWith("https://" + DESK.APP_HOST + "/");
  win.webContents.setWindowOpenHandler(({ url: u }) => { if (/^(https?|mailto):/.test(u) && !inside(u)) shell.openExternal(u); return { action: "deny" }; });
  win.webContents.on("will-navigate", (ev, u) => { if (!inside(u)) { ev.preventDefault(); if (/^(https?|mailto):/.test(u)) shell.openExternal(u); } });
  // Readfeed 265: a web square's own view: no preload, no Node, sandboxed, in its own store (sign-ins and cookies stay apart from Readfeed's), web addresses only
  win.webContents.on("will-attach-webview", (ev, prefs, params) => {
    delete prefs.preload; prefs.nodeIntegration = false; prefs.contextIsolation = true; prefs.sandbox = true; prefs.webviewTag = false;
    params.partition = WEB_PARTITION; if (!/^https?:\/\//.test(params.src || "")) ev.preventDefault();
  });
  win.loadURL("app://" + DESK.HOST + "/index.html");
}
const WEB_PARTITION = "persist:readfeed-web";
app.on("web-contents-created", (ev, wc) => {               // Readfeed 265: inside a web square, a new window opens in the square; mail and other links go to the system
  if (wc.getType() !== "webview") return;
  wc.setWindowOpenHandler(({ url: u }) => { if (/^https?:/.test(u)) wc.loadURL(u); else if (/^mailto:/.test(u)) shell.openExternal(u); return { action: "deny" }; });
  wc.on("will-navigate", (e, u) => { if (!/^https?:/.test(u)) { e.preventDefault(); if (/^mailto:/.test(u)) shell.openExternal(u); } });
  wc.session.setPermissionRequestHandler((w, perm, done) => done(false));   // no camera, microphone or place for these pages
});

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);                         // no hidden menu keys: Ctrl + and Ctrl - belong to the page
  protocol.handle("app", req => serve(new URL(req.url).pathname.replace(/^\/+/, "")));
  // the voices' page asks for the Android app's own address: answered from the same tts folder
  session.defaultSession.protocol.handle("https", req => {
    const u = new URL(req.url);
    if (u.host === DESK.APP_HOST && (/^\/tts\/[A-Za-z0-9_./-]{1,160}$/.test(u.pathname) || /^\/works\/[a-z0-9-]{1,40}\.(units|txt)\.gzt$/.test(u.pathname)) && !u.pathname.includes("..")) return serve(u.pathname.slice(1));   // Readfeed 228: + /works/<key>.(units|txt).gzt for the sorts worker
    return net.fetch(req, { bypassCustomProtocolHandlers: true });
  });
  makeWindow();
  app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) makeWindow(); });
});
app.on("window-all-closed", () => app.quit());
