// The touch piano. Follows every finger separately, so chords and slides work.
export const isBlack = n => [1, 3, 6, 8, 10].includes(n % 12);
const whites = n => Math.floor(n / 12) * 7 + [0, 1, 1, 2, 2, 3, 4, 4, 5, 5, 6, 6][n % 12];
export const countWhites = (lo, hi) => whites(hi) - whites(lo) + 1;

export class Layout {
  constructor(lo, hi, width) { this.lo = lo; this.hi = hi; this.unit = width / countWhites(lo, hi); }
  x(n) { const i = whites(n) - whites(this.lo); return isBlack(n) ? (i + ({ 1: -.08, 3: .08, 6: -.1, 10: .1 }[n % 12] ?? 0) - .3) * this.unit : i * this.unit; }
  w(n) { return this.unit * (isBlack(n) ? .6 : 1); }
  at(x, y, h) {
    if (y < h * .62) for (let n = this.lo; n <= this.hi; n++) if (isBlack(n) && x >= this.x(n) && x < this.x(n) + this.w(n)) return n;
    for (let n = this.lo; n <= this.hi; n++) if (!isBlack(n) && x >= this.x(n) && x < this.x(n) + this.unit) return n;
    return null;
  }
}
/** The smallest comfortable run of keys that shows every note given. */
export function fit(notes, wide) {
  const least = wide ? 14 : 8;
  if (!notes.length) notes = [60];
  let lo = Math.min(...notes), hi = Math.max(...notes);
  if (isBlack(lo)) lo--; if (isBlack(hi)) hi++;
  const c = lo - lo % 12; // start on a C when that costs little
  if (countWhites(c, hi) <= least) lo = c;
  while (countWhites(lo, hi) < least) { if (hi < 108) { hi++; if (isBlack(hi)) hi++; } else { lo--; if (isBlack(lo)) lo--; } }
  return [Math.max(21, lo), Math.min(108, hi)];
}
export class Keyboard {
  constructor(el, onNote) {
    this.el = el; this.onNote = onNote; this.fingers = new Map(); this.hints = new Map(); this.names = true; this.lo = 60; this.hi = 72;
    this.keys = new Map();
    const move = e => {
      if (!this.fingers.has(e.pointerId)) return;
      const b = el.getBoundingClientRect(), inside = e.clientY > b.top - 30;
      this.slide(e.pointerId, inside ? this.layout.at(e.clientX - b.left, Math.max(0, e.clientY - b.top), b.height) : null);
    };
    el.addEventListener("pointerdown", e => { if (e.pointerType === "mouse" && e.button) return; e.preventDefault(); this.fingers.set(e.pointerId, null); move(e); });
    addEventListener("pointermove", move);
    const up = e => { if (this.fingers.has(e.pointerId)) { this.slide(e.pointerId, null); this.fingers.delete(e.pointerId); } };
    addEventListener("pointerup", up); addEventListener("pointercancel", up);
    for (const t of ["touchstart", "touchmove"]) el.addEventListener(t, e => e.preventDefault(), { passive: false });
    el.addEventListener("contextmenu", e => e.preventDefault());
    addEventListener("blur", () => this.lift());
  }
  slide(id, n) {
    const old = this.fingers.get(id);
    if (old === n) return;
    this.fingers.set(id, n);
    if (old !== null && ![...this.fingers.values()].includes(old)) this.onNote(old, false);
    if (n !== null) this.onNote(n, true);
  }
  lift() { for (const id of [...this.fingers.keys()]) { this.slide(id, null); this.fingers.delete(id); } }
  get layout() { return new Layout(this.lo, this.hi, this.el.clientWidth || 1); }
  range(lo, hi) {
    if (this.lo === lo && this.hi === hi && this.keys.size) return;
    this.lift(); this.lo = lo; this.hi = hi; this.keys.clear(); this.el.textContent = "";
    const l = new Layout(lo, hi, 100);
    for (let n = lo; n <= hi; n++) {
      const d = document.createElement("div");
      d.className = isBlack(n) ? "k black" : "k"; d.style.left = l.x(n) + "%"; d.style.width = l.w(n) + "%";
      d.innerHTML = "<b></b><i></i>"; this.el.append(d); this.keys.set(n, d);
    }
    this.paint();
  }
  /** hints: Map of note → { label, color: "right" | "left" | "good" | "soft" } */
  show(hints) { this.hints = hints; this.paint(); }
  paint(held = this.held ?? new Set(), auto = this.auto ?? new Map()) {
    this.held = held; this.auto = auto;
    for (const [n, d] of this.keys) {
      const h = this.hints.get(n), name = "C D EF G A B"[n % 12];
      d.dataset.on = held.has(n) ? "held" : auto.has(n) ? auto.get(n) : "";
      d.dataset.hint = h ? h.color ?? "right" : "";
      d.firstChild.textContent = h?.label ?? "";
      d.lastChild.textContent = !isBlack(n) && (n % 12 === 0 || this.names) ? (n % 12 === 0 ? "C" + (n / 12 - 1) : name) : "";
    }
  }
}
