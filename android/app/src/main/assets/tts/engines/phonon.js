// Phonon 31M (Gradium, Apache-2.0) through the blixt/phonon WebGPU/WASM runtime (Apache-2.0),
// vendored in ../vendor/phonon. Streams 24 kHz audio chunks and gives a time for every word.
// Weights (~44 MB) come from Hugging Face at pinned revisions and live in Cache Storage
// ("phonon-webgpu") after the first load.
import { Phonon } from "../vendor/phonon/phonon.js";

export function createPhononEngine() {
  let tts = null;
  return {
    id: "phonon",
    label: "Phonon (neural, on-device)",
    kind: "audio",                 // gives PCM samples; the player schedules them
    sampleRate: 24000,
    speedRange: [0.77, 1.3],
    wordTimings: true,
    needsNumbersAsWords: true,     // this runtime does not expand "42" or "$5"
    get ready() { return !!tts; },
    get backendInfo() {
      if (!tts) return "";
      const b = tts.backend;
      return b.name === "webgpu" ? "WebGPU" : `CPU (WASM ${b.simd}, ${b.threads} thread${b.threads > 1 ? "s" : ""})`;
    },
    async load(progress) {
      if (tts) return;
      tts = await Phonon.load({ backend: await pickBackend(), progress: (p) => progress?.(p / 100) });
      tts.lost.then(() => { tts = null; });
    },
    voices() {
      if (!tts) return [];
      return tts.voices.map((v) => ({ id: v.name, name: v.name, detail: [v.gender, v.locale, v.description].filter(Boolean).join(" · ") }));
    },
    defaultVoice() { return tts?.defaultVoice || "Delia"; },
    // onChunk(Float32Array) for each piece of audio, onWord({text,start,end}) in seconds from the
    // start of this text. Resolves when the whole text is made.
    async synth(text, { voice, speed = 1, onChunk, onWord, signal } = {}) {
      const s = Math.min(1.3, Math.max(0.77, speed));
      const speech = await tts.speak(text, { voice, speed: s, onAudio: onChunk, onWord: (w) => onWord?.({ text: w.text, start: w.start, end: w.end }), signal });
      return { sampleRate: speech.sampleRate, duration: speech.audio.length / speech.sampleRate };
    },
    async close() { await tts?.close(); tts = null; },
  };
}

// WebGPU when there is a real GPU; the WASM CPU tier when there is none or only a software
// adapter (SwiftShader / "fallback"), which is far slower than the CPU tier.
// ?backend=cpu|webgpu in the page URL overrides.
async function pickBackend() {
  const forced = new URLSearchParams(location.search).get("backend");
  if (forced === "cpu" || forced === "webgpu") return forced;
  if (!navigator.gpu) return "cpu";
  try {
    const a = await navigator.gpu.requestAdapter();
    if (!a) return "cpu";
    const info = a.info || {};
    if (a.isFallbackAdapter || info.isFallbackAdapter || /swiftshader|llvmpipe|software/i.test(`${info.vendor} ${info.architecture} ${info.description} ${info.device}`)) return "cpu";
    return "webgpu";
  } catch { return "cpu"; }
}
