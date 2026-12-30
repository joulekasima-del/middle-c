// Computes one piano note: struck-string partials with slightly sharp overtones, two-stage decay and a hammer knock.
export function pianoNote(midi, rate) {
  const f0 = 440 * 2 ** ((midi - 69) / 12), secs = Math.min(7, Math.max(1.2, 4.5 * 2 ** ((60 - midi) / 20)));
  const len = Math.floor(secs * rate), out = new Float32Array(len);
  const B = 1e-4 * Math.exp(0.07 * (midi - 36)), top = Math.min(10000, rate * 0.42);
  const fast = 0.75 * 2 ** ((60 - midi) / 18), bright = 1400 + f0 * 2.2;
  for (let n = 1; n <= 30; n++) {
    const f = f0 * n * Math.sqrt((1 + B * n * n) / (1 + B));
    if (f > top) break;
    const amp = (Math.abs(Math.sin(Math.PI * n / 7.7)) + 0.08) / n ** 0.55 * Math.exp(-f / bright) * (midi < 45 && n === 1 ? 0.6 : 1);
    const t1 = fast / (1 + 0.16 * (n - 1)), t2 = t1 * 4.2, d1 = Math.exp(-1 / (t1 * rate)), d2 = Math.exp(-1 / (t2 * rate));
    // Two strings a hair apart give the tone its slow shimmer.
    for (const [cents, share] of [[-0.35, 0.55], [0.45, 0.45]]) {
      const w = 2 * Math.PI * f * 2 ** (cents / 1200) / rate, k = 2 * Math.cos(w);
      let a = Math.sin(-w + n), b = Math.sin(-2 * w + n), e1 = amp * share * 0.78, e2 = amp * share * 0.22;
      for (let i = 0; i < len; i++) {
        const s = k * a - b; b = a; a = s;
        out[i] += s * (e1 + e2);
        e1 *= d1; e2 *= d2;
      }
    }
  }
  let lp = 0, seed = midi * 7919 + 1;
  const knock = Math.floor(0.05 * rate);
  for (let i = 0; i < knock; i++) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    lp += ((seed / 0x3fffffff - 1) - lp) * 0.12;
    out[i] += lp * 0.22 * Math.exp(-i / (0.011 * rate));
  }
  let peak = 0;
  const rise = Math.floor(0.002 * rate), fall = Math.floor(0.25 * rate);
  for (let i = 0; i < rise; i++) out[i] *= i / rise;
  for (let i = 0; i < fall; i++) out[len - 1 - i] *= i / fall;
  for (let i = 0; i < len; i++) peak = Math.max(peak, Math.abs(out[i]));
  const g = 0.85 / peak;
  for (let i = 0; i < len; i++) out[i] *= g;
  return out;
}
