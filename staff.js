// Draws written music on a canvas. `sp` is the gap between staff lines.
import { sigAcc } from "./theory.js";
const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
let palette = null;
export const colors = () => palette ??= { ink: css("--ink"), dim: css("--dim"), right: css("--right"), left: css("--left"), good: css("--good"), bad: css("--bad"), accent: css("--accent") };
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { palette = null; });

/** Sizes a canvas for the screen and returns a context measured in points. */
export function prepare(canvas) {
  const r = Math.min(3, devicePixelRatio || 1), w = canvas.clientWidth, h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * r) || canvas.height !== Math.round(h * r)) { canvas.width = Math.round(w * r); canvas.height = Math.round(h * r); }
  const c = canvas.getContext("2d");
  c.setTransform(r, 0, 0, r, 0, 0); c.clearRect(0, 0, w, h);
  return [c, w, h];
}
// Clefs drawn as pen strokes: x, y (in staff spaces, up is positive) and half the pen width.
const G = [[.1,-.5,.05],[-.42,-.28,.1],[-.5,.3,.13],[-.05,.78,.17],[.6,.72,.2],[1.05,.1,.21],[.8,-.62,.17],[.1,-1,.1],[-.75,-.82,.15],[-1.3,-.1,.22],[-1.2,.85,.24],[-.6,1.7,.2],[.1,2.4,.17],[.58,3.2,.15],[.62,4.05,.1],[.36,4.6,.03],[.02,4.15,.09],[-.12,3.3,.1],[.02,2,.075],[.22,.5,.07],[.42,-1,.07],[.48,-1.9,.08],[.2,-2.45,.09],[-.25,-2.5,.09],[-.5,-2.2,.08]];
const F = [[-1.05,0,.06],[-1.02,.5,.09],[-.55,.92,.1],[.1,1,.13],[.72,.62,.24],[.92,-.1,.27],[.68,-.95,.21],[.05,-1.75,.13],[-1.1,-2.5,.02]];
function pen(c, pts, x, y, sp) {
  const left = [], right = [], at = i => pts[Math.max(0, Math.min(pts.length - 1, i))];
  for (let i = 0; i < pts.length - 1; i++) for (let s = 0; s < 10; s++) {
    const t = s / 10, [a, b, d, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const f = k => 0.5 * (2 * b[k] + (d[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * d[k] - e[k]) * t * t + (3 * b[k] - a[k] - 3 * d[k] + e[k]) * t ** 3);
    const g = k => 0.5 * ((d[k] - a[k]) + 2 * (2 * a[k] - 5 * b[k] + 4 * d[k] - e[k]) * t + 3 * (3 * b[k] - a[k] - 3 * d[k] + e[k]) * t * t);
    const px = f(0), py = f(1), w = Math.max(.02, f(2)), dx = g(0), dy = g(1), l = Math.hypot(dx, dy) || 1;
    left.push([x + (px - dy / l * w) * sp, y - (py + dx / l * w) * sp]); right.push([x + (px + dy / l * w) * sp, y - (py - dx / l * w) * sp]);
  }
  c.beginPath();
  [...left, ...right.reverse()].forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p));
  c.closePath(); c.fill();
}
const dot = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
const line = (c, x0, y0, x1, y1, w = 1) => { c.lineWidth = w; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); };
const bottomStep = bass => bass ? 18 : 30;

