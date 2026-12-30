import { Pitch, INTERVALS, CHORDS, chord, chordName, scale } from "./theory.js";
const pick = a => a[Math.floor(Math.random() * a.length)];
export const DRILLS = {
  reading: { name: "Note reading", about: "See a note, play it. Notes you miss come back more often." },
  ear: { name: "Intervals by ear", about: "Hear two notes and name the distance between them." },
  chords: { name: "Chord building", about: "Build the chord you're asked for, from any root." },
  scales: { name: "Scales", about: "Up and down any scale, with finger numbers." },
};
export class Drill {
  /** host: { misses, saved(), hear(steps), held(), changed() } */
  constructor(kind, host) {
    Object.assign(this, { kind, host, right: 0, total: 0, clef: "treble", ledger: false, exact: false, hard: false, root: 0, type: "Major", rightHand: true, showKeys: true, interval: 4, chordName: "" });
    this.next(false);
  }
  set(c) { Object.assign(this, c); if (!("showKeys" in c || "exact" in c)) this.next(); else this.host.changed(); }
  get choices() { return this.hard ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] : [2, 4, 5, 7, 12]; }
  next(play = true) {
    clearTimeout(this.timer);
    Object.assign(this, { message: "", solved: false, reveal: false, first: true, step: 0 });
    if (this.kind === "reading") {
      this.bass = this.clef === "bass" || (this.clef === "both" && Math.random() < 0.5);
      const b = this.bass ? 18 : 30, lo = b - (this.ledger ? 4 : 1), hi = b + (this.ledger ? 12 : 9), pool = [];
      for (let s = lo; s <= hi; s++) { const p = new Pitch(s % 7, 0, Math.floor(s / 7)); if (p.midi !== this.target?.midi) pool.push(p); }
      const w = pool.map(p => 1 + 2 * Math.min(6, this.host.misses[p.full] ?? 0));
      let r = Math.random() * w.reduce((a, x) => a + x, 0), i = 0;
      while (i < pool.length - 1 && r >= w[i]) r -= w[i++];
      this.target = pool[i];
    } else if (this.kind === "ear") {
      this.interval = pick(this.choices.filter(i => i !== this.interval));
      this.low = 55 + Math.floor(Math.random() * 13);
      if (play) this.hear();
    } else if (this.kind === "chords") {
      const old = this.chordName;
      do {
        const t = pick(this.hard ? Object.keys(CHORDS) : ["Major", "Minor"]);
        this.chord = chord(Math.floor(Math.random() * 12), t); this.chordName = chordName(this.chord[0].name, t);
      } while (this.chordName === old);
    } else {
      const up = scale(this.root, this.type, this.rightHand ? 4 : 3);
      this.up = up; this.run = [...up, ...up.slice(0, -1).reverse()];
    }
    this.host.changed();
  }
  hear() { this.host.hear([[this.low], [this.low + this.interval], [this.low, this.low + this.interval]]); }
  score(ok) {
    if (this.first) { this.total++; if (ok) this.right++; }
    this.first = false;
    if (ok) { this.solved = true; this.timer = setTimeout(() => this.next(), 900); }
    this.host.changed();
  }
  answer(i) {
    if (this.solved) return;
    if (i === this.interval) { this.message = `Yes, ${INTERVALS[i].toLowerCase()}.`; this.score(true); }
    else { this.message = `Not ${INTERVALS[i].toLowerCase()}. It's ${this.interval > i ? "wider" : "narrower"}. Listen again.`; this.score(false); this.hear(); }
  }
  press(note) {
    if (this.solved) return;
    if (this.kind === "reading") {
      const t = this.target, same = note % 12 === t.midi % 12, m = this.host.misses;
      if (note === t.midi || (same && !this.exact)) {
        if (this.first && m[t.full] > 0) { m[t.full]--; this.host.saved(); }
        this.message = t.name + ". Correct."; this.score(true);
      } else {
        if (this.first) { m[t.full] = (m[t.full] ?? 0) + 1; this.host.saved(); }
        this.message = same ? `Right letter, wrong octave. This one is ${t.full}.` : `That was ${Pitch.spell(note).name}. Try again.`;
        this.score(false);
      }
    } else if (this.kind === "chords") {
      const pcs = new Set(this.chord.map(p => p.midi % 12)), held = new Set([...this.host.held()].map(n => n % 12));
      if (!pcs.has(note % 12)) { this.message = `${Pitch.spell(note).name} isn't in it.`; this.score(false); }
      else if (held.size === pcs.size && [...held].every(p => pcs.has(p))) { this.message = this.chord.map(p => p.name).join(" – "); this.score(true); }
    } else if (this.kind === "scales" && this.step < this.run.length) {
      const want = this.run[this.step];
      if (note % 12 === want.midi % 12) {
        this.message = "";
        if (++this.step === this.run.length) { this.message = this.first ? "Clean run. Pick another root, or turn off the key hints." : "Done. Try once more without a slip."; this.total++; if (this.first) this.right++; this.solved = true; }
      } else { this.first = false; this.message = `That was ${Pitch.spell(note).name}. You want ${want.name}.`; }
      this.host.changed();
    }
  }
}
