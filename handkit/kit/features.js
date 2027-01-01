// Measurements: 21 raw hand points in, plain numbers a gesture can reason with out.
//
// Point numbers (Google's order): 0 wrist; thumb 1 2 3 4; index 5 6 7 8; middle 9 10 11 12;
// ring 13 14 15 16; pinky 17 18 19 20. The last number of each finger is the fingertip.
//
// Units, so that a gesture works near the camera and far from the camera alike:
//   distances between fingers  -> palm widths (index knuckle to pinky knuckle = 1)
//   places on the screen       -> 0..1 across (x, left to right as seen) and 0..1 down (y)
//   movement                   -> palm widths per second

import { PointBank, ease, clamp01, unlerp } from './filters.js';

export const FINGERS = ['thumb', 'index', 'middle', 'ring', 'pinky'];
export const JOINTS = { thumb: [1, 2, 3, 4], index: [5, 6, 7, 8], middle: [9, 10, 11, 12], ring: [13, 14, 15, 16], pinky: [17, 18, 19, 20] };
export const TIP = { thumb: 4, index: 8, middle: 12, ring: 16, pinky: 20 };
export const BONES = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12], [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17]];

// Shares of the palm's width held by three other palm bones (measured on Google's sample hands).
const PALM = { wristToMiddle: 0.72, wristToIndex: 0.68, wristToPinky: 0.88 };

const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const len = (v) => Math.hypot(v.x, v.y, v.z);
const dist = (a, b) => len(sub(a, b));
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a, b) => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const unit = (v) => { const l = len(v) || 1; return { x: v.x / l, y: v.y / l, z: v.z / l }; };
const degrees = (a, b) => { const d = dot(a, b) / ((len(a) * len(b)) || 1); return Math.acos(d < -1 ? -1 : d > 1 ? 1 : d) * 180 / Math.PI; };

// Keeps what must be remembered between frames for each hand (filters, last place).
export class Measurer {
  constructor(settings) { this.settings = settings; this.memory = new Map(); }

  forget(key) { this.memory.delete(key); }
  forgetAll() { this.memory.clear(); }

