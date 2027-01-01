// The tracker: Google's MediaPipe Hand Landmarker, loaded from this project's own vendor folder
// (no network needed once the project is on the device).

import { FilesetResolver, HandLandmarker } from '../vendor/mediapipe/vision_bundle.mjs';

const ENGINE_FOLDER = new URL('../vendor/mediapipe/wasm', import.meta.url).href;
const MODEL_FILE = new URL('../vendor/mediapipe/hand_landmarker.task', import.meta.url).href;

export class Tracker {
  constructor(settings) { this.settings = settings; this.landmarker = null; this.engine = null; this.mode = null; }

  options(engine, mode) {
    const s = this.settings.of('tracker');
    return {
      baseOptions: { modelAssetPath: MODEL_FILE, delegate: engine },
      runningMode: mode,
      numHands: s.hands,
      minHandDetectionConfidence: s.detect,
      minHandPresenceConfidence: s.presence,
      minTrackingConfidence: s.tracking,
    };
  }

  async open(mode = 'VIDEO') {
    this.close();
    const files = await FilesetResolver.forVisionTasks(ENGINE_FOLDER);
    const wish = this.settings.get('tracker', 'engine');
    const order = wish === 'auto' ? ['GPU', 'CPU'] : [wish];
    let lastError = null;
    for (const engine of order) {
      try {
        this.landmarker = await HandLandmarker.createFromOptions(files, this.options(engine, mode));
        this.engine = engine; this.mode = mode;
        return engine;
      } catch (error) { lastError = error; }
    }
    throw lastError || new Error('The hand tracker did not start');
  }

  async setMode(mode) {
    if (!this.landmarker || this.mode === mode) return;
    await this.landmarker.setOptions({ runningMode: mode });
    this.mode = mode;
  }

  // Tracker settings changed: confidence numbers and hand count apply in place; a new engine needs a fresh start.
  async refresh() {
    if (!this.landmarker) return;
    const wish = this.settings.get('tracker', 'engine');
    if (wish !== 'auto' && wish !== this.engine) { await this.open(this.mode); return; }
    const { baseOptions, ...rest } = this.options(this.engine, this.mode);
    await this.landmarker.setOptions(rest);
  }

  video(element, t) { return this.landmarker.detectForVideo(element, t); }
  picture(element) { return this.landmarker.detect(element); }
  close() { try { this.landmarker?.close(); } catch { /* already closed */ } this.landmarker = null; }
}

// Turns the tracker's answer into the kit's raw hands, in view space (what the person sees).
// mirrored: the picture is shown flipped left to right, so the points are flipped the same way.
// Google's model names a hand as if the picture were a selfie already flipped; the kit hands the model
// the unflipped camera picture, so the kit turns the name round. "Swap left and right" turns the name round once more.
export function toRawHands(result, { mirrored = false, swapSides = false } = {}) {
  const hands = [];
  const sides = result.handedness || result.handednesses || [];
  for (let i = 0; i < (result.landmarks?.length || 0); i++) {
    const category = sides[i]?.[0];
    let side = category?.categoryName === 'Left' ? 'Left' : 'Right';
    if (NAMES_ARE_FLIPPED) side = side === 'Left' ? 'Right' : 'Left';
    if (swapSides) side = side === 'Left' ? 'Right' : 'Left';
    const lm = result.landmarks[i].map((p) => ({ x: mirrored ? 1 - p.x : p.x, y: p.y, z: p.z }));
    const world = (result.worldLandmarks?.[i] || result.landmarks[i]).map((p) => ({ x: mirrored ? -p.x : p.x, y: p.y, z: p.z }));
    hands.push({ side, score: category?.score ?? 1, mirrored, lm, world });
  }
  return hands;
}
// Set from a check against Google's own sample pictures (see tests/browser_check.mjs).
export const NAMES_ARE_FLIPPED = false;
