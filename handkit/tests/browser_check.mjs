// Checks the whole kit in a real (headless) Chromium: Google's tracker on Google's own sample pictures,
// the bench's panels, a clip replayed in the page, and the camera path with a stand-in camera.
//
//   npm install --no-save playwright-core @sparticuz/chromium     (once, in this folder or in the folder named by TOOLS)
//   node tests/browser_check.mjs
//
// The sample pictures are fetched from Google's MediaPipe storage into tests/media/ on first run.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const require = createRequire(join(process.env.TOOLS || join(here, '..'), 'package.json'));
const chromiumModule = await import(pathToFileURL(require.resolve('@sparticuz/chromium')).href);
const chromium = chromiumModule.default?.executablePath ? chromiumModule.default : chromiumModule;
const pw = require('playwright-core').chromium;

const PORT = 8391, base = `http://localhost:${PORT}/`;
const PICTURES = { woman_hands: 'hand_landmarker', thumbs_up: 'gesture_recognizer', victory: 'gesture_recognizer', pointing_up: 'gesture_recognizer', thumbs_down: 'gesture_recognizer' };
mkdirSync(join(here, 'media'), { recursive: true });
for (const [name, folder] of Object.entries(PICTURES)) {
  const file = join(here, 'media', name + '.jpg');
  if (!existsSync(file)) writeFileSync(file, Buffer.from(await (await fetch(`https://storage.googleapis.com/mediapipe-tasks/${folder}/${name}.jpg`)).arrayBuffer()));
}

const server = spawn(process.execPath, [join(here, '..', 'tools', 'serve.mjs'), String(PORT)], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 700));
let held = 0, missed = 0;
const check = (name, ok, detail = '') => { if (ok) held++; else { missed++; console.log('  MISSED: ' + name + (detail ? '  (' + detail + ')' : '')); } };

