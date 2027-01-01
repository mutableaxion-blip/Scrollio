// The gesture layer. A gesture is one small file (see kit/gestures/) that looks at one hand's
// measurements each frame and answers { on, value, data }. This runner turns the answers into events:
//
//   start  the gesture began        (on went from false to true)
//   move   the gesture continues    (every frame while on)
//   end    the gesture stopped      (on went back to false, or the hand left)
//   fire   a one-off moment         (the gesture called ctx.fire('tap', {...}))
//
// Every event: { gesture, name, phase, what, hand, key, t, value, data }

export class GestureRunner {
  constructor(settings, emit) {
    this.settings = settings;
    this.emit = emit;
    this.defs = [];
    this.states = new Map();   // 'gestureId|handKey' -> { mem, on, value, data, seen }
  }

  add(def) {
    if (!def?.id || typeof def.step !== 'function') throw new Error('A gesture needs an id and a step function');
    if (this.defs.some((d) => d.id === def.id)) throw new Error('Two gestures share the id "' + def.id + '"');
    this.settings.define('gesture.' + def.id, { title: def.name || def.id, about: def.about || '' }, {
      on: { name: 'On', type: 'toggle', value: def.on !== false },
      ...(def.settings || {}),
    });
    this.defs.push(def);
    return this;
  }

  // Live reading for the bench: { on, value, data } of one gesture on one hand (or the strongest hand).
  reading(id, key = null) {
    let best = null;
    for (const [k, st] of this.states) {
      const [gid, hkey] = k.split('|');
      if (gid !== id || (key && hkey !== key)) continue;
      if (!best || (st.on && !best.on) || (st.on === best.on && (st.value || 0) > (best.value || 0))) best = st;
    }
    return best;
  }

  step(hands, t) {
    const grace = this.settings.get('runner', 'lostGrace');
    for (const def of this.defs) {
      const set = this.settings.of('gesture.' + def.id);
      for (const hand of hands) {
        const k = def.id + '|' + hand.key;
        let st = this.states.get(k);
        if (!st) { st = { mem: {}, on: false, value: 0, data: null, seen: t, side: hand.side, key: hand.key }; this.states.set(k, st); }
        st.seen = t; st.side = hand.side;
        if (!set.on) { if (st.on) this.finish(def, st, t, 'switched off'); st.mem = {}; st.value = 0; continue; }
        const ctx = {
          t, dt: hand.dt, hands,
          other: hands.find((h) => h !== hand) || null,
          fire: (what, data = {}) => this.send(def, st, 'fire', t, st.value, data, what),
        };
        let answer;
        try { answer = def.step(hand, st.mem, set, ctx) || {}; }
        catch (error) { answer = {}; if (!st.broken) { st.broken = true; console.error('Gesture "' + def.id + '" threw:', error); } }
        st.value = answer.value ?? (answer.on ? 1 : 0);
        st.data = answer.data ?? null;
        if (answer.on && !st.on) { st.on = true; this.send(def, st, 'start', t, st.value, st.data); }
        else if (answer.on && st.on) this.send(def, st, 'move', t, st.value, st.data);
        else if (!answer.on && st.on) this.finish(def, st, t, 'let go');
      }
    }
    // Hands that left: close their gestures after the patience time.
    for (const [k, st] of this.states) {
      if (st.seen === t || t - st.seen <= grace) continue;
      const def = this.defs.find((d) => d.id === k.split('|')[0]);
      if (st.on && def) this.finish(def, st, t, 'hand left');
      this.states.delete(k);
    }
  }

  finish(def, st, t, why) { st.on = false; this.send(def, st, 'end', t, 0, { ...(st.data || {}), why }); }

  send(def, st, phase, t, value, data, what = null) {
    this.emit({ gesture: def.id, name: def.name || def.id, phase, what, hand: st.side, key: st.key, t, value, data: data || {} });
  }

  reset() { this.states.clear(); }
}
