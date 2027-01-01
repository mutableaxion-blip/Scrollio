// The bench: the page around the kit. Shows the hands, the gestures with live meters, every setting, clips and a log.
// The bench holds no gesture logic of its own; everything the bench shows comes from the kit.

import { HandKit, VERSION } from '../kit/handkit.js';
import { Live } from '../kit/live.js';
import { Recorder, readClip, playClip } from '../kit/recorder.js';
import { HandPainter } from '../kit/draw.js';
import { openDoors } from '../kit/outputs.js';
import { FINGERS } from '../kit/features.js';

const $ = (id) => document.getElementById(id);
function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  return el;
}

let storage = null;
try { storage = window.localStorage; storage.getItem('x'); } catch { storage = null; }

const kit = new HandKit({ storage });
const settings = kit.settings;
const video = $('video'), still = $('still'), canvas = $('overlay'), veil = $('veil');
const live = new Live(kit, video);
const recorder = new Recorder(kit);
const painter = new HandPainter(kit);
openDoors(kit, window);
window.handkit = { kit, live, recorder, settings, version: VERSION };

const state = { panel: null, source: null, clips: [], playing: null, stopClip: null, log: [], counts: {}, showMoves: false, trouble: '' };

// ---------- sources ----------
const SOURCES = [['camera', 'Camera'], ['video', 'Video'], ['picture', 'Picture']];
function drawSources() {
  const buttons = SOURCES.map(([id, name]) => h('button', { 'aria-pressed': String(state.source === id), onclick: () => choose(id) }, name));
  if (state.source === 'clip') buttons.push(h('button', { 'aria-pressed': 'true', onclick: () => stopAll() }, 'Clip'));
  $('sources').replaceChildren(...buttons);
}
function choose(id) {
  if (state.source === id && id === 'camera') return stopAll();
  if (id === 'camera') return startCamera();
  if (id === 'video') return $('pick-video').click();
  if (id === 'picture') return $('pick-picture').click();
}
function stopClipPlay() { state.stopClip?.(); state.stopClip = null; state.playing = null; }
function stopAll() { stopClipPlay(); live.stop(); setSource(null); }
function setSource(id) {
  state.source = id;
  video.classList.toggle('shown', id === 'camera' || id === 'video');
  still.classList.toggle('shown', id === 'picture');
  video.classList.toggle('mirrored', live.mirrored); still.classList.toggle('mirrored', live.mirrored);
  drawSources(); drawHello(); applyLook();
  if (state.panel === 'clips') openPanel('clips', true);
}
async function startCamera() {
  stopClipPlay(); state.trouble = '';
  if (await live.camera()) setSource('camera'); else setSource(null);
}
async function openFile(file) {
  if (!file) return;
  stopClipPlay(); state.trouble = '';
  const picture = file.type.startsWith('image/');
  if (picture) { still.src = URL.createObjectURL(file); }
  const ok = await live.file(file);
  setSource(ok ? (picture ? 'picture' : 'video') : null);
}
async function openAddress(kind, url) {
  stopClipPlay(); state.trouble = '';
  if (kind === 'picture') { still.src = url; setSource((await live.still(url)) ? 'picture' : null); }
  else setSource((await live.clipFile(url)) ? 'video' : null);
}
$('pick-video').addEventListener('change', (e) => { openFile(e.target.files[0]); e.target.value = ''; });
$('pick-picture').addEventListener('change', (e) => { openFile(e.target.files[0]); e.target.value = ''; });

live.onStatus((status, message) => {
  if (status === 'error') { state.trouble = message; state.busy = ''; }
  else if (status === 'loading') state.busy = message;
  else state.busy = '';
  drawHello();
});