export class Engraver {
  constructor(c, sp) { this.c = c; this.sp = sp; this.k = colors(); }
  y(step, bass, bottom) { return bottom - (step - bottomStep(bass)) * this.sp / 2; }
  soft(a, f) { this.c.save(); this.c.globalAlpha *= a; this.c.strokeStyle = this.c.fillStyle = this.k.ink; f(); this.c.restore(); }
  lines(bottom, x0, x1) { this.soft(.45, () => { for (let i = 0; i < 5; i++) line(this.c, x0, bottom - i * this.sp, x1, bottom - i * this.sp); }); }
  bar(x, top, bottom) { this.soft(.45, () => line(this.c, x, top, x, bottom)); }
  clef(bass, x, bottom) {
    const { c, sp } = this; c.fillStyle = this.k.ink;
    if (bass) { const y = bottom - 3 * sp, cx = x + 1.15 * sp; pen(c, F, cx, y, sp); dot(c, cx - .72 * sp, y - .05 * sp, .34 * sp); dot(c, cx + 1.6 * sp, y - .5 * sp, .2 * sp); dot(c, cx + 1.6 * sp, y + .5 * sp, .2 * sp); }
    else { const y = bottom - sp, cx = x + 1.35 * sp; pen(c, G, cx, y, sp); dot(c, cx - .3 * sp, y + 2.12 * sp, .3 * sp); }
  }
  signature(fifths, bass, x, bottom) {
    const list = fifths >= 0 ? [38, 35, 39, 36, 33, 37, 34] : [34, 37, 33, 36, 32, 35, 31];
    for (const s of list.slice(0, Math.abs(fifths))) { this.accidental(fifths > 0 ? "♯" : "♭", x + this.sp * .5, this.y(bass ? s - 14 : s, bass, bottom), this.k.ink); x += this.sp * .95; }
    return x;
  }
  time(a, b, x, bottom) { for (const [n, y] of [[a, bottom - 3 * this.sp], [b, bottom - this.sp]]) this.text(n, x, y + this.sp * .04, `800 ${this.sp * 2.35}px Georgia, "Noto Serif", serif`, this.k.ink); }
  text(t, x, y, font, color, align = "center") { const c = this.c; c.font = font; c.fillStyle = color; c.textAlign = align; c.textBaseline = "middle"; c.fillText(t, x, y); }
  /** Accidentals are drawn, not typed, so they look the same on every phone. */
  accidental(kind, x, y, color) {
    const { c, sp } = this; c.strokeStyle = c.fillStyle = color;
    const thin = sp * .13, thick = sp * .3;
    if (kind === "♯") {
      line(c, x - .24 * sp, y - 1.2 * sp, x - .24 * sp, y + 1.35 * sp, thin); line(c, x + .24 * sp, y - 1.35 * sp, x + .24 * sp, y + 1.2 * sp, thin);
      for (const d of [-.45, .45]) line(c, x - .52 * sp, y + (d + .14) * sp, x + .52 * sp, y + (d - .14) * sp, thick);
    } else if (kind === "♮") {
      line(c, x - .28 * sp, y - 1.35 * sp, x - .28 * sp, y + .6 * sp, thin); line(c, x + .28 * sp, y - .6 * sp, x + .28 * sp, y + 1.35 * sp, thin);
      for (const d of [-.45, .45]) line(c, x - .28 * sp, y + (d + .08) * sp, x + .28 * sp, y + (d - .08) * sp, thick);
    } else if (kind[0] === "♭") {
      for (let i = 0; i < kind.length; i++) {
        const o = x + (i - (kind.length - 1)) * sp * .75 - .3 * sp;
        line(c, o, y - 1.75 * sp, o, y + .62 * sp, thin);
        c.lineWidth = sp * .22; c.beginPath(); c.moveTo(o, y - .2 * sp); c.bezierCurveTo(o + .5 * sp, y - .75 * sp, o + 1.05 * sp, y - .1 * sp, o, y + .58 * sp); c.stroke();
      }
    } else { line(c, x - .35 * sp, y - .35 * sp, x + .35 * sp, y + .35 * sp, thick); line(c, x - .35 * sp, y + .35 * sp, x + .35 * sp, y - .35 * sp, thick); }
  }
  /** One stem's worth of notes: a single note or a chord. notes: [{pitch, mark, color}] */
  chord(notes, dur, bass, x, bottom) {
    if (!notes.length) return;
    const { c, sp } = this, v = [4, 3, 2, 1.5, 1, .75, .5, .375, .25].reduce((a, b) => Math.abs(b - dur) < Math.abs(a - dur) ? b : a);
    const hollow = v >= 2, flags = v < .4 ? 2 : v < 1 ? 1 : 0, dotted = [3, 1.5, .75, .375].includes(v);
    const s = [...notes].sort((a, b) => a.pitch.step - b.pitch.step), base = bottomStep(bass), mid = base + 4, lo = s[0].pitch.step, hi = s.at(-1).pitch.step;
    const up = mid - lo >= hi - mid + (s.length === 1 ? 1 : 0), hw = sp * .64, color = s.every(n => n.color === s[0].color) ? s[0].color : this.k.ink;
    let last = -99, shifted = false, side = 0, lastAcc = -99;
    for (const n of s) {
      const st = n.pitch.step, y = this.y(st, bass, bottom);
      shifted = st - last === 1 && !shifted; last = st;
      const px = x + (shifted ? hw * 1.85 : 0);
      this.soft(.6, () => {
        for (let l = base - 2; l >= st; l -= 2) line(c, px - hw * 1.6, this.y(l, bass, bottom), px + hw * 1.6, this.y(l, bass, bottom));
        for (let l = base + 10; l <= st; l += 2) line(c, px - hw * 1.6, this.y(l, bass, bottom), px + hw * 1.6, this.y(l, bass, bottom));
      });
      c.fillStyle = n.color; c.beginPath(); c.ellipse(px, y, hw, sp * .44, -.35, 0, 7);
      if (hollow) { c.closePath(); c.ellipse(px, y, hw * .78, sp * .24, -.35, 0, 7); }
      c.fill("evenodd");
      if (dotted) dot(c, px + hw * 1.6 + sp * .17, (st - mid) % 2 === 0 ? y - sp * .5 : y, sp * .17);
      if (n.mark) { side = st - lastAcc < 6 ? side + 1 : 0; lastAcc = st; this.accidental(n.mark, x - hw * 2.1 - side * sp * .95, y, n.color); }
    }
    if (v >= 4) return;
    const sx = up ? x + hw * .92 : x - hw * .92, y0 = this.y(up ? lo : hi, bass, bottom), y1 = this.y(up ? hi : lo, bass, bottom) + (up ? -3.4 : 3.4) * sp, d = up ? 1 : -1;
    c.strokeStyle = c.fillStyle = color; line(c, sx, y0, sx, y1, Math.max(1.2, sp * .12));
    for (let f = 0; f < flags; f++) {
      const fy = y1 + f * sp * .85 * d, q = (a, b) => [sx + sp * a, fy + sp * b * d];
      c.beginPath(); c.moveTo(sx, fy); c.bezierCurveTo(...q(.15, .9), ...q(1.35, 1.1), ...q(.95, 2.2)); c.bezierCurveTo(...q(1, 1.3), ...q(.3, 1), ...q(0, .65)); c.fill();
    }
  }
  rest(dur, x, bottom) {
    const { c, sp } = this, top = bottom - 4 * sp, p = (a, b) => [x + a * sp, top + b * sp];
    c.fillStyle = c.strokeStyle = this.k.ink;
    if (dur >= 2) c.fillRect(x - sp * .6, top + sp * (dur >= 4 ? 1 : 1.5), sp * 1.2, sp * .5);
    else if (dur >= .8) { c.save(); c.lineCap = c.lineJoin = "round"; c.lineWidth = sp * .26; c.beginPath(); c.moveTo(...p(-.25, .7)); c.lineTo(...p(.3, 1.45)); c.quadraticCurveTo(...p(-.45, 1.95), ...p(.3, 2.45)); c.quadraticCurveTo(...p(-.75, 2.5), ...p(.1, 3.3)); c.stroke(); c.restore(); }
    else {
      const n = dur < .4 ? 2 : 1;
      for (let o = 0; o < n; o++) { dot(c, ...p(-.27 - o * .18, 1.43 + o), sp * .23); c.lineWidth = sp * .14; c.beginPath(); c.moveTo(...p(-.3 - o * .18, 1.6 + o)); c.quadraticCurveTo(...p(.15 - o * .18, 1.8 + o), ...p(.42 - o * .18, 1.3 + o)); c.stroke(); }
      line(c, ...p(.42, 1.3), ...p(n === 2 ? -.2 : 0, 3.1 + (n - 1) * .8), sp * .16);
    }
  }
}

