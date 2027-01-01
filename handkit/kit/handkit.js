// Hand Kit: the heart. Raw hand points go in through feed(); measurements and gesture events come out.
// This file needs no camera and no browser, so the same heart runs live, on a replayed clip, and in tests.

import { Settings, defineCoreSettings } from './settings.js';
import { Measurer } from './features.js';
import { GestureRunner } from './gestures.js';
import { gestures as starterGestures } from './gestures/index.js';

export const VERSION = '0.1.0';

export class HandKit {
  constructor({ settings = null, storage = null, gestures = starterGestures } = {}) {
    this.settings = settings || defineCoreSettings(new Settings({ storage }));
    this.measurer = new Measurer(this.settings);
    this.listeners = { frame: new Set(), gesture: new Set() };
    this.runner = new GestureRunner(this.settings, (event) => this.tell('gesture', event));
    for (const def of gestures) this.runner.add(def);
    this.lastKeys = new Set();
    this.frame = null;
  }

  on(type, fn) { this.listeners[type].add(fn); return () => this.listeners[type].delete(fn); }
  tell(type, payload) { for (const fn of this.listeners[type]) fn(payload); }
  addGesture(def) { this.runner.add(def); return this; }

  // rawHands: [{ side: 'Left'|'Right', score, mirrored, lm: [{x,y,z}*21], world: [{x,y,z}*21] }]
  // aspect: picture width / height.  t: milliseconds, always growing.
  feed(rawHands, { aspect = 4 / 3, t }) {
    // Name each hand: side plus a number, counted left to right, so two right hands stay apart.
    const sorted = [...rawHands].sort((a, b) => a.lm[0].x - b.lm[0].x);
    const counts = {};
    const hands = [];
    const keys = new Set();
    for (const raw of sorted) {
      counts[raw.side] = (counts[raw.side] || 0) + 1;
      const key = raw.side + (counts[raw.side] > 1 ? ' ' + counts[raw.side] : '');
      keys.add(key);
      hands.push(this.measurer.measure(key, raw, aspect, t));
    }
    for (const key of this.lastKeys) if (!keys.has(key)) this.measurer.forget(key);
    this.lastKeys = keys;
    this.runner.step(hands, t);
    this.frame = { t, aspect, hands, raw: rawHands };
    this.tell('frame', this.frame);
    return this.frame;
  }

  reset() { this.measurer.forgetAll(); this.runner.reset(); this.lastKeys = new Set(); this.frame = null; }
}