  // raw: { side, score, lm: [{x,y,z}*21] in view space, world: [{x,y,z}*21] in metres }
  // aspect: picture width / picture height.  t: time in milliseconds.
  measure(key, raw, aspect, t) {
    const m = this.settings.of('measure');
    const s = this.settings.of('smooth');
    let mem = this.memory.get(key);
    if (!mem) { mem = { lm: new PointBank(21), world: new PointBank(21), t: null }; this.memory.set(key, mem); }
    const dt = mem.t == null ? 0 : Math.max(0, (t - mem.t) / 1000);
    if (dt > 0.5) { mem.lm.reset(); mem.world.reset(); mem.vel = null; mem.approach = null; mem.place = null; }

    // Both kinds of point are steadied in the same unit (palm widths per second), so one pair of dials fits both.
    const lm = s.on ? mem.lm.step(raw.lm, dt, s.rest, s.quick, 1 / (mem.place?.size || 0.15)) : raw.lm;
    const W = s.on ? mem.world.step(raw.world, dt, s.rest, s.quick, 1 / 0.08) : raw.world;

    // The palm's width is the kit's ruler. The ruler is read from four palm bones together, so a hand seen
    // edge-on (where one bone looks short) still gives a steady ruler.
    const palmWidth = (dist(W[5], W[17]) + PALM.wristToMiddle * dist(W[0], W[9]) + PALM.wristToIndex * dist(W[0], W[5]) + PALM.wristToPinky * dist(W[0], W[17])) / 4 || 0.08;

    // Which way the palm looks. facing: +1 palm toward the camera, -1 back of the hand toward the camera.
    // A left hand is a right hand's mirror picture, and a mirrored view flips the picture once more.
    let normal = unit(cross(sub(W[5], W[0]), sub(W[17], W[0])));
    if ((raw.side === 'Left') !== !!raw.mirrored) normal = { x: -normal.x, y: -normal.y, z: -normal.z };
    const facing = -normal.z;

    // Curl of each finger: 0 straight, 1 fully curled. The knuckle's bend is read as the finger's lean
    // out of the palm's plane; the two finger joints are read as the angle between neighbouring bones.
    const flex = {}, curl = {};
    for (const finger of FINGERS) {
      const [a, b, c, d] = JOINTS[finger];
      if (finger === 'thumb') {
        flex.thumb = degrees(sub(W[b], W[a]), sub(W[c], W[b])) + degrees(sub(W[c], W[b]), sub(W[d], W[c]));
        curl.thumb = unlerp(m.thumbStraightAt, m.thumbCurledAt, flex.thumb);
      } else {
        const lean = Math.abs(Math.asin(Math.max(-1, Math.min(1, dot(unit(sub(W[b], W[a])), normal))))) * 180 / Math.PI;
        flex[finger] = lean + degrees(sub(W[b], W[a]), sub(W[c], W[b])) + degrees(sub(W[c], W[b]), sub(W[d], W[c]));
        curl[finger] = unlerp(m.straightAt, m.curledAt, flex[finger]);
      }
    }

    // Pinch: gap between the thumb tip and each other fingertip, in palm widths.
    const pinch = {};
    for (const finger of FINGERS.slice(1)) pinch[finger] = dist(W[4], W[TIP[finger]]) / palmWidth;

    // Spread: mean angle between neighbouring fingers (knuckle to tip).
    const dir = (f) => sub(W[JOINTS[f][3]], W[JOINTS[f][0]]);
    const spread = (degrees(dir('index'), dir('middle')) + degrees(dir('middle'), dir('ring')) + degrees(dir('ring'), dir('pinky'))) / 3;

    // Place on the screen and apparent size. The size comes from matching the flat picture to the
    // 3D hand, so turning the hand does not read as moving away.
    const ax = (p) => ({ x: p.x * aspect, y: p.y });
    let cx = 0, cy = 0, wx = 0, wy = 0;
    for (let i = 0; i < 21; i++) { cx += lm[i].x * aspect; cy += lm[i].y; wx += W[i].x; wy += W[i].y; }
    cx /= 21; cy /= 21; wx /= 21; wy /= 21;
    let pictureSpread = 0, worldSpread = 0;
    for (let i = 0; i < 21; i++) {
      pictureSpread += (lm[i].x * aspect - cx) ** 2 + (lm[i].y - cy) ** 2;
      worldSpread += (W[i].x - wx) ** 2 + (W[i].y - wy) ** 2;
    }
    const perMetre = Math.sqrt(pictureSpread / (worldSpread || 1e-9));   // picture heights per metre
    const size = perMetre * palmWidth;                                    // palm width as a share of picture height
    const palmPts = [0, 5, 9, 13, 17];
    const palm = { x: 0, y: 0 };
    for (const i of palmPts) { palm.x += lm[i].x / palmPts.length; palm.y += lm[i].y / palmPts.length; }

    // Movement of the palm, in palm widths per second (x to the right as seen, y downward),
    // and approach: positive while the hand comes toward the camera.
    let vel = { x: 0, y: 0 }, approach = 0;
    if (mem.place && dt > 0) {
      const rawVel = { x: ((palm.x - mem.place.x) * aspect) / size / dt, y: (palm.y - mem.place.y) / size / dt };
      vel = { x: ease(mem.vel?.x, rawVel.x, dt, m.moveSmooth), y: ease(mem.vel?.y, rawVel.y, dt, m.moveSmooth) };
      approach = ease(mem.approach, Math.log(size / mem.place.size) / dt, dt, m.moveSmooth);
    }
    mem.place = { x: palm.x, y: palm.y, size };
    mem.vel = vel; mem.approach = approach; mem.t = t;

    const tips = {};
    for (const finger of FINGERS) tips[finger] = { x: lm[TIP[finger]].x, y: lm[TIP[finger]].y };

    return {
      key, side: raw.side, score: raw.score, t, dt, aspect,
      lm, world: W,
      curl, flex, pinch, spread,
      palm: { x: palm.x, y: palm.y, size, facing, normal },
      vel: { x: vel.x, y: vel.y, speed: Math.hypot(vel.x, vel.y) },
      approach,
      point: unit(sub(W[8], W[5])),
      tips,
      pinchPoint: { x: (lm[4].x + lm[8].x) / 2, y: (lm[4].y + lm[8].y) / 2 },
      palmWidth,
    };
  }
}

export { clamp01, unlerp };