// Some places keep the camera closed to a page (a page inside a frame, or an address without https or localhost).
function cameraCanOpen() {
  if (!navigator.mediaDevices?.getUserMedia) return false;
  try { const policy = document.permissionsPolicy || document.featurePolicy; if (policy?.allowsFeature && !policy.allowsFeature('camera')) return false; } catch { /* no way to ask; let the camera button try */ }
  return true;
}
function drawHello() {
  const box = $('hello');
  if (state.source) { box.replaceChildren(); return; }
  const camera = cameraCanOpen();
  box.replaceChildren(
    h('h1', {}, 'Show a hand'),
    state.busy ? h('p', {}, state.busy + ' …')
      : state.trouble ? h('p', { class: 'trouble' }, state.trouble)
      : camera ? h('p', {}, 'The tracker marks 21 points on each hand. The picture stays on this device.')
      : h('p', {}, 'The live camera is closed to this page here. A video or a picture of a hand still works, and the picture stays on this device.'),
    h('div', { class: 'ways' },
      camera ? h('button', { class: 'pill lead', onclick: startCamera }, 'Start the camera') : null,
      h('button', { class: 'pill' + (camera ? '' : ' lead'), onclick: () => $('pick-video').click() }, camera ? 'A video of a hand' : 'Record or pick a video of a hand'),
      h('button', { class: 'pill', onclick: () => $('pick-picture').click() }, 'A picture of a hand'),
      h('button', { class: 'pill', onclick: () => openPanel('clips', true) }, 'A sample clip')),
  );
}

// ---------- look ----------
function applyLook() {
  const v = settings.of('view');
  const hasPicture = state.source === 'camera' || state.source === 'video' || state.source === 'picture';
  veil.style.opacity = !hasPicture ? 0 : v.picture ? v.dim : 1;
}

// ---------- controls drawn from setting records ----------
function showValue(record, value) {
  if (record.type !== 'number') return '';
  const places = record.step >= 1 ? 0 : record.step >= 0.1 ? 1 : 2;
  return Number(value).toFixed(places) + (record.unit ? (record.unit === '°' ? '°' : ' ' + record.unit) : '');
}
function control(group, key, record) {
  const value = settings.get(group, key);
  if (record.type === 'toggle') {
    const sw = h('button', { class: 'switch', role: 'switch', 'aria-checked': String(!!value), 'aria-label': record.name,
      onclick: () => { const next = sw.getAttribute('aria-checked') !== 'true'; sw.setAttribute('aria-checked', String(next)); settings.set(group, key, next); } });
    return h('div', { class: 'control' }, h('div', { class: 'line' }, h('span', { class: 'name' }, record.name), sw), record.about ? h('div', { class: 'hint' }, record.about) : null);
  }
  if (record.type === 'select') {
    const pills = record.options.map(([id, name]) => h('button', { class: 'pill small', 'aria-pressed': String(id === value),
      onclick: () => { for (const p of pills) p.setAttribute('aria-pressed', 'false'); pills[record.options.findIndex((o) => o[0] === id)].setAttribute('aria-pressed', 'true'); settings.set(group, key, id); } }, name));
    return h('div', { class: 'control' }, h('div', { class: 'line' }, h('span', { class: 'name' }, record.name)), record.about ? h('div', { class: 'hint' }, record.about) : null, h('div', { class: 'choices' }, pills));
  }
  const out = h('span', { class: 'value' }, showValue(record, value));
  const range = h('input', { type: 'range', min: record.min, max: record.max, step: record.step, value, 'aria-label': record.name,
    oninput: () => { settings.set(group, key, range.value); out.textContent = showValue(record, settings.get(group, key)); } });
  return h('div', { class: 'control' }, h('div', { class: 'line' }, h('span', { class: 'name' }, record.name), out), range, record.about ? h('div', { class: 'hint' }, record.about) : null);
}
function controls(group, skip = []) {
  const items = settings.groups.get(group).items;
  return Object.entries(items).filter(([key]) => !skip.includes(key)).map(([key, record]) => control(group, key, record));
}

// ---------- panels ----------
const PANELS = [['gestures', 'Gestures'], ['hand', 'Hand'], ['clips', 'Clips'], ['settings', 'Settings'], ['log', 'Log']];
const refs = { gestures: {}, hand: null };
const openGestures = new Set();

