// Checks for the kit's heart, run with:  node tests/run.mjs
// The first part uses a made-up hand; the second part replays every clip in clips/ that has a
// matching .expect.json file beside the clip.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { HandKit } from '../kit/handkit.js';
import { runClip, readClip } from '../kit/recorder.js';
import { clipFrom, rawHand, ramp } from './synth.mjs';

const here = dirname(fileURLToPath(import.meta.url));
let held = 0, missed = 0;
const check = (name, ok, detail = '') => { if (ok) held++; else { missed++; console.log('  MISSED: ' + name + (detail ? '  (' + detail + ')' : '')); } };
const fires = (events, gesture, what) => events.filter((e) => e.gesture === gesture && e.phase === 'fire' && (!what || e.what === what));
const phases = (events, gesture) => events.filter((e) => e.gesture === gesture && e.phase !== 'move' && e.phase !== 'fire').map((e) => e.phase).join(' ');
const open = { index: 0.02, middle: 0.02, ring: 0.02, pinky: 0.02 };

// 1. A held pinch: starts, ends, and is not a tap.
{
  const kit = new HandKit();
  const clip = clipFrom((t) => ({ curl: open, pinch: ramp(t, 300, 400) - ramp(t, 1000, 1100) }), { ms: 1500 });
  const ev = runClip(kit, clip);
  check('held pinch starts and ends once', phases(ev, 'pinch') === 'start end', phases(ev, 'pinch'));
  check('held pinch is no tap', fires(ev, 'tap').length === 0);
  check('still pinch is no pull', phases(ev, 'pinch-pull') === '');
}
// 2. Two quick taps: tap count 1 then 2.
{
  const kit = new HandKit();
  const tapAt = (t, a) => ramp(t, a, a + 60) - ramp(t, a + 120, a + 180);
  const clip = clipFrom((t) => ({ curl: open, pinch: tapAt(t, 300) + tapAt(t, 600) }), { ms: 1200 });
  const taps = fires(runClip(kit, clip), 'tap', 'tap');
  check('two taps fire twice', taps.length === 2, String(taps.length));
  check('taps count 1 then 2', taps.map((e) => e.data.count).join() === '1,2', taps.map((e) => e.data.count).join());
}
// 3. Pinch and pull to the right by three palm widths: three steps, direction right. Same at half the size.
for (const scale of [2.5, 1.25]) {
  const kit = new HandKit();
  const palm = 0.0608 * scale;   // palm width of the made-up hand as a share of picture height
  const clip = clipFrom((t) => ({ curl: open, scale, pinch: ramp(t, 200, 300) - ramp(t, 1500, 1600), at: { x: 0.3 + (ramp(t, 400, 1300) * 3.2 * palm) / (4 / 3), y: 0.5 } }), { ms: 2000 });
  const ev = runClip(kit, clip);
  const pulls = fires(ev, 'pinch-pull', 'pull');
  check('pull fires three steps at scale ' + scale, pulls.length === 3, String(pulls.length));
  check('pull direction is right at scale ' + scale, pulls.every((e) => e.data.direction === 'right'));
  check('pull starts and ends at scale ' + scale, phases(ev, 'pinch-pull') === 'start end', phases(ev, 'pinch-pull'));
}
// 4. Pull upward and toward the camera.
{
  const kit = new HandKit();
  const up = clipFrom((t) => ({ curl: open, pinch: ramp(t, 200, 300), at: { x: 0.5, y: 0.8 - ramp(t, 400, 1200) * 0.3 } }), { ms: 1400 });
  check('pull upward reads up', fires(runClip(kit, up), 'pinch-pull').every((e) => e.data.direction === 'up') && fires(runClip(kit, up), 'pinch-pull').length >= 1);
  const near = clipFrom((t) => ({ curl: open, pinch: ramp(t, 200, 300), scale: 2 + ramp(t, 400, 1200) * 1.4 }), { ms: 1400 });
  const ev = fires(runClip(kit, near), 'pinch-pull');
  check('pull toward the camera reads toward', ev.length >= 1 && ev.every((e) => e.data.direction === 'toward'), ev.map((e) => e.data.direction).join());
}
// 5. Come-here: three quick index curls count 1, 2, 3; a slow fold does not count.
{
  const kit = new HandKit();
  const beat = (t) => 0.5 - 0.5 * Math.cos((2 * Math.PI * Math.max(0, t - 200)) / 400);
  const quick = clipFrom((t) => ({ curl: { ...open, index: t < 200 || t > 1400 ? 0.02 : Math.max(0.02, beat(t)) } }), { ms: 1800 });
  const curls = fires(runClip(kit, quick), 'come-here', 'curl');
  check('three curls fire three times', curls.length === 3, String(curls.length));
  check('curls count 1, 2, 3', curls.map((e) => e.data.count).join() === '1,2,3');
  const slow = clipFrom((t) => ({ curl: { ...open, index: ramp(t, 200, 3800) } }), { ms: 4200 });
  check('a slow fold is no curl', fires(runClip(kit, slow), 'come-here').length === 0);
  kit.settings.set('gesture.come-here', 'rest', 'curled');
  check('curl with the other fingers straight is refused when "stay curled" is asked', fires(runClip(kit, quick), 'come-here').length === 0);
  kit.settings.set('gesture.come-here', 'fingers', 'four'); kit.settings.set('gesture.come-here', 'rest', 'any');
  const four = clipFrom((t) => { const c = t < 200 || t > 1400 ? 0.02 : Math.max(0.02, beat(t)); return { curl: { index: c, middle: c, ring: c, pinky: c } }; }, { ms: 1800 });
  check('four fingers together curl three times', fires(runClip(kit, four), 'come-here').length === 3);
}
// 6. A hand that leaves mid-pinch closes the pinch.
{
  const kit = new HandKit();
  const clip = clipFrom((t) => (t > 800 && t < 1600 ? null : { curl: open, pinch: ramp(t, 200, 300) }), { ms: 1300 });
  const ev = runClip(kit, clip);
  const end = ev.find((e) => e.gesture === 'pinch' && e.phase === 'end');
  check('pinch ends when the hand leaves', !!end && end.data.why === 'hand left', end?.data?.why);
}
// 7. A one-frame dropout inside the patience time does not break a pinch.
{
  const kit = new HandKit();
  const clip = clipFrom((t) => (t > 590 && t < 640 ? null : { curl: open, pinch: ramp(t, 200, 300) - ramp(t, 1000, 1100) }), { ms: 1400 });
  check('pinch survives a short dropout', phases(runClip(kit, clip), 'pinch') === 'start end', phases(runClip(kit, clip), 'pinch'));
}
// 8. Palm facing: toward the camera for either hand, mirrored or not; away when the hand is turned.
{
  for (const side of ['Right', 'Left']) for (const mirrored of [false, true]) {
    const kit = new HandKit();
    const f = kit.feed([rawHand({ curl: open, side, mirrored })], { t: 1 });
    check(`palm toward camera: ${side}${mirrored ? ' mirrored' : ''}`, f.hands[0].palm.facing > 0.9, String(f.hands[0].palm.facing));
  }
  const kit = new HandKit();
  const back = rawHand({ curl: open, side: 'Left' }); back.side = 'Right';   // a right hand seen from behind looks like a left hand from the front
  check('back of the hand reads away', kit.feed([back], { t: 1 }).hands[0].palm.facing < -0.9);
}
// 9. Measurements: curl and pinch gaps of the made-up hand.
{
  const kit = new HandKit();
  const flat = kit.feed([rawHand({ curl: open })], { t: 1 }).hands[0];
  check('straight fingers read near 0 curl', Math.max(flat.curl.index, flat.curl.middle, flat.curl.ring, flat.curl.pinky) < 0.15, JSON.stringify(flat.curl));
  check('open hand has a wide pinch gap', flat.pinch.index > 0.8, String(flat.pinch.index));
  kit.reset();
  const fist = kit.feed([rawHand({ curl: { index: 1, middle: 1, ring: 1, pinky: 1 } })], { t: 1 }).hands[0];
  check('curled fingers read near 1 curl', Math.min(fist.curl.index, fist.curl.middle, fist.curl.ring, fist.curl.pinky) > 0.9, JSON.stringify(fist.curl));
}
// 10. Switching a gesture off silences the gesture; two hands keep separate memories.
{
  const kit = new HandKit();
  kit.settings.set('gesture.pinch', 'on', false);
  const clip = clipFrom((t) => ({ curl: open, pinch: ramp(t, 300, 400) }), { ms: 900 });
  check('a gesture switched off stays silent', runClip(kit, clip).filter((e) => e.gesture === 'pinch').length === 0);
  const both = new HandKit();
  const two = clipFrom((t) => [{ curl: open, side: 'Left', at: { x: 0.25, y: 0.5 }, pinch: ramp(t, 300, 400) }, { curl: open, side: 'Right', at: { x: 0.75, y: 0.5 }, pinch: 0 }], { ms: 900 });
  const starts = runClip(both, two).filter((e) => e.gesture === 'pinch' && e.phase === 'start');
  check('only the pinching hand pinches', starts.length === 1 && starts[0].hand === 'Left', starts.map((e) => e.hand).join());
}
// 11. Settings: travel in and out as a file; a wrong file is refused.
{
  const kit = new HandKit();
  kit.settings.set('gesture.tap', 'longest', 500);
  const other = new HandKit();
  other.settings.import(kit.settings.export());
  check('settings travel as a file', other.settings.get('gesture.tap', 'longest') === 500);
  let refused = false; try { other.settings.import('{"kit":"something else"}'); } catch { refused = true; }
  check('a wrong settings file is refused', refused);
  other.settings.reset('gesture.tap');
  check('reset returns a group to the starting values', other.settings.get('gesture.tap', 'longest') === 350);
}

