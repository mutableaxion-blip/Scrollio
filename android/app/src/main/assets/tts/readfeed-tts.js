// ReadfeedTTS: a small read-aloud core meant to drop into Readfeed later.
//
//   import { ReadfeedTTS } from "./readfeed-tts.js";   // also sets window.ReadfeedTTS
//   await ReadfeedTTS.init({ engine: "phonon", onProgress: p => ... });
//   ReadfeedTTS.onSentence(({ index, start, end, text }) => ...);  // char offsets into the text
//   ReadfeedTTS.onWord(({ sentence, start, end, text }) => ...);   // char offsets into the text
//   await ReadfeedTTS.speak(text, { voice, speed });   // resolves when finished or stopped
//   ReadfeedTTS.pause(); ReadfeedTTS.resume(); ReadfeedTTS.stop();
//
// Engines live behind one interface (engines/*.js): "audio" engines hand back PCM that the player
// schedules on a Web Audio clock (gapless, pausable, word times on that clock); "native" engines
// (speechSynthesis) play by themselves. A cloud voice would be one more "audio" engine.
import { createPhononEngine } from "./engines/phonon.js";
import { createKokoroEngine } from "./engines/kokoro.js";
import { createSystemEngine } from "./engines/system.js";

const FACTORIES = { phonon: createPhononEngine, kokoro: createKokoroEngine, system: createSystemEngine };

// ---------- text: sentences, words, numbers ----------
const ABBREV = /\b(?:Mr|Mrs|Ms|Dr|Prof|Sr|Jr|St|Mt|vs|etc|e\.g|i\.e|No|Fig|approx|Inc|Ltd|Co)\.$/i;

/** Splits text into sentences: [{ text, start, end }] with char offsets. Long sentences are cut
 *  at commas / semicolons, then at spaces, so the first audio comes fast and each piece fits. */
export function splitSentences(text, max = 220) {
  const out = [];
  const re = /[^.!?…\n]+(?:[.!?…]+["'”’)\]]*|\n+|$)/g;
  let m, pending = null;
  while ((m = re.exec(text)) && m[0].length) {
    let s = m.index, e = m.index + m[0].length;
    if (pending) { s = pending.start; pending = null; }
    const piece = text.slice(s, e);
    // Glue "Dr." / "e.g." / "3." onto the next piece.
    if (ABBREV.test(piece.trimEnd()) || /\b\d+\.$/.test(piece.trimEnd()) && /^\d/.test(text.slice(e))) { pending = { start: s }; continue; }
    pushTrimmed(out, text, s, e, max);
  }
  if (pending) pushTrimmed(out, text, pending.start, text.length, max);
  return out;
}
function pushTrimmed(out, text, s, e, max) {
  while (s < e && /\s/.test(text[s])) s++;
  while (e > s && /\s/.test(text[e - 1])) e--;
  if (e <= s || !/[\p{L}\p{N}]/u.test(text.slice(s, e))) return;
  while (e - s > max) {
    const chunk = text.slice(s, s + max);
    let cut = Math.max(chunk.lastIndexOf(", "), chunk.lastIndexOf("; "), chunk.lastIndexOf(": "), chunk.lastIndexOf(" — "));
    if (cut < max * 0.4) cut = chunk.lastIndexOf(" ");
    if (cut <= 0) cut = max;
    const ce = s + cut + 1;
    out.push({ text: text.slice(s, ce).trim(), start: s, end: s + text.slice(s, ce).trimEnd().length });
    s = ce; while (s < e && /\s/.test(text[s])) s++;
  }
  out.push({ text: text.slice(s, e), start: s, end: e });
}

/** Word spans inside [start,end): [{ start, end, key }] where key is the lowercased letters/digits. */
function wordSpans(text, start, end) {
  const spans = [], re = /\S+/g; re.lastIndex = 0;
  const sub = text.slice(start, end); let m;
  while ((m = re.exec(sub))) {
    const key = norm(m[0]);
    if (key) spans.push({ start: start + m.index, end: start + m.index + m[0].length, key });
  }
  return spans;
}
const norm = (w) => w.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}]/gu, "");