function drawRail() {
  $('rail').replaceChildren(...PANELS.map(([id, name]) => h('button', { 'aria-pressed': String(state.panel === id), onclick: () => openPanel(id) }, name)));
}
function openPanel(id, keep = false) {
  const panel = $('panel');
  if (state.panel === id && !keep) { state.panel = null; panel.hidden = true; drawRail(); makeRoom(); return; }
  state.panel = id; panel.hidden = false;
  const top = keep ? panel.scrollTop : 0;
  panel.replaceChildren(...({ gestures: gesturesPanel, hand: handPanel, clips: clipsPanel, settings: settingsPanel, log: logPanel }[id])().filter(Boolean));
  panel.scrollTop = top;
  drawRail(); makeRoom();
}
// The picture steps aside for an open panel, so the panel never covers the hand.
function makeRoom() {
  const panel = $('panel'), stage = $('stage');
  let lift = 0, side = 0;
  if (!panel.hidden) {
    const box = panel.getBoundingClientRect();
    if (box.width > window.innerWidth * 0.8) lift = Math.max(0, window.innerHeight - box.top); else side = Math.max(0, window.innerWidth - box.left + 12);
  }
  stage.style.setProperty('--lift', lift + 'px'); stage.style.setProperty('--side', side + 'px');
}
window.addEventListener('resize', makeRoom);

function gesturesPanel() {
  refs.gestures = {};
  const list = kit.runner.defs.map((def) => {
    const group = 'gesture.' + def.id;
    const bar = h('i'); const meter = h('div', { class: 'meter' }, bar);
    const last = h('span', { class: 'last' });
    const sw = h('button', { class: 'switch', role: 'switch', 'aria-checked': String(!!settings.get(group, 'on')), 'aria-label': def.name + ' on',
      onclick: () => { const next = sw.getAttribute('aria-checked') !== 'true'; sw.setAttribute('aria-checked', String(next)); settings.set(group, 'on', next); } });
    const root = h('div', { class: 'gesture' + (openGestures.has(def.id) ? ' open' : '') },
      h('div', { class: 'head' },
        h('button', { class: 'title', 'aria-expanded': String(openGestures.has(def.id)), onclick: () => { const open = root.classList.toggle('open'); open ? openGestures.add(def.id) : openGestures.delete(def.id); } }, def.name, h('span', { class: 'chev' }, '›')),
        last, sw),
      meter,
      h('div', { class: 'body' },
        def.about ? h('div', { class: 'about' }, def.about) : null,
        controls(group, ['on']),
        h('div', { class: 'acts' }, h('button', { class: 'pill small', onclick: () => { settings.reset(group); } }, 'Back to the starting values'))));
    refs.gestures[def.id] = { meter, bar, last };
    return root;
  });
  return [h('h2', {}, 'Gestures'), ...list,
    h('p', { class: 'note' }, 'Each gesture is one small file in kit/gestures. A new file shows up here with meter, switch and settings.')];
}

