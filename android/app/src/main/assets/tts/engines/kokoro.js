// Kokoro-82M (hexgrad, Apache-2.0) through kokoro-js (Apache-2.0) + transformers.js / ONNX Runtime
// Web. Heavier alternative: ~92 MB (q8, WASM) or ~326 MB (fp32, WebGPU) on first load, cached by
// transformers.js in Cache Storage. No word times: the player highlights by sentence.
const KOKORO_URL = new URL("../vendor/kokoro/kokoro.web.js", import.meta.url).href;
const MODEL_ID = "onnx-community/Kokoro-82M-v1.0-ONNX";

export function createKokoroEngine() {
  let tts = null, device = "wasm";
  return {
    id: "kokoro",
    label: "Kokoro (neural, larger download)",
    kind: "audio",
    sampleRate: 24000,
    speedRange: [0.6, 1.6],
    wordTimings: false,
    needsNumbersAsWords: false,
    get ready() { return !!tts; },
    get backendInfo() { return tts ? (device === "webgpu" ? "WebGPU fp32" : "WASM q8") : ""; },
    async load(progress) {
      if (tts) return;
      const { KokoroTTS } = await import(KOKORO_URL);
      device = (navigator.gpu && (await navigator.gpu.requestAdapter().catch(() => null))) ? "webgpu" : "wasm";
      const files = new Map();
      tts = await KokoroTTS.from_pretrained(MODEL_ID, {
        dtype: device === "webgpu" ? "fp32" : "q8",
        device,
        progress_callback: (e) => {
          if (e.status === "progress" && e.total) {
            files.set(e.file, [e.loaded, e.total]);
            let l = 0, t = 0; for (const [a, b] of files.values()) { l += a; t += b; }
            progress?.(l / t);
          }
        },
      });
    },
    voices() {
      if (!tts) return [];
      return Object.entries(tts.voices)
        .filter(([, v]) => v.language === "en-us" || v.language === "en-gb")
        .map(([id, v]) => ({ id, name: `${v.name} (${v.language === "en-gb" ? "UK" : "US"})`, detail: `${v.gender} · grade ${v.overallGrade || "?"}` }));
    },
    defaultVoice() { return "af_heart"; },
    async synth(text, { voice, speed = 1, onChunk, signal } = {}) {
      const audio = await tts.generate(text, { voice: voice || "af_heart", speed });
      if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
      const pcm = audio.audio;
      for (let i = 0; i < pcm.length; i++) if (!Number.isFinite(pcm[i])) pcm[i] = 0; // q8 on WASM can emit stray NaN/Inf
      onChunk?.(pcm);
      return { sampleRate: audio.sampling_rate, duration: audio.audio.length / audio.sampling_rate };
    },
    async close() { tts = null; },
  };
}