const ONES = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
const TENS = "_ _ twenty thirty forty fifty sixty seventy eighty ninety".split(" ");
function intWords(n) {
  if (n < 20) return ONES[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? "-" + ONES[n % 10] : "");
  if (n < 1000) return ONES[Math.floor(n / 100)] + " hundred" + (n % 100 ? " " + intWords(n % 100) : "");
  for (const [v, w] of [[1e12, "trillion"], [1e9, "billion"], [1e6, "million"], [1e3, "thousand"]])
    if (n >= v) return intWords(Math.floor(n / v)) + " " + w + (n % v ? " " + intWords(n % v) : "");
  return String(n);
}
function yearWords(n) { // 1999 -> nineteen ninety-nine, 2005 -> two thousand five, 2026 -> twenty twenty-six
  if (n >= 2000 && n < 2010) return intWords(n);
  const hi = Math.floor(n / 100), lo = n % 100;
  return intWords(hi) + " " + (lo === 0 ? "hundred" : lo < 10 ? "oh " + ONES[lo] : intWords(lo));
}
/** Writes numbers, money and percents as words, for engines that need it (Phonon). */
export function numbersToWords(s) {
  return s
    .replace(/\$(\d[\d,]*)(?:\.(\d{2}))?/g, (_, d, c) => { const n = +d.replace(/,/g, ""); return intWords(n) + (n === 1 ? " dollar" : " dollars") + (c && +c ? " and " + intWords(+c) + " cents" : ""); })
    .replace(/(\d[\d,]*(?:\.\d+)?)\s?%/g, (_, d) => numbersToWords(d) + " percent")
    .replace(/\b(1[1-9]\d\d|20\d\d)\b(?![\d,.]\d)/g, (_, y) => yearWords(+y))
    .replace(/\b(\d+)(st|nd|rd|th)\b/gi, (_, d) => ordinal(intWords(+d)))
    .replace(/\d[\d,]*(?:\.\d+)?/g, (d) => {
      const [i, f] = d.replace(/,/g, "").split(".");
      const n = +i; if (!Number.isSafeInteger(n)) return d;
      return intWords(n) + (f ? " point " + [...f].map((c) => ONES[+c]).join(" ") : "");
    })
    .replace(/&/g, " and ");
}
function ordinal(w) {
  const irr = { one: "first", two: "second", three: "third", five: "fifth", eight: "eighth", nine: "ninth", twelve: "twelfth" };
  return w.replace(/(\w+)$/, (x) => irr[x] || (x.endsWith("y") ? x.slice(0, -1) + "ieth" : x + "th"));
}