/** A short, still line of music for lessons, drills and Explore. */
export function drawStaff(canvas, { columns, clef = "treble", fifths = 0, current = null, done = 0, sp = 10 }) {
  const grand = clef === "grand", [c, w, h] = prepare(canvas), e = new Engraver(c, sp), k = colors();
  const tb = grand ? h / 2 - sp * 2.2 : h / 2 + sp * 2, staves = grand ? [[false, tb], [true, tb + sp * 8]] : [[clef === "bass", tb]];
  let x = 0;
  for (const [bass, b] of staves) { e.lines(b, 1, w - 1); e.clef(bass, 6, b); x = e.signature(fifths, bass, 6 + sp * 3.3, b); }
  e.bar(1, tb - 4 * sp, staves.at(-1)[1]); e.bar(w - 1, tb - 4 * sp, staves.at(-1)[1]);
  const left = x + sp * 1.2, gap = Math.min(sp * 6.5, (w - left - sp) / Math.max(1, columns.length));
  columns.forEach((ps, i) => {
    const cx = left + gap * (i + .5), color = i < done ? k.good : i === current ? k.right : k.ink;
    for (const [bass, b] of staves) e.chord((grand ? ps.filter(p => p.midi < 60 === bass) : ps).map(p => {
      const before = columns.slice(0, i).findLast(q => q.some(z => z.step === p.step))?.find(z => z.step === p.step);
      const now = before ? before.acc : sigAcc(fifths, p.letter);
      return { pitch: p, color, mark: p.acc === now ? null : p.accidental || "♮" };
    }), 1, bass, cx, b);
  });
  canvas.setAttribute("role", "img"); canvas.setAttribute("aria-label", "Staff showing " + columns.map(q => q.map(p => p.full).join(" ")).join(", "));
}

