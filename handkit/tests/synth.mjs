// A made-up hand for tests: builds the 21 points of a right hand (palm to the camera, fingers up)
// from a few plain numbers, so gesture logic can be checked with no camera.
const lerp = (a, b, k) => a + (b - a) * k;
const mix = (p, q, k) => ({ x: lerp(p.x, q.x, k), y: lerp(p.y, q.y, k), z: lerp(p.z, q.z, k) });

const KNUCKLE = { index: { x: 0.025, y: -0.045 }, middle: { x: 0.003, y: -0.05 }, ring: { x: -0.017, y: -0.045 }, pinky: { x: -0.035, y: -0.035 } };
const BONE = { index: [0.04, 0.025, 0.02], middle: [0.045, 0.028, 0.022], ring: [0.04, 0.026, 0.021], pinky: [0.03, 0.019, 0.018] };

// curl: { index, middle, ring, pinky } 0..1;  pinch: 0 open .. 1 thumb tip on the index tip
export function handWorld({ curl = {}, pinch = 0 } = {}) {
  const W = new Array(21);
  W[0] = { x: 0, y: 0.04, z: 0 };
  let n = 5;
  for (const finger of ['index', 'middle', 'ring', 'pinky']) {
    const c = curl[finger] || 0;
    const bends = [80 * c, 100 * c, 70 * c];
    let p = { x: KNUCKLE[finger].x, y: KNUCKLE[finger].y, z: 0 };
    W[n++] = p;
    let total = 0;
    for (let j = 0; j < 3; j++) {
      total += bends[j] * Math.PI / 180;
      p = { x: p.x, y: p.y - Math.cos(total) * BONE[finger][j], z: p.z - Math.sin(total) * BONE[finger][j] };
      W[n++] = p;
    }
  }
  const base = { x: 0.03, y: 0.012, z: -0.004 };
  const restTip = { x: 0.085, y: -0.04, z: -0.01 };
  const tip = mix(restTip, W[8], pinch);
  W[1] = base; W[2] = mix(base, tip, 0.4); W[3] = mix(base, tip, 0.72); W[4] = tip;
  return W;
}

// One raw hand for kit.feed(). at: palm place on the screen 0..1; scale: picture heights per metre.
export function rawHand({ curl, pinch, at = { x: 0.5, y: 0.5 }, scale = 2.5, aspect = 4 / 3, side = 'Right', mirrored = false } = {}) {
  let W = handWorld({ curl, pinch });
  // A left hand is the mirror picture of a right hand; a mirrored view flips once more.
  const flip = (side === 'Left') !== mirrored;
  if (flip) W = W.map((p) => ({ x: -p.x, y: p.y, z: p.z }));
  const lm = W.map((p) => ({ x: at.x + (p.x * scale) / aspect, y: at.y + p.y * scale, z: p.z * scale }));
  return { side, score: 0.98, mirrored, lm, world: W };
}

// Builds a clip from a function of time: pose(ms) -> options for rawHand (or null for "no hand in view").
export function clipFrom(pose, { ms, fps = 30, aspect = 4 / 3 } = {}) {
  const frames = [];
  const packed = (pts) => pts.flatMap((p) => [p.x, p.y, p.z]);
  for (let t = 0; t <= ms; t += 1000 / fps) {
    const o = pose(t);
    const list = !o ? [] : Array.isArray(o) ? o : [o];
    frames.push({ t: Math.round(t), hands: list.map((h) => { const r = rawHand({ ...h, aspect }); return { side: r.side, score: r.score, mirrored: r.mirrored, lm: packed(r.lm), world: packed(r.world) }; }) });
  }
  return { kit: 'handkit-clip', version: 1, name: 'made-up hand', aspect, frames };
}

// 0 before a, 1 after b, a straight ramp between.
export const ramp = (t, a, b) => (t <= a ? 0 : t >= b ? 1 : (t - a) / (b - a));
