// A gesture to copy. Save a copy under a new name, change the id, then list the copy in index.js.
//
// step() runs once per frame for each hand in view and answers three things:
//   on     true while the gesture is happening (the kit sends start / move / end from this)
//   value  0..1, a strength for the meter on the bench
//   data   anything a listener may want (places, distances, counts)
// For a one-off moment, call ctx.fire('some name', { ... }).
//
// What a hand carries (all steadied already):
//   hand.curl.index            0 straight .. 1 curled   (thumb, index, middle, ring, pinky)
//   hand.pinch.index           gap thumb tip to fingertip, in palm widths (index, middle, ring, pinky)
//   hand.spread                mean angle between neighbouring fingers, degrees
//   hand.palm.x, hand.palm.y   place on the screen, 0..1 (x rightward as seen, y downward)
//   hand.palm.size             apparent palm width (grows as the hand nears the camera)
//   hand.palm.facing           +1 palm toward the camera .. -1 back of the hand toward the camera
//   hand.palm.normal           the way the palm looks, {x, y, z}
//   hand.vel.x, .y, .speed     palm movement, palm widths per second
//   hand.approach              positive while the hand comes toward the camera
//   hand.point                 the way the index finger points, {x, y, z}
//   hand.tips.index            fingertip places on the screen
//   hand.side                  'Left' or 'Right';  hand.lm and hand.world hold the 21 raw points
//
// mem is this gesture's own memory for this hand (starts empty). s holds the settings below.
// ctx: { t (ms), dt (s), fire(name, data), hands (every hand in view), other (the other hand or null) }
import { above, heldFor } from '../helpers.js';

export default {
  id: 'open-palm-hold',
  name: 'Open palm hold',
  about: 'A flat open hand, palm to the camera, held still for a moment.',
  on: false,                       // a gesture may start switched off
  settings: {
    flat: { name: 'Fingers straight enough under curl', type: 'number', value: 0.25, min: 0.05, max: 0.6, step: 0.01 },
    hold: { name: 'Hold for', type: 'number', value: 400, min: 0, max: 3000, step: 50, unit: 'ms' },
  },
  step(hand, mem, s, ctx) {
    const c = hand.curl;
    const flat = Math.max(c.index, c.middle, c.ring, c.pinky) < s.flat;
    const toCamera = above(mem, 'toCamera', hand.palm.facing, 0.5, 0.3);
    const ms = heldFor(mem, 'since', flat && toCamera, ctx.t);
    const on = ms >= s.hold;
    if (on && !mem.told) { mem.told = true; ctx.fire('held', { x: hand.palm.x, y: hand.palm.y }); }
    if (!on) mem.told = false;
    return { on, value: s.hold ? Math.min(1, ms / s.hold) : (flat && toCamera ? 1 : 0), data: { x: hand.palm.x, y: hand.palm.y } };
  },
};
