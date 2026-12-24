// Readfeed · the read-aloud door. This page holds the reader module (readfeed-tts.js, used exactly as it came) and answers Readfeed's messages.
//   from Readfeed: { rf:2, type:"speak", id, text, voice, speed, volume, engine } · "pause" · "resume" · "stop" · "set" { speed, volume } · "load" { engine }
//   to Readfeed:   "hello" · "progress" { fraction } · "ready" { engine, backend, voices, voice, wordTimings, speedRange } · "state" { state }
//                  "sentence" / "word" { id, start, end } (places in the text that was sent) · "plan" { id, reset, words: [{ start, end, dur, due }] } (Readfeed 295: each word told ahead, due = when it is heard, ms since 1970) · "end" { id, stopped } · "error" { id, message }
// ?mock=1 gives a silent stand-in that keeps time like a voice, for tests where the voice model cannot be fetched.
const q = new URLSearchParams(location.search), MOCK = q.get("mock") === "1";
const post = (m) => { m.rf = 2; try { parent.postMessage(m, "*"); } catch (e) { /* no one to tell */ } };
let T = null, cur = 0, loading = null, loadedAs = "";

function mock() {                                            // the stand-in: sentence and word marks on a clock, no sound
  const L = { word: new Set(), sentence: new Set(), state: new Set() }; let run = null, state = "idle", paused = false;
  const emit = (k, v) => L[k].forEach((f) => f(v)), set = (s) => { if (s !== state) { state = s; emit("state", s); } };
  const api = { speed: 1, engine: { id: "mock", backend: "silent", wordTimings: true, speedRange: [0.77, 1.3] },
    async init({ onProgress } = {}) { for (const f of [0.25, 0.6, 1]) { await new Promise((r) => setTimeout(r, 30)); onProgress && onProgress(f); } return "mock"; },
    voices: () => [{ id: "Delia", name: "Delia", detail: "stand-in" }, { id: "Hugh", name: "Hugh", detail: "stand-in" }], defaultVoice: () => "Delia", unlock() {}, setVolume() {},
    async speak(text) { api.stop(); const my = run = { off: false }; set("playing"); const re = /\S+/g; let m, n = 0;
      while ((m = re.exec(text)) && !my.off) { while (paused && !my.off) await new Promise((r) => setTimeout(r, 20)); if (my.off) break;
        if (!n++) emit("sentence", { index: 0, start: 0, end: text.length, text }); emit("word", { sentence: 0, start: m.index, end: m.index + m[0].length, text: m[0] }); await new Promise((r) => setTimeout(r, 70 / api.speed)); }
      if (run === my) { run = null; set("idle"); emit("sentence", null); emit("word", null); } },
    stop() { if (run) { run.off = true; run = null; paused = false; set("idle"); } }, pause() { if (state === "playing") { paused = true; set("paused"); } }, resume() { if (state === "paused") { paused = false; set("playing"); } },
    onWord: (f) => L.word.add(f), onSentence: (f) => L.sentence.add(f), onState: (f) => L.state.add(f), onError() {}, onProgress() {} };
  return api;
}
async function load(engine) {                                // the module, then its voice (the model is fetched once and kept)
  if (T && loadedAs) return T;
  if (!loading) loading = (async () => {
    if (!T) { T = MOCK ? mock() : (await import("./readfeed-tts.js")).ReadfeedTTS;
      T.onWord((w) => { if (w) post({ type: "word", id: cur, start: w.start, end: w.end, dur: w.dur || 0, at: performance.timeOrigin + performance.now() }); });
      if (T.onPlan) T.onPlan((p) => { if (p) post({ type: "plan", id: cur, reset: p.reset, words: p.words.map((w) => ({ start: w.start, end: w.end, dur: w.dur || 0, due: w.due })) }); });   // Readfeed 295
      T.onSentence((s) => { if (s) post({ type: "sentence", id: cur, start: s.start, end: s.end }); });
      T.onState((s) => post({ type: "state", state: s })); }
    loadedAs = await T.init({ engine: engine || "phonon", onProgress: (f) => post({ type: "progress", fraction: f }) });
    const e = T.engine || {}; post({ type: "ready", engine: loadedAs, backend: e.backend || "", wordTimings: !!e.wordTimings, speedRange: e.speedRange || [0.77, 1.3], voices: T.voices(), voice: T.defaultVoice() });
    return T;
  })().catch((err) => { loading = null; throw err; });
  return loading;
}
addEventListener("message", async (e) => {
  if (e.source !== parent) return; const m = e.data; if (!m || m.rf !== 2) return;
  try {
    if (m.type === "speak") { const id = cur = m.id; const t = await load(m.engine); if (cur !== id) { post({ type: "end", id, stopped: true }); return; }
      try { t.unlock(); } catch (x) { /* no audio clock yet */ } if (m.volume != null) { try { t.setVolume(m.volume); } catch (x) { /* the phone voice sets its own */ } } if (m.speed) t.speed = m.speed; if (m.delay != null) t.delay = +m.delay || 0;
      const vs = t.voices().map((v) => v.id), voice = vs.includes(m.voice) ? m.voice : t.defaultVoice();
      try { await t.speak(String(m.text || ""), { voice }); post({ type: "end", id, stopped: cur !== id }); } catch (err) { post({ type: "error", id, message: String((err && err.message) || err) }); post({ type: "end", id, stopped: true }); } }
    else if (m.type === "stop") { cur = 0; if (T) T.stop(); }
    else if (m.type === "pause") { if (T) T.pause(); } else if (m.type === "resume") { if (T) T.resume(); }
    else if (m.type === "set") { if (T && m.delay != null) T.delay = +m.delay || 0; if (T && m.speed) T.speed = m.speed; if (T && m.volume != null) { try { T.setVolume(m.volume); } catch (x) { /* fine */ } } }
    else if (m.type === "load") await load(m.engine);
  } catch (err) { post({ type: "error", id: m.id || 0, message: String((err && err.message) || err) }); if (m.type === "speak") post({ type: "end", id: m.id, stopped: true }); }
});
post({ type: "hello", mock: MOCK });
