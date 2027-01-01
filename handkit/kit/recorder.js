// Clips: a recording of raw hand points over time (never the camera picture).
// A clip can be replayed through the kit with no camera, which makes a clip the test bed for a new gesture:
// record the move once, then tune the gesture against the same move again and again.

const round = (v) => Math.round(v * 1e5) / 1e5;
const pack = (points) => { const out = []; for (const p of points) out.push(round(p.x), round(p.y), round(p.z)); return out; };
const unpack = (flat) => { const out = []; for (let i = 0; i < flat.length; i += 3) out.push({ x: flat[i], y: flat[i + 1], z: flat[i + 2] }); return out; };

export class Recorder {
  constructor(kit) {
    this.kit = kit;
    this.frames = null;
    this.t0 = 0;
    kit.on('frame', (frame) => { if (this.frames) this.take(frame); });
  }
  get recording() { return !!this.frames; }
  start() { this.frames = []; this.t0 = null; this.aspect = null; }
  take(frame) {
    if (this.t0 == null) this.t0 = frame.t;
    this.aspect = frame.aspect;
    this.frames.push({
      t: Math.round(frame.t - this.t0),
      hands: frame.raw.map((h) => ({ side: h.side, score: round(h.score ?? 1), mirrored: !!h.mirrored, lm: pack(h.lm), world: pack(h.world) })),
    });
  }
  stop(name = '') {
    const clip = { kit: 'handkit-clip', version: 1, name, made: new Date().toISOString(), aspect: round(this.aspect || 4 / 3), frames: this.frames || [] };
    this.frames = null;
    return clip;
  }
}

export function readClip(text) {
  const clip = typeof text === 'string' ? JSON.parse(text) : text;
  if (clip?.kit !== 'handkit-clip' || !Array.isArray(clip.frames)) throw new Error('Not a Hand Kit clip');
  return clip;
}

export function clipFrame(clip, index) {
  const f = clip.frames[index];
  return { t: f.t, hands: f.hands.map((h) => ({ side: h.side, score: h.score, mirrored: h.mirrored, lm: unpack(h.lm), world: unpack(h.world) })) };
}

// Runs a whole clip through a kit at once (for tests and for tuning). Returns every gesture event.
export function runClip(kit, clip, { startAt = 0 } = {}) {
  const events = [];
  const off = kit.on('gesture', (e) => events.push(e));
  kit.reset();
  for (let i = 0; i < clip.frames.length; i++) {
    const f = clipFrame(clip, i);
    kit.feed(f.hands, { aspect: clip.aspect, t: startAt + f.t });
  }
  off();
  return events;
}

// Plays a clip in real time (browser). Returns a stop function.
export function playClip(kit, clip, { loop = true, onEnd = null, clock = () => performance.now() } = {}) {
  let i = 0, base = clock(), offset = 0, alive = true, timer = null;
  kit.reset();
  const length = clip.frames.length ? clip.frames[clip.frames.length - 1].t : 0;
  const tick = () => {
    if (!alive) return;
    const now = clock() - base;
    while (i < clip.frames.length && clip.frames[i].t <= now) {
      const f = clipFrame(clip, i++);
      kit.feed(f.hands, { aspect: clip.aspect, t: offset + f.t });
    }
    if (i >= clip.frames.length) {
      if (!loop) { alive = false; onEnd?.(); return; }
      i = 0; base = clock(); offset += length + 600;   // a pause between rounds lets every gesture close
    }
    timer = requestAnimationFrame(tick);
  };
  timer = requestAnimationFrame(tick);
  return () => { alive = false; if (timer) cancelAnimationFrame(timer); };
}
