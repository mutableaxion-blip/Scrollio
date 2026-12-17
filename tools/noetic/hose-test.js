// Readfeed 249: a standalone hose (or ring) is flicked off the field as a body is (Jordan, 2026-12-17: "enable to flick off the hose in bodies like the noetic bodies").
// The module page is taken out of index.html's holder and run by itself, in the free field and in Fill:
//   H1 a hose is summoned            H2 a short stroke keeps it          H3 the release edge arms under the finger
//   H4 flicked to the edge, it goes  H5 the field says "Hose released"   H6 Undo brings it back, still a hose
//   H7 a trace along the tube spins it and keeps it                      H8 a body still leaves by the same flick
//   H9 the door (livingWaters.releaseFree) lets it go too                and no errors
//   NODE_PATH=/opt/node22/lib/node_modules node tools/noetic/hose-test.js [index.html]      env W, H: the screen; SHOT: a path for pictures
const { chromium } = require('playwright'); const fs = require('fs'), os = require('os'), path = require('path');
const INDEX = path.resolve(process.argv[2] || path.join(__dirname, '..', '..', 'index.html'));
function pageFile() { const f = fs.readFileSync(INDEX, 'utf8'), O = '<script type="text/plain" id="noetic-src">', h = f.indexOf(O); if (h < 0) return INDEX;   // not the app: the module page itself
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'noetic-')), 'page.html'); fs.writeFileSync(out, f.slice(h + O.length, f.indexOf('</script>', h + O.length)).replace(/^\n/, '').replace(/<\\/g, '<')); return out; }
const VW = +(process.env.W || 412), VH = +(process.env.H || 900);
let fails = 0; const ok = (n, c, m) => { if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + n + (m !== undefined ? '  ' + JSON.stringify(m).slice(0, 500) : '')); };
const sleep = ms => new Promise(z => setTimeout(z, ms));
(async () => { const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: VW, height: VH } }), pg = await ctx.newPage(), errs = [];
  pg.on('pageerror', e => errs.push(String(e.message).slice(0, 300)));
  await pg.goto('file://' + pageFile(), { waitUntil: 'load', timeout: 120000 });
  await pg.waitForFunction(() => window.livingWaters && window.livingWaters.state && window.livingWaters.state.blobs.length > 0, null, { timeout: 60000 }); await sleep(1500);
  const S = () => pg.evaluate(() => { const s = window.livingWaters.state; return { fill: s.fillMode, free: s.freeRings.map(f => ({ id: f.id, x: f.x, y: f.y, r: f.r, tile: f.tile, skin: f.material && f.material.skin })), bodies: s.blobs.length, undo: s.undoCount, zone: window.livingWaters.deleteZone(), scroll: s.scroll, releasing: s.releasing }; });
  const at = (f, st) => { const M = Math.min(VW, VH); return st.fill && f.tile ? { x: f.tile.x + f.tile.w / 2, y: f.tile.y - st.scroll + f.tile.h / 2, r: Math.min(f.tile.w, f.tile.h) / 2, w: f.tile.w, h: f.tile.h } : { x: VW / 2 + f.x * M, y: VH / 2 - f.y * M, r: f.r * M, w: f.r * M * 2, h: f.r * M * 2 }; };
  const edge = (zone, p) => { const side = /left$/.test(zone) ? 'left' : /right$/.test(zone) ? 'right' : zone; return side === 'left' ? { x: 6, y: p.y } : side === 'right' ? { x: VW - 6, y: p.y } : side === 'top' ? { x: p.x, y: 80 } : { x: p.x, y: VH - 30 }; };
  const drag = async (from, to, steps, hold) => { await pg.mouse.move(from.x, from.y); await pg.mouse.down(); await sleep(60); for (let i = 1; i <= steps; i++) { await pg.mouse.move(from.x + (to.x - from.x) * i / steps, from.y + (to.y - from.y) * i / steps); await sleep(12); } if (hold) await hold(); await pg.mouse.up(); await sleep(250); };
  for (const fill of [false, true]) { const tag = fill ? 'fill' : 'free field';
    await pg.evaluate(v => window.livingWaters.setFill(v), fill); await sleep(900);
    const id = await pg.evaluate(() => window.livingWaters.addHose()); await sleep(1200); let st = await S(); const h = st.free.find(f => f.id === id);
    ok(tag + ': a hose is summoned', !!h && h.skin === 'hose', { id, zone: st.zone, n: st.free.length }); if (!h) continue;
    const c = at(h, st), side = /left$/.test(st.zone) ? 'left' : /right$/.test(st.zone) ? 'right' : st.zone;
    // on the tube, at the point of the ring away from the release edge, so the stroke crosses the hose (a trace would spin it)
    const grab = fill ? { x: c.x + (side === 'left' ? 1 : -1) * (c.w / 2 - 6), y: c.y } : { x: c.x + (side === 'left' ? 1 : side === 'right' ? -1 : 0) * (c.r - 4), y: c.y + (side === 'top' ? 1 : side === 'bottom' ? -1 : 0) * (c.r - 4) };
    // a: a short stroke that stays in the field keeps the hose
    await drag(grab, { x: grab.x + (side === 'left' ? -18 : 18), y: grab.y + 4 }, 4); st = await S();
    ok(tag + ': a short stroke keeps the hose', st.free.some(f => f.id === id), { n: st.free.length });
    // b: the flick to the release edge lets it go, and the edge says RELEASE while armed
    const h2 = st.free.find(f => f.id === id), c2 = at(h2, st); const g2 = fill ? { x: c2.x + (side === 'left' ? 1 : -1) * (c2.w / 2 - 6), y: c2.y } : { x: c2.x + (side === 'left' ? 1 : side === 'right' ? -1 : 0) * (c2.r - 4), y: c2.y + (side === 'top' ? 1 : side === 'bottom' ? -1 : 0) * (c2.r - 4) };
    let armed = null; await drag(g2, edge(st.zone, g2), 10, async () => { armed = await pg.evaluate(() => { const z = document.getElementById('releaseZone'); return { armed: z.classList.contains('armed'), text: z.textContent.trim() }; }); });
    if (process.env.SHOT) await pg.screenshot({ path: process.env.SHOT + '-' + (fill ? 'fill' : 'free') + '.png' });
    st = await S(); ok(tag + ': the edge arms under the finger', armed && armed.armed && /RELEASE/.test(armed.text), armed);
    ok(tag + ': flicked to the release edge, the hose is gone', !st.free.some(f => f.id === id) && st.undo > 0, { n: st.free.length, undo: st.undo, releasing: st.releasing });
    const note = await pg.evaluate(() => (document.getElementById('railToast') || {}).textContent || ''); ok(tag + ': it says so', /Hose released/.test(note), note);
    // c: Undo brings it back as a hose
    await sleep(600); await pg.evaluate(() => window.livingWaters.undo()); await sleep(900); st = await S(); const back = st.free.find(f => f.id === id);
    ok(tag + ': Undo brings the hose back', !!back && back.skin === 'hose', { n: st.free.length, undo: st.undo });
    // c2: a trace along the tube toward the release edge spins it, and keeps it (from the top of the ring, a short stroke along it)
    { const k = at(back, st), top = st.fill ? { x: k.x - 30, y: k.y - k.h / 2 + 6 } : { x: k.x - 6, y: k.y - k.r + 4 }, dir = side === 'left' ? -1 : 1;
      await drag(top, { x: top.x + dir * (st.fill ? 60 : 26), y: top.y + (st.fill ? 0 : 5) }, 5); const s3 = await S(); ok(tag + ': a trace along the tube keeps it', s3.free.some(f => f.id === id), { n: s3.free.length }); st = s3; }
    // c3: a body in this field still leaves by the same flick
    { const bodies = await pg.evaluate(() => window.livingWaters.state.blobs.map(b => ({ id: b.id, x: b.x, y: b.y, r: b.r, tile: b.tile, hose: b.hoseForm }))); const bd = bodies[0]; if (bd) { const k = at(bd, st);
      await drag({ x: k.x, y: k.y }, edge(st.zone, { x: k.x, y: k.y }), 10); const s4 = await S(); ok(tag + ': a body still leaves by the same flick', s4.bodies === st.bodies - 1, { before: st.bodies, after: s4.bodies }); await pg.evaluate(() => window.livingWaters.undo()); await sleep(700); st = await S(); } }
    // d: the door
    await pg.evaluate(id => window.livingWaters.releaseFree(id), id); await sleep(700); st = await S(); ok(tag + ': and it leaves again by the door', !st.free.some(f => f.id === id), { n: st.free.length });
  }
  ok('no errors', !errs.length, errs); await b.close(); console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
})();
