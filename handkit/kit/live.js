// Live sources: the camera, a video file, or a single picture, each run through the tracker into the kit.

import { Tracker, toRawHands } from './tracker.js';

export class Live {
  constructor(kit, video) {
    this.kit = kit;
    this.settings = kit.settings;
    this.video = video;
    this.tracker = new Tracker(this.settings);
    this.listeners = new Set();
    this.kind = null;          // 'camera' | 'video' | 'picture' | null
    this.mirrored = false;
    this.running = false;
    this.stream = null;
    this.picture = null;
    this.lastT = 0; this.lastRun = 0; this.spent = 0; this.fps = 0; this.lastFrameAt = 0;
    this.settings.onChange((group) => {
      if (group === 'tracker' || group == null) this.retune();
      if ((group === 'camera' || group == null) && this.kind === 'camera') this.camera().catch(() => {});
      if ((group === 'measure' || group == null) && this.kind === 'picture') this.again();
    });
  }

  onStatus(fn) { this.listeners.add(fn); }
  say(state, message = '') { this.state = state; for (const fn of this.listeners) fn(state, message); }

  async ready(mode) {
    try {
      if (!this.tracker.landmarker) {
        this.say('loading', 'Starting the hand tracker');
        await this.tracker.open(mode);
      } else await this.tracker.setMode(mode);
    } catch (error) {
      const plain = new Error('The hand tracker could not start here (' + (error?.message || error) + '). The sample clips still play.');
      plain.plain = true;
      throw plain;
    }
  }

  async retune() {
    try { await this.tracker.refresh(); if (this.kind === 'picture') this.again(); }
    catch (error) { this.say('error', 'The tracker refused the new settings: ' + error.message); }
  }

  wantsMirror(facing) {
    const m = this.settings.get('camera', 'mirror');
    return m === 'on' || (m === 'auto' && facing !== 'environment');
  }

  async camera() {
    this.halt();
    if (!navigator.mediaDevices?.getUserMedia) {
      this.say('error', 'This page cannot reach a camera here. A browser opens the camera only for an address that starts with https or localhost. A video or a picture of a hand still works.');
      return false;
    }
    const c = this.settings.of('camera');
    try {
      await this.ready('VIDEO');
      this.say('loading', 'Opening the camera');
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: c.facing, width: { ideal: c.width }, height: { ideal: c.height } } });
    } catch (error) {
      if (error?.plain) { this.say('error', error.message); return false; }
      const closed = error?.name === 'NotAllowedError' || error?.name === 'SecurityError';
      const none = error?.name === 'NotFoundError' || error?.name === 'OverconstrainedError';
      this.say('error', closed ? 'The camera is closed to this page. Allow the camera for this page in the browser, or use a video or a picture of a hand.'
        : none ? 'No camera was found on this device. A video or a picture of a hand still works.'
        : 'The camera did not open: ' + (error?.message || error));
      return false;
    }
    const facing = this.stream.getVideoTracks()[0]?.getSettings?.().facingMode || c.facing;
    this.mirrored = this.wantsMirror(facing);
    this.video.srcObject = this.stream;
    this.video.muted = true; this.video.playsInline = true;
    await this.video.play();
    this.kind = 'camera';
    this.loop();
    this.say('camera');
    return true;
  }

  async file(file) {
    if (file.type.startsWith('image/')) return this.still(URL.createObjectURL(file));
    return this.clipFile(URL.createObjectURL(file));
  }

  async clipFile(url) {
    this.halt();
    try {
      await this.ready('VIDEO');
      this.mirrored = this.settings.get('camera', 'mirror') === 'on';
      this.video.srcObject = null; this.video.src = url; this.video.loop = true; this.video.muted = true; this.video.playsInline = true;
      await this.video.play();
    } catch (error) { this.say('error', error?.plain ? error.message : 'The video did not open: ' + (error?.message || error)); return false; }
    this.kind = 'video';
    this.loop();
    this.say('video');
    return true;
  }

  async still(url) {
    this.halt();
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      await this.ready('IMAGE');
      this.picture = img;
      this.mirrored = this.settings.get('camera', 'mirror') === 'on';
      this.kind = 'picture';
      this.again();
      this.say('picture');
      return true;
    } catch (error) { this.say('error', error?.plain ? error.message : 'The picture did not open: ' + (error?.message || error)); return false; }
  }

  // Look at the still picture once more (after a settings change).
  again() {
    if (this.kind !== 'picture' || !this.picture || this.tracker.mode !== 'IMAGE') return;
    const result = this.tracker.picture(this.picture);
    this.kit.reset();
    const t = Math.max(performance.now(), this.lastT + 1); this.lastT = t;
    this.kit.feed(this.hands(result), { aspect: this.picture.naturalWidth / this.picture.naturalHeight, t });
  }

  hands(result) { return toRawHands(result, { mirrored: this.mirrored, swapSides: this.settings.get('measure', 'swapSides') }); }

  loop() {
    this.running = true;
    const video = this.video;
    const step = () => {
      if (!this.running) return;
      const now = performance.now();
      const pace = this.settings.get('tracker', 'pace');
      const due = !pace || now - this.lastRun >= 1000 / pace - 2;
      if (due && video.readyState >= 2 && video.videoWidth && this.tracker.mode === 'VIDEO' && !video.paused) {
        const t = Math.max(now, this.lastT + 1); this.lastT = t; this.lastRun = now;
        let result = null;
        try { result = this.tracker.video(video, t); }
        catch (error) { this.running = false; this.say('error', 'The tracker stopped: ' + (error?.message || error)); return; }
        this.spent += (performance.now() - now - this.spent) * 0.1;
        if (this.lastFrameAt) this.fps += (1000 / Math.max(1, now - this.lastFrameAt) - this.fps) * 0.1;
        this.lastFrameAt = now;
        this.kit.feed(this.hands(result), { aspect: video.videoWidth / video.videoHeight, t });
      }
      this.next(step);
    };
    this.next(step);
  }
  next(step) {
    if (this.video.requestVideoFrameCallback && this.kind !== null) this.video.requestVideoFrameCallback(step);
    else requestAnimationFrame(step);
  }

  halt() {
    this.running = false;
    if (this.stream) { for (const track of this.stream.getTracks()) track.stop(); this.stream = null; }
    this.video.pause?.();
    if (this.video.srcObject) this.video.srcObject = null;
    if (this.video.src) { this.video.removeAttribute('src'); this.video.load?.(); }
    this.picture = null; this.kind = null; this.fps = 0; this.lastFrameAt = 0;
    this.kit.reset();
  }
  stop() { this.halt(); this.say('idle'); }
}
