// Settings for the whole kit. Every number the kit uses lives here, so nothing is hardcoded.
// A group is a named set of settings (the tracker, the view, one gesture ...).
// A setting is described by a small record:
//   { name, about, type: 'number' | 'toggle' | 'select', value, min, max, step, unit, options }
// The bench draws its controls straight from these records, so a new setting shows up without any page work.

const STORE_KEY = 'handkit-settings-v1';

export class Settings {
  constructor({ storage = null } = {}) {
    this.groups = new Map();   // id -> { id, title, about, items: { key: record } }
    this.values = {};          // 'group.key' -> value chosen by the person
    this.listeners = new Set();
    this.storage = storage;
    this.load();
  }

  define(id, { title, about = '' }, items) {
    this.groups.set(id, { id, title, about, items });
    return this;
  }

  get(id, key) {
    const full = id + '.' + key;
    if (full in this.values) return this.values[full];
    return this.groups.get(id)?.items[key]?.value;
  }

  // All values of one group as a plain object (what a gesture receives).
  of(id) {
    const out = {};
    const group = this.groups.get(id);
    if (group) for (const key of Object.keys(group.items)) out[key] = this.get(id, key);
    return out;
  }

  set(id, key, value) {
    const record = this.groups.get(id)?.items[key];
    if (record?.type === 'number') {
      value = Number(value);
      if (!Number.isFinite(value)) return;
      if (record.min != null) value = Math.max(record.min, value);
      if (record.max != null) value = Math.min(record.max, value);
    }
    this.values[id + '.' + key] = value;
    this.save();
    for (const fn of this.listeners) fn(id, key, value);
  }

  reset(id = null) {
    for (const full of Object.keys(this.values)) if (id == null || full.startsWith(id + '.')) delete this.values[full];
    this.save();
    for (const fn of this.listeners) fn(id, null, null);
  }

  onChange(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }

  export() { return JSON.stringify({ kit: 'handkit-settings', version: 1, values: this.values }, null, 2); }
  import(text) {
    const data = typeof text === 'string' ? JSON.parse(text) : text;
    if (data?.kit !== 'handkit-settings' || typeof data.values !== 'object') throw new Error('Not a Hand Kit settings file');
    this.values = { ...data.values };
    this.save();
    for (const fn of this.listeners) fn(null, null, null);
  }

  load() { try { const raw = this.storage?.getItem(STORE_KEY); if (raw) this.values = JSON.parse(raw) || {}; } catch { this.values = {}; } }
  save() { try { this.storage?.setItem(STORE_KEY, JSON.stringify(this.values)); } catch { /* storage may be closed; the kit still runs */ } }
}