/** The scrolling score used for songs. */
export function drawScore(canvas, s) {
  const [c, w, h] = prepare(canvas), song = s.song, two = song.hasLeft, k = colors(), sp = Math.min(10, two ? h / 20.5 : h / 11.5), e = new Engraver(c, sp);
  const tb = two ? h / 2 - sp * 2.5 : h / 2 + sp * 2, bb = tb + sp * 9, end = two ? bb : tb;
  const ppb = Math.min(150, Math.max(50, sp * 3.6 / (song.shortest ??= Math.min(...song.notes.map(n => n.dur)))));
  const sigW = 6 + sp * 3.5 + Math.abs(song.fifths) * sp * .95 + sp * 2.6, play = Math.max(sigW + sp * 3, w * .32), px = b => play + (b - s.beat) * ppb;
  c.save(); c.beginPath(); c.rect(sigW, 0, w - sigW, h); c.clip();
  for (const b of two ? [tb, bb] : [tb]) e.lines(b, 0, w);
  const wash = (color, a, x, ww) => { c.save(); c.globalAlpha = a; c.fillStyle = color; c.beginPath(); c.roundRect(x, tb - 5.2 * sp, ww, end - tb + 6.4 * sp, 6); c.fill(); c.restore(); };
  if (s.firstBar > 1 || s.lastBar < song.barCount) wash(k.accent, .1, px(s.from) - sp * 1.5, (s.to - s.from) * ppb);
  wash(k.right, .15, play - sp * 1.1, sp * 2.2);
  for (let n = 1; n <= song.barCount + 1; n++) {
    const x = px(song.pickup + (n - 1) * song.barLength) - sp * 1.6;
    if (x < sigW - 20 || x > w) continue;
    if (n > 1 || song.pickup) e.bar(x, tb - 4 * sp, end);
    if (n <= song.barCount) e.text(n, x + 7, tb - 4 * sp - 8, "10px system-ui", k.dim);
  }
  for (const r of song.rests) if (two || r.hand === "right") {
    const full = r.dur >= song.barLength, x = px(r.start) + (full ? song.barLength * ppb / 2 - sp * 1.6 : 0);
    if (x > sigW - 20 && x < w + 20) e.rest(full ? 4 : r.dur, x, r.hand === "left" ? bb : tb);
  }
  const ns = song.notes;
  for (let i = 0, j; i < ns.length; i = j) {
    for (j = i; j < ns.length && Math.abs(ns[j].start - ns[i].start) < .01;) j++;
    const x = px(ns[i].start);
    if (x < sigW - 30 || x > w + 30) continue;
    for (const hand of ["right", "left"]) {
      const g = ns.slice(i, j).filter(n => n.hand === hand);
      if (!g.length) continue;
      c.save();
      if (s.mode !== "listen" && !g.some(n => s.mine(n))) c.globalAlpha = .35;
      e.chord(g.map(n => ({ pitch: n.pitch, mark: n.mark, color: { hit: k.good, missed: k.bad }[s.marks.get(n.id)] ?? k.ink })), Math.min(...g.map(n => n.dur)), hand === "left", x, hand === "left" ? bb : tb);
      c.restore();
    }
  }
  c.restore();
  for (const [bass, b] of two ? [[false, tb], [true, bb]] : [[false, tb]]) {
    e.lines(b, 1, sigW); e.clef(bass, 6, b);
    e.time(song.top, song.bottom, e.signature(song.fifths, bass, 6 + sp * 3.3, b) + sp * 1.1, b);
  }
  e.bar(1, tb - 4 * sp, end);
}

