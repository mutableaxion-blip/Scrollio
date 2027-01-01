// Writes the made-up sample clip into clips/ (run again after changing tests/synth.mjs):  node tools/make_sample_clips.mjs
import { writeFileSync } from 'node:fs';
import { clipFrom, ramp } from '../tests/synth.mjs';

const open = { index: 0.03, middle: 0.03, ring: 0.03, pinky: 0.03 };
const tap = (t, a) => ramp(t, a, a + 70) - ramp(t, a + 130, a + 200);
const beat = (t, a, n) => (t < a || t > a + n * 420 ? 0 : 0.5 - 0.5 * Math.cos((2 * Math.PI * (t - a)) / 420));

// 0-2 s rest and two taps; 2.5-5.5 s pinch, pull right, let go; 6.5-8 s three come-here curls; rest.
const clip = clipFrom((t) => ({
  side: 'Right', scale: 2.6,
  at: { x: 0.3 + 0.4 * ramp(t, 3000, 4600) - 0.4 * ramp(t, 5600, 6300), y: 0.56 },
  pinch: tap(t, 900) + tap(t, 1250) + ramp(t, 2500, 2700) - ramp(t, 5100, 5300),
  curl: { ...open, index: Math.max(0.03, beat(t, 6700, 3)) },
}), { ms: 9000, fps: 30 });
clip.name = 'made-up hand: two taps, a pinch and pull, three curls';
for (const f of clip.frames) for (const h of f.hands) { h.lm = h.lm.map((v) => Math.round(v * 1e5) / 1e5); h.world = h.world.map((v) => Math.round(v * 1e5) / 1e5); }
writeFileSync(new URL('../clips/made-up-hand.json', import.meta.url), JSON.stringify(clip));
writeFileSync(new URL('../clips/made-up-hand.expect.json', import.meta.url), JSON.stringify({ fires: { 'tap/tap': 2, 'pinch-pull/pull': [2, 3], 'come-here/curl': 3 }, starts: { 'pinch-pull': 1 } }, null, 2));
console.log('wrote clips/made-up-hand.json', clip.frames.length, 'frames');