function handPanel() {
  refs.hand = h('div', {});
  refs.handKey = '';
  return [refs.hand];
}
function bar(label) {
  const fill = h('i'); const num = h('span', { class: 'num' });
  return { el: h('div', { class: 'bar' }, h('span', {}, label), h('div', { class: 'track' }, fill), num), fill, num };
}
function updateHand(frame) {
  if (state.panel !== 'hand' || !refs.hand) return;
  const hands = frame?.hands || [];
  const key = hands.map((x) => x.key).join('|');
  if (key !== refs.handKey || !refs.handRows) {
    refs.handKey = key; refs.handRows = [];
    if (!hands.length) { refs.hand.replaceChildren(h('h2', {}, 'Hand'), h('p', { class: 'note' }, 'No hand in view. Curl, pinch gaps, palm and movement show here while a hand is tracked.')); refs.handRows = null; return; }
    refs.hand.replaceChildren(...hands.map((hand) => {
      const r = { curl: {}, pinch: {} };
      const curls = FINGERS.map((f) => (r.curl[f] = bar(f)).el);
      const gaps = FINGERS.slice(1).map((f) => (r.pinch[f] = bar(f)).el);
      r.facing = bar('palm faces'); r.speed = bar('speed'); r.size = bar('nearness'); r.spread = bar('spread');
      const title = h('h2', {});
      r.title = title;
      refs.handRows.push(r);
      return h('div', { class: 'hand' }, title,
        h('div', { class: 'cols' }, h('div', {}, h('div', { class: 'about' }, 'Curl (0 straight, 1 curled)'), curls), h('div', {}, h('div', { class: 'about' }, 'Gap to the thumb (palm widths)'), gaps)),
        h('hr', { class: 'rule' }), r.facing.el, r.speed.el, r.size.el, r.spread.el);
    }));
  }
  hands.forEach((hand, i) => {
    const r = refs.handRows[i]; if (!r) return;
    r.title.textContent = hand.side.toLowerCase() + ' hand · ' + Math.round((hand.score || 0) * 100) + '% sure';
    for (const f of FINGERS) { r.curl[f].fill.style.width = (hand.curl[f] * 100).toFixed(0) + '%'; r.curl[f].num.textContent = hand.curl[f].toFixed(2); }
    for (const f of FINGERS.slice(1)) { r.pinch[f].fill.style.width = (Math.max(0, 1 - hand.pinch[f] / 1.5) * 100).toFixed(0) + '%'; r.pinch[f].num.textContent = hand.pinch[f].toFixed(2); }
    r.facing.fill.style.width = ((hand.palm.facing + 1) * 50).toFixed(0) + '%';
    r.facing.num.textContent = hand.palm.facing > 0.3 ? 'camera' : hand.palm.facing < -0.3 ? 'away' : 'side';
    r.speed.fill.style.width = Math.min(100, hand.vel.speed * 12).toFixed(0) + '%'; r.speed.num.textContent = hand.vel.speed.toFixed(1);
    r.size.fill.style.width = Math.min(100, hand.palm.size * 220).toFixed(0) + '%'; r.size.num.textContent = hand.palm.size.toFixed(2);
    r.spread.fill.style.width = Math.min(100, hand.spread * 2.5).toFixed(0) + '%'; r.spread.num.textContent = hand.spread.toFixed(0) + '°';
  });
}

function save(name, text) {
  const a = h('a', { href: URL.createObjectURL(new Blob([text], { type: 'application/json' })), download: name });
  document.body.append(a); a.click(); a.remove();
}
async function copy(text, note) {
  try { await navigator.clipboard.writeText(text); note.textContent = 'Copied.'; note.className = 'note ok'; }
  catch { note.textContent = 'Copying is closed to this page here.'; note.className = 'note'; }
}
let pickJson = null;
$('pick-json').addEventListener('change', async (e) => { const file = e.target.files[0]; e.target.value = ''; if (file && pickJson) pickJson(await file.text(), file.name); });