// ---------- the player ----------
function createReadfeedTTS() {
  const engines = {};
  let engine = null, ctx = null, gain = null;
  let run = null;               // the current speak(): { abort, sentences, ... }
  let state = "idle";           // idle | loading | playing | paused
  const listeners = { plan: new Set(), word: new Set(), sentence: new Set(), state: new Set(), progress: new Set(), error: new Set(), firstaudio: new Set() };
  const emit = (k, v) => listeners[k].forEach((f) => { try { f(v); } catch (e) { console.error(e); } });
  const setState = (s) => { if (state !== s) { state = s; emit("state", s); } };

  // Readfeed 295: how long after rendering the sound reaches the ear: the device's own output latency, plus api.delay (ms) for a Bluetooth speaker
  function lateBy(a) { const o = a && typeof a.outputLatency === "number" && isFinite(a.outputLatency) ? a.outputLatency : 0; return Math.max(0, Math.min(1, o)) + Math.max(0, Math.min(1000, +api.delay || 0)) / 1000; }
  // Readfeed 295: when a moment on the audio clock reaches the ear, as a wall-clock time (ms since 1970, the same clock in every frame of the page)
  function wallOf(a, t) {
    const ts = a.getOutputTimestamp ? a.getOutputTimestamp() : null;
    if (ts && ts.performanceTime > 0 && ts.contextTime > 0) return performance.timeOrigin + ts.performanceTime + (t - ts.contextTime) * 1000;
    const o = typeof a.outputLatency === "number" && isFinite(a.outputLatency) ? Math.max(0, Math.min(1, a.outputLatency)) : 0;
    return performance.timeOrigin + performance.now() + (t + o - a.currentTime) * 1000;
  }
  // Readfeed 295: each word is told ahead, with the time it will be heard ("plan"), so the page that shows it can move on time even when this frame is busy or held back;
  // reset: the earlier plan is void (after a pause, the clock moved). "word" still fires as the word is heard, for pages that do not read plans.
  function planOut(a, list, reset) { if (!listeners.plan.size || a.state !== "running") return; emit("plan", { reset: !!reset, words: list.map((m) => Object.assign({}, m.payload, { due: wallOf(a, m.t) })) }); }
  function audioCtx() {
    if (!ctx) {
      ctx = new (globalThis.AudioContext || globalThis.webkitAudioContext)({ sampleRate: 24000, latencyHint: "playback" });
      gain = ctx.createGain(); gain.connect(ctx.destination);
    }
    return ctx;
  }

  async function useEngine(id, onProgress) {
    if (!FACTORIES[id]) throw new Error(`Unknown engine "${id}"`);
    const e = engines[id] || (engines[id] = FACTORIES[id]());
    if (!e.ready) {
      setState("loading");
      try { await e.load((p) => { emit("progress", { engine: id, fraction: p }); onProgress?.(p); }); }
      finally { setState("idle"); }
    }
    engine = e;
    return e;
  }

  async function speak(text, opts = {}) {
    stop();
    if (!engine) await useEngine("phonon");
    const eng = engine;
    const sentences = splitSentences(text);
    const my = { aborted: false, ctrl: new AbortController(), sources: new Set(), timers: new Set() };
    run = my;
    const abortErr = () => my.aborted;
    const voice = opts.voice || eng.defaultVoice();
    const speedOf = () => opts.speed ?? api.speed;
    setState("playing");
    try {
      if (eng.kind === "native") await speakNative(eng, text, sentences, voice, speedOf, my);
      else await speakAudio(eng, text, sentences, voice, speedOf, my);
    } catch (e) {
      if (!abortErr() && e?.name !== "AbortError") { emit("error", e); throw e; }
    } finally {
      if (run === my) { run = null; setState("idle"); emit("sentence", null); emit("word", null); }
    }
  }

  async function speakAudio(eng, text, sentences, voice, speedOf, my) {
    const startedAt = performance.now();
    const ac = audioCtx();
    if (ac.state === "suspended") await ac.resume();
    let cursor = ac.currentTime + 0.08;     // where the next chunk starts on the audio clock
    const marks = [];                       // { t, type, payload } to fire on the audio clock
    let raf = 0;
    const fire = () => {
      const now = ac.currentTime - lateBy(ac);   // Readfeed 295: what is sounding now, not what is being rendered
      while (marks.length && marks[0].t <= now) { const m = marks.shift(); emit(m.type, m.payload); }
    };
    const tick = () => { fire(); if (!my.aborted) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    const iv = setInterval(fire, 20);         // Readfeed 295: a frame that is hidden or off screen may get no animation frames; a timer keeps the marks going
    my.timers.add(() => { cancelAnimationFrame(raf); clearInterval(iv); });
    my.ac = ac; my.marks = marks;
    const addMark = (t, type, payload) => { let i = marks.length; while (i > 0 && marks[i - 1].t > t) i--; const m = { t, type, payload }; marks.splice(i, 0, m); if (type === "word") planOut(ac, [m], false); };

    for (let i = 0; i < sentences.length && !my.aborted; i++) {
      const s = sentences[i];
      // Backpressure: stay at most ~12 s of audio ahead of the listener.
      while (!my.aborted && cursor - ac.currentTime > 12) await sleep(200);
      if (my.aborted) break;
      if (cursor < ac.currentTime + 0.05) cursor = ac.currentTime + 0.05;   // fell behind: no overlap
      let t0 = null;                          // set when this sentence's first audio is scheduled
      const spans = wordSpans(text, s.start, s.end);
      let wi = 0, lastSp = null;
      const early = [];                       // words whose audio has not been scheduled yet
      const segs = []; let apos = 0;          // Readfeed 295: { a: seconds into this sentence's audio, c: its place on the clock } for every chunk
      const clockOf = (ts) => { let k = segs.length - 1; while (k > 0 && segs[k].a > ts) k--; return segs[k].c + (ts - segs[k].a); };
      const place = () => { for (let k = 0; k < early.length;) { if (early[k][0] < apos - 1e-4) { addMark(clockOf(early[k][0]), "word", early[k][1]); early.splice(k, 1); } else k++; } };
      const say = eng.needsNumbersAsWords ? numbersToWords(s.text) : s.text;
      const onWord = (w) => {
        // Match the engine's word to the next span in the original text.
        const key = norm(w.text); if (!key || wi >= spans.length) return;
        let j = -1;
        for (let k = wi; k < Math.min(spans.length, wi + 4); k++) if (spans[k].key.startsWith(key) || key.startsWith(spans[k].key)) { j = k; break; }
        let sp;
        if (j < 0 && lastSp && lastSp.key.includes(key)) sp = lastSp;   // Readfeed 295: another piece of the word just said ("1702" said in parts): stay on that word, not the next
        else if (j < 0) sp = spans[wi];       // spoken form differs ("$12.50" -> "twelve dollars…"): stay on it
        else { sp = spans[j]; wi = spans[j].key.length > key.length && spans[j].key.startsWith(key) ? j : j + 1; } // a word split into pieces stays put
        lastSp = sp;
        const payload = { sentence: i, start: sp.start, end: sp.end, text: text.slice(sp.start, sp.end), dur: Math.max(0, (w.end || w.start) - w.start) };
        early.push([w.start, payload]); if (segs.length) place();
      };
      await eng.synth(say, {
        voice, speed: speedOf(), signal: my.ctrl.signal,
        onWord: eng.wordTimings ? onWord : undefined,
        onChunk: (pcm) => {
          if (my.aborted || !pcm.length) return;
          const buf = ac.createBuffer(1, pcm.length, eng.sampleRate);
          buf.copyToChannel(pcm instanceof Float32Array ? pcm : Float32Array.from(pcm), 0);
          const src = ac.createBufferSource();
          src.buffer = buf; src.connect(gain);
          if (cursor < ac.currentTime + 0.02) cursor = ac.currentTime + 0.02;
          if (t0 == null) {
            t0 = cursor;
            addMark(t0, "sentence", { index: i, start: s.start, end: s.end, text: s.text });
            if (i === 0) emit("firstaudio", { latencyMs: performance.now() - startedAt, startsInMs: (t0 - ac.currentTime) * 1000 });
          }
          segs.push({ a: apos, c: cursor }); apos += buf.duration; place();
          src.start(cursor);
          cursor += buf.duration;
          my.sources.add(src); src.onended = () => my.sources.delete(src);
        },
      });
      if (early.length && segs.length) { for (const [st, p] of early.splice(0)) addMark(clockOf(Math.min(st, Math.max(0, apos - 0.01))), "word", p); }
      cursor += 0.12; // a breath between sentences
    }
    // Let the tail play out.
    while (!my.aborted && (ac.currentTime - lateBy(ac) < cursor - 0.1 || marks.length)) await sleep(100);
  }

  async function speakNative(eng, text, sentences, voice, speedOf, my) {
    for (let i = 0; i < sentences.length && !my.aborted; i++) {
      const s = sentences[i];
      emit("sentence", { index: i, start: s.start, end: s.end, text: s.text });
      const spans = wordSpans(text, s.start, s.end);
      await eng.speakNative(s.text, {
        voice, speed: speedOf(), signal: my.ctrl.signal,
        onWordChar: (c) => { const at = s.start + c; const sp = spans.find((x) => x.end > at) ; if (sp) emit("word", { sentence: i, start: sp.start, end: sp.end, text: text.slice(sp.start, sp.end) }); },
      });
    }
  }

  function stop() {
    const my = run; if (!my) return;
    my.aborted = true; my.ctrl.abort();
    my.sources.forEach((s) => { try { s.stop(); } catch {} });
    my.timers.forEach((f) => f());
    if (engine?.kind === "native") engine.cancel();
    if (ctx?.state === "suspended") ctx.resume();
    run = null; setState("idle"); emit("sentence", null); emit("word", null);
  }
  function pause() {
    if (state !== "playing") return;
    if (engine?.kind === "native") engine.pause(); else ctx?.suspend();
    setState("paused");
  }
  function resume() {
    if (state !== "paused") return;
    if (engine?.kind === "native") engine.resume(); else if (ctx) { const my = run; ctx.resume().then(() => { if (my && run === my && my.marks) planOut(ctx, my.marks.filter((m) => m.type === "word"), true); }); }
    setState("playing");
  }
  const on = (k) => (f) => { listeners[k].add(f); return () => listeners[k].delete(f); };

  const api = {
    speed: 1,
    delay: 0,   // Readfeed 295: ms the words wait for the sound (a Bluetooth speaker's lag)
    /** Picks and loads an engine ("phonon" | "kokoro" | "system"). Falls back to "system" if the
     *  neural one cannot load, unless fallback: false. Returns the engine id in use. */
    async init({ engine: id = "phonon", onProgress, fallback = true } = {}) {
      try { await useEngine(id, onProgress); }
      catch (e) {
        console.warn(`ReadfeedTTS: ${id} failed to load`, e); emit("error", e);
        if (!fallback || id === "system") throw e;
        await useEngine("system");
      }
      return engine.id;
    },
    useEngine,
    get engine() { return engine && { id: engine.id, label: engine.label, backend: engine.backendInfo, speedRange: engine.speedRange, wordTimings: engine.wordTimings }; },
    get engines() { return Object.keys(FACTORIES); },
    get state() { return state; },
    voices: () => engine?.voices() || [],
    defaultVoice: () => engine?.defaultVoice(),
    speak, pause, resume, stop,
    toggle() { state === "playing" ? pause() : state === "paused" ? resume() : null; },
    setVolume(v) { audioCtx(); gain.gain.value = v; },
    /** Wakes the audio clock inside a tap: mobile Chrome needs a user gesture before sound. */
    unlock() { const a = audioCtx(); if (a.state === "suspended" && state !== "paused") a.resume(); },
    onPlan: on("plan"), onWord: on("word"), onSentence: on("sentence"), onState: on("state"), onProgress: on("progress"), onError: on("error"), onFirstAudio: on("firstaudio"),
    /** Renders text to one Float32Array (24 kHz) without playing it: for tests and exports. */
    async render(text, { voice, speed = 1 } = {}) {
      if (!engine || engine.kind !== "audio") throw new Error("render needs an audio engine");
      const parts = [];
      for (const s of splitSentences(text)) {
        await engine.synth(engine.needsNumbersAsWords ? numbersToWords(s.text) : s.text, { voice: voice || engine.defaultVoice(), speed, onChunk: (c) => parts.push(Float32Array.from(c)) });
        parts.push(new Float32Array(Math.round(engine.sampleRate * 0.12)));
      }
      const out = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
      let o = 0; for (const p of parts) { out.set(p, o); o += p.length; }
      return { audio: out, sampleRate: engine.sampleRate };
    },
    splitSentences, numbersToWords,
  };
  return api;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export const ReadfeedTTS = createReadfeedTTS();
globalThis.ReadfeedTTS = ReadfeedTTS;
export default ReadfeedTTS;
