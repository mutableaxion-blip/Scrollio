// Fallback: the browser's own speechSynthesis (on the Flip 6 that is Samsung/Google TTS).
// It plays audio itself, so the player hands it whole sentences instead of scheduling samples.
export function createSystemEngine() {
  const synth = globalThis.speechSynthesis;
  let voices = [];
  const refresh = () => { voices = synth ? synth.getVoices() : []; };
  return {
    id: "system",
    label: "Phone voice (built-in fallback)",
    kind: "native",
    speedRange: [0.5, 2],
    wordTimings: true, // via onboundary, where the voice supports it
    needsNumbersAsWords: false,
    get available() { return !!synth; },
    get ready() { return !!synth; },
    get backendInfo() { return "speechSynthesis"; },
    async load() {
      if (!synth) throw new Error("This browser has no speechSynthesis.");
      refresh();
      if (!voices.length) await new Promise((r) => { synth.onvoiceschanged = () => { refresh(); r(); }; setTimeout(r, 1500); });
    },
    voices() {
      return voices.filter((v) => /^en/i.test(v.lang)).map((v) => ({ id: v.voiceURI, name: v.name, detail: v.lang + (v.localService ? "" : " · online") }));
    },
    defaultVoice() { return (voices.find((v) => /^en/i.test(v.lang) && v.default) || voices.find((v) => /^en/i.test(v.lang)))?.voiceURI; },
    // Speaks one sentence. onWord gets the char offset of each boundary. Resolves when done.
    speakNative(text, { voice, speed = 1, onWordChar, signal } = {}) {
      return new Promise((resolve, reject) => {
        const u = new SpeechSynthesisUtterance(text);
        const v = voices.find((x) => x.voiceURI === voice);
        if (v) { u.voice = v; u.lang = v.lang; }
        u.rate = speed;
        u.onboundary = (e) => { if (e.name === "word" || e.name === undefined) onWordChar?.(e.charIndex); };
        u.onend = () => resolve();
        u.onerror = (e) => (e.error === "interrupted" || e.error === "canceled") ? resolve() : reject(new Error(e.error));
        signal?.addEventListener("abort", () => synth.cancel());
        synth.speak(u);
      });
    },
    pause() { synth?.pause(); },
    resume() { synth?.resume(); },
    cancel() { synth?.cancel(); },
    async close() {},
  };
}
