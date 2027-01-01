// Small tools for writing a gesture. Each tool keeps its own note in the gesture's memory (mem).
export { clamp01, unlerp } from './filters.js';

// True once value drops under closeAt; stays true until value rises over openAt.
// Two thresholds keep a gesture from flickering at the edge.
export function below(mem, name, value, closeAt, openAt) {
  if (mem[name]) { if (value > Math.max(openAt, closeAt)) mem[name] = false; }
  else if (value < closeAt) mem[name] = true;
  return !!mem[name];
}

// True once value rises over onAt; stays true until value drops under offAt.
export function above(mem, name, value, onAt, offAt) {
  if (mem[name]) { if (value < Math.min(offAt, onAt)) mem[name] = false; }
  else if (value > onAt) mem[name] = true;
  return !!mem[name];
}

// How long (ms) a condition has held without a break; 0 while the condition is false.
export function heldFor(mem, name, condition, t) {
  if (!condition) { mem[name] = null; return 0; }
  if (mem[name] == null) mem[name] = t;
  return t - mem[name];
}

// Distance between two palm places, in palm widths.
export function travel(from, hand) {
  return Math.hypot((hand.palm.x - from.x) * hand.aspect, hand.palm.y - from.y) / hand.palm.size;
}