function clipsPanel() {
  const note = h('p', { class: 'note' }, 'A clip records the hand points over time, never the picture. Replay a clip to tune a gesture against the very same move.');
  const flowing = !!state.source;
  const rec = h('button', { class: 'pill' + (recorder.recording ? ' live' : ''), onclick: () => {
    if (recorder.recording) {
      const clip = recorder.stop('clip ' + (state.clips.length + 1));
      if (clip.frames.length) state.clips.push(clip);
    } else recorder.start();
    openPanel('clips', true);
  } }, recorder.recording ? '■  Stop recording' : '●  Record a clip');
  if (!flowing && !recorder.recording) rec.setAttribute('disabled', '');
  const list = state.clips.map((clip, i) => {
    const seconds = clip.frames.length ? (clip.frames[clip.frames.length - 1].t / 1000).toFixed(1) : '0';
    const playing = state.playing === clip;
    return h('div', { class: 'clip' },
      h('span', { class: 'name' }, clip.name), h('span', { class: 'num note' }, seconds + ' s'),
      h('button', { class: 'pill small', 'aria-pressed': String(playing), onclick: () => (playing ? stopAll() : play(clip)) }, playing ? 'Stop' : 'Play'),
      h('button', { class: 'pill small', onclick: () => save(clip.name.replace(/[^\w-]+/g, '-') + '.json', JSON.stringify(clip)) }, 'Save'),
      h('button', { class: 'pill small', onclick: () => copy(JSON.stringify(clip), note) }, 'Copy'),
      h('button', { class: 'pill small', 'aria-label': 'Remove ' + clip.name, onclick: () => { if (playing) stopAll(); state.clips.splice(i, 1); openPanel('clips', true); } }, '×'));
  });
  const samples = (state.samples || []).filter((sample) => !state.clips.some((c) => c.sample === sample.file)).map((sample) => h('div', { class: 'clip' },
    h('span', { class: 'name' }, sample.name),
    h('button', { class: 'pill small', onclick: async () => {
      try { const clip = readClip(await (await fetch('clips/' + sample.file)).text()); clip.name = sample.name; clip.sample = sample.file; state.clips.push(clip); play(clip); }
      catch (error) { note.textContent = 'The sample did not open: ' + error.message + '.'; }
    } }, 'Play')));
  return [h('h2', {}, 'Clips'),
    h('div', { class: 'acts' }, rec,
      h('button', { class: 'pill', onclick: () => { pickJson = (text, name) => { try { const clip = readClip(text); clip.name ||= name.replace(/\.json$/, ''); state.clips.push(clip); openPanel('clips', true); } catch (error) { note.textContent = error.message + '.'; } }; $('pick-json').click(); } }, 'Open a clip file')),
    !flowing && !recorder.recording ? h('p', { class: 'note' }, 'Recording needs a camera or a video running.') : null,
    ...list,
    samples.length ? h('h2', {}, 'Samples in the project') : null, ...samples, note];
}
function play(clip) {
  stopClipPlay(); live.halt();
  state.playing = clip;
  state.stopClip = playClip(kit, clip, { loop: true });
  setSource('clip');
}

function settingsPanel() {
  const note = h('p', { class: 'note' }, 'Settings are kept on this device, in this browser.');
  const parts = [];
  for (const id of ['tracker', 'camera', 'measure', 'smooth', 'runner', 'view', 'out']) {
    const group = settings.groups.get(id);
    parts.push(h('h2', {}, group.title), group.about ? h('div', { class: 'about' }, group.about) : null, ...controls(id));
  }
  parts.push(h('hr', { class: 'rule' }), h('div', { class: 'acts' },
    h('button', { class: 'pill small', onclick: () => save('handkit-settings.json', settings.export()) }, 'Save to a file'),
    h('button', { class: 'pill small', onclick: () => copy(settings.export(), note) }, 'Copy'),
    h('button', { class: 'pill small', onclick: () => { pickJson = (text) => { try { settings.import(text); } catch (error) { note.textContent = error.message + '.'; } }; $('pick-json').click(); } }, 'Open a settings file'),
    h('button', { class: 'pill small', onclick: () => settings.reset() }, 'Everything back to the starting values')), note,
    h('p', { class: 'note' }, 'Hand Kit ' + VERSION + ' · tracking by Google MediaPipe (Apache 2.0)'));
  return parts;
}

function logLine(e) {
  const d = e.data || {};
  const bits = [];
  if (d.direction) bits.push(d.direction);
  if (d.count) bits.push('×' + d.count);
  if (d.steps) bits.push('step ' + d.steps);
  if (d.ms != null) bits.push(Math.round(d.ms) + ' ms');
  if (d.distance != null) bits.push(d.distance.toFixed(1) + ' palm widths');
  if (d.why) bits.push(d.why);
  return h('div', { class: e.phase }, h('span', {}, (e.t / 1000).toFixed(2)), h('span', {}, e.hand.toLowerCase()), h('span', {}, h('b', {}, e.name + ' · ' + (e.phase === 'fire' ? e.what : e.phase)), bits.length ? '  ' + bits.join(' · ') : ''));
}
function logPanel() {
  refs.log = h('div', { class: 'log' }, state.log.slice(-80).reverse().map(logLine));
  return [h('h2', {}, 'Log'),
    h('div', { class: 'acts' }, h('button', { class: 'pill small', onclick: () => { state.log = []; openPanel('log', true); } }, 'Clear')),
    state.log.length ? null : h('p', { class: 'note' }, 'Gesture events land here, newest first. The same events leave the page as "handkit:gesture".'),
    refs.log];
}

