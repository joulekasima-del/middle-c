// Hears a real piano through the microphone, one note at a time. A port of the Mac app's MicInput.swift.
export function findPitch(x, rate) {
  const half = x.length >> 1, minLag = Math.max(2, Math.floor(rate / 2200)), maxLag = Math.min(half - 1, Math.floor(rate / 50));
  const d = new Float32Array(maxLag + 1);
  for (let lag = 1; lag <= maxLag; lag++) { let s = 0; for (let i = 0; i < half; i++) { const v = x[i] - x[i + lag]; s += v * v; } d[lag] = s; }
  let sum = 0;
  for (let lag = 1; lag <= maxLag; lag++) { sum += d[lag]; d[lag] = sum > 0 ? d[lag] * lag / sum : 1; }
  let best = -1;
  for (let lag = minLag; lag < maxLag; lag++) if (d[lag] < 0.15) { while (lag + 1 < maxLag && d[lag + 1] < d[lag]) lag++; best = lag; break; }
  if (best < 0) return null;
  const a = d[best - 1], b = d[best], c = d[best + 1], den = a - 2 * b + c, shift = Math.abs(den) > 1e-9 ? 0.5 * (a - c) / den : 0;
  return Math.round(69 + 12 * Math.log2(rate / (best + shift) / 440));
}
export class Listener {
  constructor(onNote) { this.onNote = onNote; this.level = 0; this.reset(); }
  reset() { Object.assign(this, { buf: new Float32Array(0), sounding: null, candidate: null, count: 0, quiet: 0, last: 0, rise: 99, again: null }); }
  feed(samples, rate) {
    const j = new Float32Array(this.buf.length + samples.length); j.set(this.buf); j.set(samples, this.buf.length); this.buf = j;
    while (this.buf.length >= 4096) { const f = this.buf.slice(0, 4096); this.buf = this.buf.slice(1024); this.frame(f, rate); }
  }
  frame(f, rate) {
    let e = 0;
    for (let i = 3072; i < 4096; i++) e += f[i] * f[i];
    const rms = Math.sqrt(e / 1024), struck = rms > this.last * 1.7 && rms > 0.012;
    this.rise = rms > this.last * 1.25 && rms > 0.008 ? 0 : this.rise + 1;
    this.last = rms; this.level = Math.min(1, rms * 8);
    const n = rms > 0.006 ? findPitch(f, rate) : null;
    if (n === null || n < 21 || n > 108) { this.candidate = null; if (++this.quiet > 3) this.change(null); return; }
    this.quiet = 0;
    // As a string fades its overtones can read as another octave. Without a new strike it is still the same note.
    if (this.sounding !== null && n !== this.sounding && this.rise > 6 && [12, 19, 24].includes(Math.abs(n - this.sounding))) { this.candidate = null; this.count++; return; }
    if (n === this.sounding) {
      if (struck && this.count > 6) this.again = 0; else if (this.again !== null) this.again++;
      if (this.again === 3) { this.change(null); this.change(n); this.count = 0; this.again = null; }
      this.count++; this.candidate = null;
    } else if (this.candidate === n && this.rise >= 2) { // by now the window holds the new note, not the last one's tail
      this.change(n); this.candidate = null; this.count = 0; this.again = null; }
    else this.candidate = n;
  }
  change(n) { const old = this.sounding; if (old === n) return; this.sounding = n; if (old !== null) this.onNote(old, false); if (n !== null) this.onNote(n, true); }
}
export class Mic extends Listener {
  async start(ctx) {
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    try {
      if (!this.loaded) { await ctx.audioWorklet.addModule("mic-worklet.js"); this.loaded = true; }
      this.src = ctx.createMediaStreamSource(this.stream); this.node = new AudioWorkletNode(ctx, "tap", { numberOfOutputs: 1 });
      this.node.port.onmessage = e => this.feed(e.data, ctx.sampleRate);
      this.src.connect(this.node); this.node.connect(ctx.destination); // silent, but keeps the tap running
      this.on = true;
    } catch (e) { this.stop(); throw e; }
  }
  stop() { this.stream?.getTracks().forEach(t => t.stop()); this.src?.disconnect(); this.node?.disconnect(); this.stream = this.src = this.node = null; this.on = false; this.level = 0; this.change(null); this.reset(); }
}