const browser = await pw.launch({ executablePath: await chromium.executablePath(), headless: true,
  args: [...chromium.args, '--enable-unsafe-swiftshader', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
const errors = [];
async function open(query, size = { width: 900, height: 700 }) {
  const page = await browser.newPage({ viewport: size });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(base + query);
  return page;
}
const read = (page) => page.evaluate(() => window.handkit.kit.frame.hands.map((h) => ({ side: h.side, facing: h.palm.facing, curl: h.curl })));

try {
  // 1. Google's tracker on Google's sample pictures: sides, palm direction and curls match what the pictures show.
  const seen = {};
  for (const name of Object.keys(PICTURES)) {
    const page = await open('?picture=tests/media/' + name + '.jpg');
    await page.waitForFunction(() => window.handkit?.kit.frame, null, { timeout: 90000 });
    seen[name] = await read(page);
    if (name === 'woman_hands') seen.engine = await page.evaluate(() => window.handkit.live.tracker.engine);
    await page.close();
  }
  const one = (n) => seen[n][0] || { curl: {} };
  check('two hands found, one left and one right', seen.woman_hands.length === 2 && seen.woman_hands.map((h) => h.side).sort().join() === 'Left,Right');
  check('both of those palms face the camera', seen.woman_hands.every((h) => h.facing > 0.3));
  check('pointing up: a left hand, palm to the camera', one('pointing_up').side === 'Left' && one('pointing_up').facing > 0.3);
  check('pointing up: index straight, the other three curled', one('pointing_up').curl.index < 0.3 && Math.min(one('pointing_up').curl.middle, one('pointing_up').curl.ring, one('pointing_up').curl.pinky) > 0.6, JSON.stringify(one('pointing_up').curl));
  check('victory: a right hand, palm to the camera', one('victory').side === 'Right' && one('victory').facing > 0.3);
  check('victory: index and middle straight, ring and pinky curled', Math.max(one('victory').curl.index, one('victory').curl.middle) < 0.3 && Math.min(one('victory').curl.ring, one('victory').curl.pinky) > 0.4, JSON.stringify(one('victory').curl));
  check('thumbs up: a right hand seen from the back', one('thumbs_up').side === 'Right' && one('thumbs_up').facing < -0.3);
  check('thumbs up: four fingers curled, thumb straight', Math.min(one('thumbs_up').curl.index, one('thumbs_up').curl.middle, one('thumbs_up').curl.ring, one('thumbs_up').curl.pinky) > 0.5 && one('thumbs_up').curl.thumb < 0.3, JSON.stringify(one('thumbs_up').curl));
  check('thumbs down: four fingers curled, thumb straight', Math.min(one('thumbs_down').curl.index, one('thumbs_down').curl.middle, one('thumbs_down').curl.ring, one('thumbs_down').curl.pinky) > 0.6 && one('thumbs_down').curl.thumb < 0.3);

  // 2. The processor engine starts too.
  {
    const page = await open('');
    await page.evaluate(() => window.handkit.settings.set('tracker', 'engine', 'CPU'));
    await page.evaluate(() => { document.getElementById('still').src = 'tests/media/victory.jpg'; return window.handkit.live.still('tests/media/victory.jpg'); });
    check('the processor engine tracks a hand', (await read(page)).length === 1 && (await page.evaluate(() => window.handkit.live.tracker.engine)) === 'CPU');
    await page.close();
  }

  // 3. The bench: every panel opens, a setting changes through a control, a mirror flips the view.
  {
    const page = await open('?picture=tests/media/victory.jpg', { width: 820, height: 1180 });
    await page.waitForFunction(() => window.handkit?.kit.frame, null, { timeout: 90000 });
    for (const name of ['Gestures', 'Hand', 'Clips', 'Settings', 'Log']) {
      await page.getByRole('button', { name, exact: true }).click();
      check('panel opens: ' + name, await page.evaluate(() => !document.getElementById('panel').hidden && document.getElementById('panel').children.length > 0));
    }
    await page.getByRole('button', { name: 'Gestures', exact: true }).click();
    await page.getByRole('button', { name: /^Pinch ›/ }).click();
    await page.locator('.gesture.open input[type=range]').first().fill('0.4');
    check('a slider on the bench changes the setting', (await page.evaluate(() => window.handkit.settings.get('gesture.pinch', 'closeAt'))) === 0.4);
    await page.reload();
    check('the setting is still there after the page opens again', (await page.evaluate(() => window.handkit.settings.get('gesture.pinch', 'closeAt'))) === 0.4);
    await page.waitForFunction(() => window.handkit?.kit.frame, null, { timeout: 90000 });
    const x1 = await page.evaluate(() => window.handkit.kit.frame.hands[0].palm.x);
    await page.evaluate(() => window.handkit.settings.set('camera', 'mirror', 'on'));
    await page.evaluate(() => window.handkit.live.still('tests/media/victory.jpg'));
    const after = await page.evaluate(() => ({ x: window.handkit.kit.frame.hands[0].palm.x, side: window.handkit.kit.frame.hands[0].side, facing: window.handkit.kit.frame.hands[0].palm.facing }));
    check('a mirrored view flips the place, and keeps the side and the palm direction', Math.abs(x1 + after.x - 1) < 0.02 && after.side === 'Right' && after.facing > 0.3, JSON.stringify(after));
    await page.close();
  }

  // 4. A clip replayed inside the page fires the same gestures as the clip does outside the browser.
  {
    const page = await open('?clip=clips/made-up-hand.json');
    await page.evaluate(() => { window.fired = []; window.addEventListener('handkit:gesture', (e) => { if (e.detail.phase === 'fire') window.fired.push(e.detail.gesture + '/' + e.detail.what); }); });
    await page.waitForTimeout(9300);
    const fired = await page.evaluate(() => window.fired);
    const count = (k) => fired.filter((f) => f === k).length;
    check('clip in the page: two taps, pulls and three curls leave as page events', count('tap/tap') === 2 && count('pinch-pull/pull') >= 2 && count('come-here/curl') === 3, fired.join(' '));
    await page.close();
  }

  // 5. The camera path: a stand-in camera opens, frames flow through the tracker, a clip records.
  {
    const context = await browser.newContext({ viewport: { width: 900, height: 700 }, permissions: ['camera'] });
    const page = await context.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(base);
    await page.getByText('Start the camera').click();
    await page.waitForFunction(() => window.handkit.live.kind === 'camera' && window.handkit.kit.frame, null, { timeout: 90000 });
    await page.evaluate(() => window.handkit.recorder.start());
    await page.waitForTimeout(2500);
    const clip = await page.evaluate(() => window.handkit.recorder.stop('check'));
    check('camera frames flow through the tracker', clip.frames.length >= 2, String(clip.frames.length));
    check('the front camera is shown mirrored', await page.evaluate(() => window.handkit.live.mirrored && document.getElementById('video').classList.contains('mirrored')));
    await context.close();
  }
  check('no errors on the page', errors.length === 0, errors.slice(0, 3).join(' | '));
  console.log(`engine in this browser: ${seen.engine === 'GPU' ? 'graphics chip (software here)' : 'processor'}`);
} finally {
  await browser.close();
  server.kill();
}
console.log(`${held} checks held, ${missed} missed`);
process.exit(missed ? 1 : 0);