// ---------- the kit speaks ----------
kit.on('gesture', (e) => {
  if (e.phase === 'move') return;
  state.log.push(e); if (state.log.length > 400) state.log.splice(0, 200);
  if (state.panel === 'log' && refs.log) { refs.log.prepend(logLine(e)); while (refs.log.children.length > 80) refs.log.lastChild.remove(); }
  const r = refs.gestures[e.gesture];
  if (r && (e.phase === 'fire' || e.phase === 'start')) {
    const d = e.data || {};
    r.last.textContent = e.phase === 'fire' ? e.what + (d.direction ? ' ' + d.direction : '') + (d.count > 1 ? ' ×' + d.count : d.steps > 1 ? ' ×' + d.steps : '') : 'start';
    r.last.classList.add('fresh'); requestAnimationFrame(() => requestAnimationFrame(() => r.last.classList.remove('fresh')));
  }
});
function mirrorClass() { video.classList.toggle('mirrored', live.mirrored); still.classList.toggle('mirrored', live.mirrored); }
settings.onChange((group, key) => {
  if (group === 'view' || group == null) applyLook();
  if (group === 'camera' || group == null) setTimeout(mirrorClass, 600);
  if (key == null && state.panel) openPanel(state.panel, true);   // a reset or an opened settings file: draw the controls afresh
});

// ---------- drawing loop ----------
const ctx = canvas.getContext('2d');
function fit() {
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  const w = canvas.clientWidth, hgt = canvas.clientHeight;
  if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(hgt * ratio)) { canvas.width = Math.round(w * ratio); canvas.height = Math.round(hgt * ratio); }
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  return [w, hgt];
}
let lastSlow = 0;
function draw(now) {
  const [w, hgt] = fit();
  const frame = state.source ? kit.frame : null;
  painter.paint(ctx, w, hgt, frame);
  if (state.panel === 'gestures') for (const def of kit.runner.defs) {
    const r = refs.gestures[def.id]; if (!r) continue;
    const reading = frame ? kit.runner.reading(def.id) : null;
    r.bar.style.width = ((reading?.value || 0) * 100).toFixed(0) + '%';
    r.meter.classList.toggle('on', !!reading?.on);
  }
  if (now - lastSlow > 110) {
    lastSlow = now;
    updateHand(frame);
    const n = frame?.hands.length || 0;
    const engine = live.tracker.engine === 'GPU' ? 'graphics chip' : live.tracker.engine === 'CPU' ? 'processor' : '';
    $('reading').textContent = !state.source ? '' : state.source === 'clip' ? `clip · ${n} hand${n === 1 ? '' : 's'}`
      : state.source === 'picture' ? `${n} hand${n === 1 ? '' : 's'} · ${engine}`
      : `${Math.round(live.fps)} fps · ${n} hand${n === 1 ? '' : 's'} · ${engine}`;
  }
  requestAnimationFrame(draw);
}

drawSources(); drawRail(); drawHello(); applyLook();
requestAnimationFrame(draw);
fetch('clips/index.json').then((r) => (r.ok ? r.json() : [])).then((list) => { state.samples = list; if (state.panel === 'clips') openPanel('clips', true); }).catch(() => {});

// An address can name a source, which helps testing:  ?picture=…  ?video=…  ?clip=…  ?camera=1  &panel=gestures
const query = new URLSearchParams(location.search);
if (query.get('panel')) openPanel(query.get('panel'));
if (query.get('picture')) openAddress('picture', query.get('picture'));
else if (query.get('video')) openAddress('video', query.get('video'));
else if (query.get('clip')) fetch(query.get('clip')).then((r) => r.text()).then((text) => { const clip = readClip(text); state.clips.push(clip); play(clip); }).catch((error) => { state.trouble = 'The clip did not open: ' + error.message; drawHello(); });
else if (query.get('camera')) startCamera();
