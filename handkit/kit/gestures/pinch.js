// Pinch: the thumb tip meets a fingertip and stays there.
import { below, heldFor, unlerp } from '../helpers.js';

export default {
  id: 'pinch',
  name: 'Pinch',
  about: 'Thumb tip meets a fingertip and stays. Starts, moves with the hand, ends on release.',
  settings: {
    finger: { name: 'Finger that meets the thumb', type: 'select', value: 'index', options: [['index', 'Index'], ['middle', 'Middle'], ['ring', 'Ring'], ['pinky', 'Pinky']] },
    closeAt: { name: 'Closes when the gap is under', type: 'number', value: 0.36, min: 0.05, max: 1, step: 0.01, unit: 'palm widths' },
    openAt: { name: 'Opens when the gap is over', type: 'number', value: 0.52, min: 0.1, max: 1.5, step: 0.01, unit: 'palm widths' },
    settle: { name: 'Must stay closed for', about: 'Keeps a brush of the fingers from counting.', type: 'number', value: 30, min: 0, max: 500, step: 10, unit: 'ms' },
  },
  step(hand, mem, s, ctx) {
    const gap = hand.pinch[s.finger];
    const closed = below(mem, 'closed', gap, s.closeAt, s.openAt);
    const on = closed && heldFor(mem, 'since', closed, ctx.t) >= s.settle;
    return { on, value: unlerp(1, s.closeAt, gap), data: { gap, x: hand.pinchPoint.x, y: hand.pinchPoint.y } };
  },
};
