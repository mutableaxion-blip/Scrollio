// Come-here curl: a straight finger curls in, the way a hand beckons. Each curl fires once.
import { unlerp } from '../helpers.js';

const others = { index: ['middle', 'ring', 'pinky'], middle: ['index', 'ring', 'pinky'] };

export default {
  id: 'come-here',
  name: 'Come-here curl',
  about: 'A straight finger curls in, like beckoning. Fires "curl" for each curl and counts curls that follow each other.',
  settings: {
    fingers: { name: 'Which fingers curl', type: 'select', value: 'index', options: [['index', 'Index alone'], ['middle', 'Middle alone'], ['four', 'All four together']] },
    openBelow: { name: 'Straight enough when curl is under', type: 'number', value: 0.3, min: 0.05, max: 0.6, step: 0.01 },
    curlAbove: { name: 'Curled enough when curl is over', type: 'number', value: 0.6, min: 0.3, max: 0.98, step: 0.01 },
    within: { name: 'The curl must finish within', about: 'A slow fold of the finger is not a beckon.', type: 'number', value: 600, min: 100, max: 3000, step: 50, unit: 'ms' },
    rest: { name: 'What the other fingers do', about: 'Only for index alone or middle alone.', type: 'select', value: 'any', options: [['any', 'Anything'], ['curled', 'Stay curled'], ['straight', 'Stay straight']] },
    palm: { name: 'Where the palm looks', type: 'select', value: 'any', options: [['any', 'Anywhere'], ['up', 'Upward'], ['camera', 'Toward the camera'], ['away', 'Away from the camera']] },
    chain: { name: 'Curls count together within', about: 'While curls keep coming inside this time, the gesture stays on and the count climbs.', type: 'number', value: 1200, min: 0, max: 4000, step: 50, unit: 'ms' },
  },
  step(hand, mem, s, ctx) {
    const c = hand.curl;
    const curl = s.fingers === 'four' ? (c.index + c.middle + c.ring + c.pinky) / 4 : c[s.fingers];

    let allowed = true;
    if (s.fingers !== 'four' && s.rest !== 'any') {
      const mean = others[s.fingers].reduce((sum, f) => sum + c[f], 0) / 3;
      allowed = s.rest === 'curled' ? mean > 0.55 : mean < 0.35;
    }
    if (s.palm === 'up') allowed = allowed && hand.palm.normal.y < -0.4;
    if (s.palm === 'camera') allowed = allowed && hand.palm.facing > 0.3;
    if (s.palm === 'away') allowed = allowed && hand.palm.facing < -0.3;

    if (curl < s.openBelow) { mem.straightAt = ctx.t; mem.armed = true; }
    if (mem.armed && curl > s.curlAbove) {
      mem.armed = false;
      if (allowed && ctx.t - mem.straightAt <= s.within) {
        mem.count = mem.last != null && ctx.t - mem.last <= s.chain ? (mem.count || 1) + 1 : 1;
        mem.last = ctx.t;
        ctx.fire('curl', { count: mem.count, ms: ctx.t - mem.straightAt });
      }
    }
    const on = mem.last != null && ctx.t - mem.last <= s.chain;
    return { on, value: unlerp(s.openBelow, s.curlAbove, curl), data: { curl, count: on ? mem.count : 0 } };
  },
};
