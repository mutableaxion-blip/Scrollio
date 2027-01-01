// Drawing the hands on a canvas: slim bones, small joints, and a soft ring where a gesture fires.
import { BONES, TIP } from './features.js';

// Where the picture sits inside the canvas (the picture keeps its shape and is centred).
export function pictureBox(width, height, aspect) {
  const w = Math.min(width, height * aspect), h = w / aspect;
  return { x: (width - w) / 2, y: (height - h) / 2, w, h };
}

export class HandPainter {
  constructor(kit, look = {}) {
    this.kit = kit;
    this.look = { ink: '#f3f0e8', soft: 'rgba(243,240,232,0.55)', glow: '#e9c46a', font: '500 12px Jost, system-ui, sans-serif', ...look };
    this.flashes = [];
    kit.on('gesture', (e) => {
      if (e.phase === 'fire' || e.phase === 'start') this.flashes.push({ e, born: performance.now() });
      if (this.flashes.length > 24) this.flashes.shift();
    });
  }

  paint(ctx, width, height, frame) {
    ctx.clearRect(0, 0, width, height);
    if (!frame) return;
    const v = this.kit.settings.of('view');
    const box = pictureBox(width, height, frame.aspect);
    const at = (p) => [box.x + p.x * box.w, box.y + p.y * box.h];
    const { ink, soft, glow, font } = this.look;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.font = font; ctx.textBaseline = 'middle';

    for (const hand of frame.hands) {
      const active = [];
      for (const def of this.kit.runner.defs) {
        const r = this.kit.runner.reading(def.id, hand.key);
        if (r?.on) active.push(def.name);
      }
      // bones
      ctx.strokeStyle = soft; ctx.lineWidth = v.line;
      ctx.beginPath();
      for (const [a, b] of BONES) { const [x1, y1] = at(hand.lm[a]); const [x2, y2] = at(hand.lm[b]); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); }
      ctx.stroke();
      // joints
      if (v.dot > 0) {
        ctx.fillStyle = ink;
        for (let i = 0; i < 21; i++) { const [x, y] = at(hand.lm[i]); ctx.beginPath(); ctx.arc(x, y, v.dot, 0, Math.PI * 2); ctx.fill(); }
      }
      // fingertips: a thin ring each, gold while a gesture holds on this hand
      ctx.strokeStyle = active.length ? glow : ink; ctx.lineWidth = Math.max(1, v.line * 0.8);
      for (const tip of Object.values(TIP)) { const [x, y] = at(hand.lm[tip]); ctx.beginPath(); ctx.arc(x, y, v.dot + 3.5, 0, Math.PI * 2); ctx.stroke(); }
      if (v.numbers) {
        ctx.fillStyle = soft; ctx.textAlign = 'left';
        for (let i = 0; i < 21; i++) { const [x, y] = at(hand.lm[i]); ctx.fillText(String(i), x + 6, y - 6); }
      }
      if (v.labels) {
        const [x, y] = at(hand.lm[0]);
        ctx.textAlign = 'center';
        ctx.fillStyle = soft; ctx.fillText(hand.side.toLowerCase(), x, y + 18);
        ctx.fillStyle = glow;
        active.forEach((name, i) => ctx.fillText(name, x, y + 34 + i * 15));
      }
    }

    // flashes: a thin ring that opens and fades where a gesture fired
    const now = performance.now();
    this.flashes = this.flashes.filter((f) => now - f.born < 700);
    for (const f of this.flashes) {
      const k = (now - f.born) / 700;
      const d = f.e.data || {};
      const hand = frame.hands.find((h) => h.key === f.e.key);
      const place = d.x != null ? { x: d.x, y: d.y } : hand ? hand.palm : null;
      if (!place) continue;
      const [x, y] = at(place);
      ctx.globalAlpha = 1 - k;
      ctx.strokeStyle = glow; ctx.lineWidth = 1.25;
      ctx.beginPath(); ctx.arc(x, y, 10 + k * 34, 0, Math.PI * 2); ctx.stroke();
      if (f.e.phase === 'fire' && v.labels) {
        ctx.fillStyle = glow; ctx.textAlign = 'center';
        const count = d.count > 1 ? ' ×' + d.count : d.steps > 1 ? ' ×' + d.steps : '';
        ctx.fillText(f.e.what + (d.direction ? ' ' + d.direction : '') + count, x, y - 22 - k * 16);
      }
      ctx.globalAlpha = 1;
    }
  }
}
