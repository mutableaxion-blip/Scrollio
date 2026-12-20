// The page's bridge to the library, the same names the Android app gives (ScrollioBridge); answered by main.js.
const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("ScrollioBridge", {
  work: key => ipcRenderer.sendSync("work", String(key)),
  workMeta: key => ipcRenderer.sendSync("workMeta", String(key)),
  units: name => ipcRenderer.sendSync("units", String(name)),
  assetSize: p => ipcRenderer.sendSync("assetSize", String(p)),
  assetChunk: (p, off, len) => ipcRenderer.sendSync("assetChunk", String(p), off | 0, len | 0)
});
contextBridge.exposeInMainWorld("ReadfeedDesktop", { platform: process.platform, webSquares: true });   // Readfeed 265: web squares use <webview>
