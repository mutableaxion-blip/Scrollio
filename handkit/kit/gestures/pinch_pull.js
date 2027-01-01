// Pinch and pull: pinch, then carry the pinch somewhere. Reports how far and which way.
import { below, unlerp } from '../helpers.js';

export default {
  id: 'pinch-pull',
  name: 'Pinch and pull',
  about: 'Pinch, then move the hand while holding. Reports the pull (left, right, up, down, toward, away) and fires "pull" for each step of distance.',
  settings: {
    finger: { name: 'Finger that meets the thumb', type: 'select', value: 'index', options: [['index', 'Index'], ['middle', 'Middle'], ['ring', 'Ring'], ['pinky', 'Pinky']] },
    closeAt: { name: 'Pinch closes when the gap is under', type: 'number', value: 0.36, min: 0.05, max: 1, step: 0.01, unit: 'palm widths' },
    openAt: { name: 'Pinch opens when the gap is over', type: 'number', value: 0.52, min: 0.1, max: 1.5, step: 0.01, unit: 'palm widths' },
    anchor: { name: 'What is followed', type: 'select', value: 'palm', options: [['palm', 'The palm (steadier)'], ['pinch', 'The pinched fingertips']] },
    startAt: { name: 'Pull begins after', type: 'number', value: 0.3, min: 0.05, max: 2, step: 0.05, unit: 'palm widths' },
    stepAt: { name: 'One step of pull', about: 'A "pull" fires each time the pull grows by this much.', type: 'number', value: 1, min: 0.2, max: 5, step: 0.1, unit: 'palm widths' },
    repeat: { name: 'Keep firing step after step', about: 'Off: one "pull" for each pinch.', type: 'toggle', value: true },
    depth: { name: 'Read toward and away', about: 'Uses how large the hand looks, so this reading is rougher than left, right, up and down.', type: 'toggle', value: true },
    depthStep: { name: 'One step toward or away', about: 'Growth or shrinkage of the hand in the picture that equals one step.', type: 'number', value: 0.3, min: 0.1, max: 1, step: 0.05 },
  },
  step(hand, mem, s, ctx) {
    const gap = hand.pinch[s.finger];
    const closed = below(mem, 'closed', gap, s.closeAt, s.openAt);
    const at = s.anchor === 'pinch' ? hand.pinchPoint : hand.palm;
    if (!closed) { mem.from = null; return { on: false, value: 0, data: null }; }
    if (!mem.from) mem.from = { x: at.x, y: at.y, size: hand.palm.size, steps: 0 };

    // The pull, in palm widths: dx to the right as seen, dy downward, dz toward the camera (in steps of depthStep).
    const dx = ((at.x - mem.from.x) * hand.aspect) / mem.from.size;
    const dy = (at.y - mem.from.y) / mem.from.size;
    const dz = s.depth ? (hand.palm.size / mem.from.size - 1) / s.depthStep * s.stepAt : 0;
    const ax = Math.abs(dx), ay = Math.abs(dy), az = Math.abs(dz);
    const distance = Math.max(Math.hypot(dx, dy), az);
    const direction = az > ax && az > ay ? (dz > 0 ? 'toward' : 'away') : ax >= ay ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');

    const on = distance >= s.startAt || mem.pulling === true;
    mem.pulling = on;
    const data = { dx, dy, dz, distance, direction, steps: mem.from.steps, x: at.x, y: at.y };
    const steps = Math.floor(distance / s.stepAt);
    if (steps > mem.from.steps && (s.repeat || mem.from.steps === 0)) {
      mem.from.steps = s.repeat ? steps : 1;
      data.steps = mem.from.steps;
      ctx.fire('pull', { direction, steps: mem.from.steps, dx, dy, dz, distance });
    }
    return { on, value: unlerp(0, s.stepAt, distance), data };
  },
};