/** Notes falling onto the keys below. */
export function drawFalling(canvas, s, layout) {
  const [c, w, h] = prepare(canvas), song = s.song, k = colors();
  const ppb = Math.max(40, Math.min(110, 20 / (song.shortest ??= Math.min(...song.notes.map(n => n.dur)))));
  c.fillStyle = k.ink;
  for (let n = layout.lo; n <= layout.hi; n++) if (n % 12 === 0 || n % 12 === 5) { c.globalAlpha = n % 12 ? .06 : .14; c.fillRect(layout.x(n), 0, 1, h); }
  c.globalAlpha = .1;
  for (let b = 0; b <= song.barCount; b++) { const y = h - (song.pickup + b * song.barLength - s.beat) * ppb; if (y > 0 && y < h) c.fillRect(0, y, w, 1); }
  c.globalAlpha = 1;
  for (const n of song.notes) {
    const y1 = h - (n.start - s.beat) * ppb, y0 = y1 - n.dur * ppb + 3;
    if (y1 < 0 || y0 > h || !s.inRange(n) || n.midi < layout.lo || n.midi > layout.hi) continue;
    const mine = s.mine(n) || s.mode === "listen", x = layout.x(n.midi) + 1.5, ww = layout.w(n.midi) - 3, hh = Math.max(6, y1 - y0), mark = s.marks.get(n.id);
    c.globalAlpha = mine ? 1 : .3; c.fillStyle = mark === "hit" ? k.good : mark === "missed" ? k.bad : k[n.hand];
    c.beginPath(); c.roundRect(x, y0, ww, hh, Math.min(5, ww / 3)); c.fill();
    if (mine && ww > 10 && hh > 13) { c.fillStyle = "#fff"; c.font = `700 ${Math.min(14, ww * .55)}px system-ui`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(n.finger ?? n.pitch.name, x + ww / 2, y1 - 10); }
  }
  c.globalAlpha = 1;
}