// Recorded clips with expectations: clips/<name>.json + clips/<name>.expect.json
//   { "fires": { "tap/tap": 2, "come-here/curl": [2, 4] }, "none": ["pinch-pull"] }
const clipDir = join(here, '..', 'clips');
if (existsSync(clipDir)) for (const file of readdirSync(clipDir).filter((f) => f.endsWith('.expect.json'))) {
  const name = file.replace('.expect.json', '');
  const clip = readClip(readFileSync(join(clipDir, name + '.json'), 'utf8'));
  const expect = JSON.parse(readFileSync(join(clipDir, file), 'utf8'));
  const ev = runClip(new HandKit(), clip);
  for (const [k, want] of Object.entries(expect.fires || {})) {
    const [g, what] = k.split('/');
    const n = fires(ev, g, what).length;
    const [lo, hi] = Array.isArray(want) ? want : [want, want];
    check(`clip "${name}": ${k} fires ${lo === hi ? lo : lo + ' to ' + hi} times`, n >= lo && n <= hi, 'fired ' + n);
  }
  for (const g of expect.none || []) check(`clip "${name}": no ${g}`, ev.filter((e) => e.gesture === g).length === 0);
  for (const [g, want] of Object.entries(expect.starts || {})) {
    const n = ev.filter((e) => e.gesture === g && e.phase === 'start').length;
    const [lo, hi] = Array.isArray(want) ? want : [want, want];
    check(`clip "${name}": ${g} starts ${lo === hi ? lo : lo + ' to ' + hi} times`, n >= lo && n <= hi, 'started ' + n);
  }
}

console.log(`${held} checks held, ${missed} missed`);
process.exit(missed ? 1 : 0);
