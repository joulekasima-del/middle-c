import { pianoNote } from "./synth.js";

/** Plays the piano. Works with no network: every sound is computed on the phone. */
export class Piano {
  constructor() { this.ctx = null; this.samples = new Map(); this.voices = new Map(); this.volume = 0.8; }

  /** Phones only allow sound after a touch, so this runs on every tap until sound is on. */
  unlock() {
    if (!this.ctx) this.open();
    if (this.ctx.state !== "running") this.ctx.resume().catch(() => {});
  }
  open() {
    // Lets the piano sound on an iPhone even with the silent switch on.
    this.session("playback");
    const C = window.AudioContext ?? window.webkitAudioContext, c = this.ctx = new C({ latencyHint: "interactive" });
    this.out = c.createGain(); this.out.gain.value = this.volume;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.2;
    const room = c.createConvolver(), wet = c.createGain(), n = Math.floor(c.sampleRate * 0.9), ir = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (n * 0.16)); }
    room.buffer = ir; wet.gain.value = 0.16;
    this.bus = c.createGain();
    this.bus.connect(comp); this.bus.connect(room); room.connect(wet); wet.connect(comp);
    comp.connect(this.out); this.out.connect(c.destination);
    // Middle of the piano first, a little at a time so the screen stays smooth.
    const order = [];
    for (let d = 0; d <= 24; d += 3) { order.push(60 + d); if (d) order.push(60 - d); }
    const step = () => { const m = order.shift(); if (m === undefined) return; this.sample(m); setTimeout(step, 30); };
    setTimeout(step, 60);
  }
  session(type) { try { if (navigator.audioSession) navigator.audioSession.type = type; } catch {} }
  setVolume(v) { this.volume = v; if (this.ctx) this.out.gain.setTargetAtTime(v, this.ctx.currentTime, 0.02); }
  get lag() { return this.ctx ? Math.min(0.12, (this.ctx.outputLatency || this.ctx.baseLatency || 0) / 2) : 0; }

  /** One sound for every three keys; the two neighbours are the same sound, a touch faster or slower. */
  sample(midi) {
    const root = Math.round(midi / 3) * 3;
    let b = this.samples.get(root);
    if (!b) {
      const d = pianoNote(root, this.ctx.sampleRate);
      b = this.ctx.createBuffer(1, d.length, this.ctx.sampleRate);
      b.copyToChannel(d, 0); this.samples.set(root, b);
    }
    return [b, 2 ** ((midi - root) / 12)];
  }
  on(midi, velocity = 0.75) {
    if (!this.ctx) return;
    this.off(midi, 0.03);
    const c = this.ctx, [buffer, rate] = this.sample(midi), src = c.createBufferSource(), g = c.createGain(), tone = c.createBiquadFilter();
    src.buffer = buffer; src.playbackRate.value = rate;
    tone.type = "lowpass"; tone.frequency.value = 1200 + 11000 * velocity ** 1.5;
    g.gain.value = 0.55 * velocity ** 1.4;
    src.connect(tone); tone.connect(g); g.connect(this.bus); src.start();
    this.voices.set(midi, { src, g });
    src.onended = () => { g.disconnect(); if (this.voices.get(midi)?.src === src) this.voices.delete(midi); };
  }
  off(midi, tail = 0.09) {
    const v = this.voices.get(midi);
    if (!v) return;
    this.voices.delete(midi);
    const t = this.ctx.currentTime;
    v.g.gain.setTargetAtTime(0, t, tail); v.src.stop(t + tail * 8);
  }
  click(accent) {
    if (!this.ctx) return;
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(), t = c.currentTime;
    o.type = "triangle"; o.frequency.value = accent ? 1900 : 1300;
    g.gain.setValueAtTime(accent ? 0.35 : 0.22, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    o.connect(g); g.connect(this.out); o.start(t); o.stop(t + 0.06);
  }
}