// The kit's own groups. Gestures add one group each (see kit/gestures.js).
export function defineCoreSettings(settings) {
  settings.define('tracker', { title: 'Tracker', about: "Google's MediaPipe Hand Landmarker." }, {
    hands: { name: 'Hands to look for', type: 'number', value: 2, min: 1, max: 4, step: 1 },
    detect: { name: 'Finding a hand', about: 'How sure the tracker must be before a hand counts as found.', type: 'number', value: 0.5, min: 0.1, max: 0.95, step: 0.05 },
    presence: { name: 'Keeping a hand', about: 'Below this, the tracker looks for the hand afresh.', type: 'number', value: 0.5, min: 0.1, max: 0.95, step: 0.05 },
    tracking: { name: 'Following a hand', about: 'How closely a hand must match the frame before.', type: 'number', value: 0.5, min: 0.1, max: 0.95, step: 0.05 },
    engine: { name: 'Engine', about: 'Graphics chip is quicker; processor works everywhere. Auto tries the graphics chip first.', type: 'select', value: 'auto', options: [['auto', 'Auto'], ['GPU', 'Graphics chip'], ['CPU', 'Processor']] },
    pace: { name: 'Frames per second, at most', about: 'Lower saves battery; 0 means every camera frame.', type: 'number', value: 0, min: 0, max: 60, step: 5 },
  });
  settings.define('camera', { title: 'Camera', about: 'Changes here restart the camera.' }, {
    facing: { name: 'Which camera', type: 'select', value: 'user', options: [['user', 'Front (faces you)'], ['environment', 'Back']] },
    width: { name: 'Picture width asked for', type: 'number', value: 960, min: 320, max: 1920, step: 160, unit: 'px' },
    height: { name: 'Picture height asked for', type: 'number', value: 720, min: 240, max: 1080, step: 120, unit: 'px' },
    mirror: { name: 'Mirror', about: 'Mirror shows the front camera the way a mirror would. Auto mirrors the front camera only.', type: 'select', value: 'auto', options: [['auto', 'Auto'], ['on', 'Always'], ['off', 'Never']] },
  });
  settings.define('measure', { title: 'Measurements', about: 'How raw hand points become curl, pinch and movement.' }, {
    straightAt: { name: 'Finger counts as straight at', about: 'Summed bend of the three finger joints. A straight finger reads about 35° to 50° on Google\'s sample hands.', type: 'number', value: 40, min: 0, max: 90, step: 5, unit: '°' },
    curledAt: { name: 'Finger counts as fully curled at', about: 'A finger in a fist reads about 140° to 230°.', type: 'number', value: 180, min: 120, max: 270, step: 5, unit: '°' },
    thumbStraightAt: { name: 'Thumb counts as straight at', type: 'number', value: 15, min: 0, max: 60, step: 5, unit: '°' },
    thumbCurledAt: { name: 'Thumb counts as fully curled at', type: 'number', value: 80, min: 40, max: 150, step: 5, unit: '°' },
    moveSmooth: { name: 'Movement smoothing', about: 'Time over which speed readings settle.', type: 'number', value: 80, min: 0, max: 400, step: 10, unit: 'ms' },
    swapSides: { name: 'Swap left and right', about: 'Turn on if the kit names your left hand as the right hand.', type: 'toggle', value: false },
  });
  settings.define('smooth', { title: 'Steadying', about: 'One Euro filter on the hand points: steady at rest, quick in motion.' }, {
    on: { name: 'Steady the points', type: 'toggle', value: true },
    rest: { name: 'Steadiness at rest', about: 'Lower is steadier and a little slower.', type: 'number', value: 1.5, min: 0.2, max: 10, step: 0.1, unit: 'Hz' },
    quick: { name: 'Quickness in motion', about: 'Higher follows fast moves more tightly and lets more shake through.', type: 'number', value: 1, min: 0, max: 10, step: 0.1 },
  });
  settings.define('runner', { title: 'Gesture layer', about: 'Rules shared by every gesture.' }, {
    lostGrace: { name: 'Patience when a hand drops out', about: 'A gesture stays alive this long if the tracker loses the hand for a moment.', type: 'number', value: 150, min: 0, max: 1000, step: 25, unit: 'ms' },
  });
  settings.define('view', { title: 'Look of the bench', about: 'Only the drawing; no effect on tracking.' }, {
    picture: { name: 'Show the camera picture', type: 'toggle', value: true },
    dim: { name: 'Dim the picture', type: 'number', value: 0.35, min: 0, max: 0.95, step: 0.05 },
    line: { name: 'Line weight', type: 'number', value: 1.5, min: 0.5, max: 5, step: 0.25, unit: 'px' },
    dot: { name: 'Joint size', type: 'number', value: 2.25, min: 0, max: 8, step: 0.25, unit: 'px' },
    numbers: { name: 'Number the 21 points', type: 'toggle', value: false },
    labels: { name: 'Name a gesture beside the hand', type: 'toggle', value: true },
  });
  settings.define('out', { title: 'Sending gestures out', about: 'Every gesture always fires a "handkit:gesture" event on the page. These add other doors.' }, {
    channel: { name: 'Broadcast to other tabs of this site', about: 'BroadcastChannel named "handkit".', type: 'toggle', value: false },
    parent: { name: 'Post to the page that holds the kit', about: 'window.parent.postMessage, for a kit inside a frame.', type: 'toggle', value: false },
  });
  return settings;
}
