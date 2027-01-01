// Smoothing tools for the kit. Nothing here knows about hands.

// One Euro filter (Casiez, Roussel and Vogel, 2012): steady when the value rests, quick when the value moves.
export class OneEuro {
  constructor() { this.has = false; this.x = 0; this.dx = 0; }
  reset() { this.has = false; }
  // gain turns the value's own units into palm widths, so one "quickness" number suits every kind of point.
  step(value, dt, minCutoff, beta, gain = 1, dCutoff = 1) {
    if (!this.has || !(dt > 0)) { this.has = true; this.x = value; this.dx = 0; return value; }
    const dRaw = (value - this.x) / dt;
    this.dx += alpha(dCutoff, dt) * (dRaw - this.dx);
    const cutoff = minCutoff + beta * Math.abs(this.dx) * gain;
    this.x += alpha(cutoff, dt) * (value - this.x);
    return this.x;
  }
}
function alpha(cutoff, dt) { const tau = 1 / (2 * Math.PI * cutoff); return 1 / (1 + tau / dt); }

// A bank of One Euro filters for a list of points ({x,y,z}).
export class PointBank {
  constructor(count) { this.f = Array.from({ length: count * 3 }, () => new OneEuro()); }
  reset() { for (const f of this.f) f.reset(); }
  step(points, dt, minCutoff, beta, gain = 1) {
    return points.map((p, i) => ({
      x: this.f[i * 3].step(p.x, dt, minCutoff, beta, gain),
      y: this.f[i * 3 + 1].step(p.y, dt, minCutoff, beta, gain),
      z: this.f[i * 3 + 2].step(p.z, dt, minCutoff, beta, gain),
    }));
  }
}

// Exponential smoothing with a time constant in milliseconds (0 = no smoothing).
export function ease(previous, value, dt, ms) {
  if (previous == null || !(ms > 0)) return value;
  const k = 1 - Math.exp(-(dt * 1000) / ms);
  return previous + (value - previous) * k;
}

export const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const unlerp = (a, b, v) => (b === a ? 0 : clamp01((v - a) / (b - a)));
