// Thumb to index tap: the thumb tip touches a fingertip and lets go again quickly.
import { below, travel, unlerp } from '../helpers.js';

export default {
  id: 'tap',
  name: 'Thumb to index tap',
  about: 'Thumb tip touches a fingertip and lets go quickly. Fires "tap", and counts taps that follow each other.',
  settings: {
    finger: { name: 'Finger that meets the thumb', type: 'select', value: 'index', options: [['index', 'Index'], ['middle', 'Middle'], ['ring', 'Ring'], ['pinky', 'Pinky']] },
    closeAt: { name: 'Touch when the gap is under', type: 'number', value: 0.36, min: 0.05, max: 1, step: 0.01, unit: 'palm widths' },
    openAt: { name: 'Let go when the gap is over', type: 'number', value: 0.52, min: 0.1, max: 1.5, step: 0.01, unit: 'palm widths' },
    shortest: { name: 'Shortest touch', about: 'Shorter touches count as tracker flicker.', type: 'number', value: 20, min: 0, max: 200, step: 5, unit: 'ms' },
    longest: { name: 'Longest touch', about: 'A longer touch is a pinch, not a tap.', type: 'number', value: 350, min: 80, max: 1500, step: 10, unit: 'ms' },
    still: { name: 'Hand may drift at most', about: 'A touch while the hand travels far is not a tap.', type: 'number', value: 0.6, min: 0.1, max: 5, step: 0.1, unit: 'palm widths' },
    chain: { name: 'Taps count together within', about: 'Two taps inside this time read as a double tap (count 2), and so on.', type: 'number', value: 400, min: 0, max: 1500, step: 25, unit: 'ms' },
  },
  step(hand, mem, s, ctx) {
    const gap = hand.pinch[s.finger];
    const was = !!mem.closed;
    const closed = below(mem, 'closed', gap, s.closeAt, s.openAt);
    if (closed && !was) { mem.downAt = ctx.t; mem.downPlace = { x: hand.palm.x, y: hand.palm.y }; }
    if (!closed && was && mem.downAt != null) {
      const ms = ctx.t - mem.downAt;
      if (ms >= s.shortest && ms <= s.longest && travel(mem.downPlace, hand) <= s.still) {
        mem.count = mem.lastTap != null && ctx.t - mem.lastTap <= s.chain ? (mem.count || 1) + 1 : 1;
        mem.lastTap = ctx.t;
        ctx.fire('tap', { count: mem.count, ms, x: hand.pinchPoint.x, y: hand.pinchPoint.y });
      }
      mem.downAt = null;
    }
    return { on: false, value: unlerp(1, s.closeAt, gap), data: { gap } };
  },
};
