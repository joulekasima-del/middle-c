// Playing a song: listen, wait for me, or in time. A port of the Mac app's Practice.swift.
import { Pitch } from "./theory.js";
import { SAY, wasNote, lookFor } from "./script.js";
import { barStart, barEnd } from "./music.js";

export class Practice {
  /** host: { autoOn(note, hand, loud), autoOff(note), stopAuto(), click(accent), record(id, stars), changed(), lag() } */
  constructor(song, host) {
    this.song = song; this.host = host;
    this.mode = "wait"; this.hands = song.hasRight ? "right" : "left";
    this.speed = 1; this.metronome = true; this.firstBar = 1; this.lastBar = song.barCount; this.loop = false;
    this.running = false; this.beat = 0; this.offs = [];
    this.rewind();
  }
  set(changes) { Object.assign(this, changes); if (Object.keys(changes).some(k => ["mode", "hands", "firstBar", "lastBar"].includes(k))) this.rewind(); else this.host.changed(); }
  get from() { return barStart(this.song, this.firstBar); }
  get to() { return barEnd(this.song, Math.max(this.firstBar, this.lastBar)); }
  get window() { return 0.2 * this.song.bpm * this.speed / 60; }
  mine(n) { return this.mode !== "listen" && (this.hands === "both" || this.hands === n.hand); }
  inRange(n) { return n.start >= this.from - 0.001 && n.start < this.to - 0.001; }
  get wanted() { return this.mode === "wait" && this.groups[this.group] ? this.groups[this.group].notes.filter(n => !this.marks.has(n.id)) : []; }

  rewind() {
    this.pause();
    Object.assign(this, { marks: new Map(), result: null, wrong: 0, early: 0, late: 0, group: 0, feedback: "", groups: [], trouble: {} });
    for (const n of this.song.notes) if (this.mine(n) && this.inRange(n)) {
      const l = this.groups.at(-1);
      if (l && Math.abs(l.start - n.start) < 0.03) l.notes.push(n); else this.groups.push({ start: n.start, notes: [n] });
    }
    this.beat = this.from;
    const first = this.song.notes.findIndex(n => this.inRange(n));
    this.next = first < 0 ? this.song.notes.length : first;
    if (this.mode === "wait") this.accompany(this.groups[0]?.start ?? this.from, false);
    this.host.changed();
  }
  /** Keeps count of the bars that go wrong, so the teacher can say where to work. */
  slip(beat) { const b = Math.min(this.song.barCount, Math.max(1, Math.floor((beat - this.song.pickup) / this.song.barLength + 0.001) + 1)); this.trouble[b] = (this.trouble[b] ?? 0) + 1; }
  get hardBar() { const [b, n] = Object.entries(this.trouble).sort((a, b) => b[1] - a[1])[0] ?? []; return n >= 2 && this.lastBar > this.firstBar ? +b : null; }
  toggle() { this.running ? this.pause() : this.play(); }
  play() {
    if (this.result || this.beat >= this.to - 0.01) this.rewind();
    this.host.stopAuto();
    if (this.mode !== "wait" && this.beat <= this.from) this.beat = this.from - (this.mode === "tempo" ? this.song.barLength : 0.5 * this.song.bpm * this.speed / 60);
    const c = this.song.clickLength;
    this.nextClick = this.song.pickup + Math.ceil((this.beat - this.song.pickup) / c - 0.001) * c;
    this.running = true; this.host.changed();
  }
  pause() { this.running = false; this.offs = []; this.host.stopAuto(); this.host.changed(); }

  /** Moves time forward by dt seconds. */
  advance(dt) {
    const beats = dt * this.song.bpm * this.speed / 60;
    if (this.mode === "wait") {
      const target = this.groups[this.group]?.start ?? this.to;
      this.beat += (target - this.beat) * Math.min(1, dt * 14);
      this.release(beats);
      return;
    }
    if (!this.running) return;
    const b = this.beat += beats, s = this.song;
    const audible = this.mode === "tempo" ? this.metronome || b < this.from : this.metronome && b >= this.from;
    while (this.nextClick <= b) {
      if (audible) { const bar = (this.nextClick - s.pickup) / s.barLength; this.host.click(Math.abs(bar - Math.round(bar)) < 0.01); }
      this.nextClick += s.clickLength;
    }
    while (this.next < s.notes.length && this.inRange(s.notes[this.next]) && s.notes[this.next].start <= b) {
      const n = s.notes[this.next++];
      if (!this.mine(n)) this.sound(n);
    }
    this.release(beats);
    if (this.mode === "tempo") {
      let missed = null;
      for (const g of this.groups) { if (g.start >= b - this.window - this.slack) break; for (const n of g.notes) if (!this.marks.has(n.id)) { this.marks.set(n.id, "missed"); this.slip(n.start); missed = n; } }
      if (missed) { this.feedback = "Missed " + missed.pitch.name; this.host.changed(); }
    }
    if (b >= this.to + (this.mode === "tempo" ? this.window + this.slack : 0)) this.finish();
  }
  /** Phones play sound a moment late, so a player following the click is a moment late too. In beats. */
  get slack() { return this.host.lag() * this.song.bpm * this.speed / 60; }
  sound(n) {
    this.offs = this.offs.filter(o => o.midi !== n.midi);
    this.host.autoOn(n.midi, n.hand, this.mode === "listen");
    this.offs.push({ left: n.dur * 0.94, midi: n.midi });
  }
  release(beats) {
    for (const o of this.offs) if ((o.left -= beats) <= 0) this.host.autoOff(o.midi);
    this.offs = this.offs.filter(o => o.left > 0);
  }
  /** In wait mode the other hand keeps you company. */
  accompany(beat, inclusive) {
    const ns = this.song.notes;
    while (this.next < ns.length && ns[this.next].start < beat + (inclusive ? 0.03 : -0.03)) {
      const n = ns[this.next++];
      if (inclusive && !this.mine(n) && this.inRange(n) && Math.abs(n.start - beat) < 0.03) this.sound(n);
    }
  }
  press(note) {
    if (this.result || this.mode === "listen") return;
    const name = Pitch.spell(note, this.song.fifths).name;
    if (this.mode === "wait") {
      this.running = true;
      const g = this.groups[this.group];
      if (!g) return;
      const hit = g.notes.filter(n => n.midi === note && !this.marks.has(n.id));
      if (!hit.length) {
        if (g.notes.some(n => n.midi === note)) return;
        this.wrong++; this.slip(g.start);
        const w = this.wanted;
        const where = `${wasNote(name)} ${note < w[0].midi ? SAY.low : SAY.high}`; this.feedback = `${where} Look for ${w.map(n => n.pitch.name).join(" + ")}!`; this.aloud = `${where} ${w.length > 1 ? SAY.glowing : lookFor(w[0].pitch.name)}`;
      } else {
        this.feedback = "";
        for (const n of hit) this.marks.set(n.id, "hit");
        if (g.notes.every(n => this.marks.has(n.id))) {
          this.accompany(g.start, true);
          if (++this.group === this.groups.length) return this.finish();
        }
      }
    } else {
      const now = this.beat - this.slack, w = this.window, off = n => Math.abs(n.start - now);
      if (!this.running || now <= this.from - w) return;
      const near = this.groups.filter(g => Math.abs(g.start - now) <= w).flatMap(g => g.notes)
        .filter(n => n.midi === note && !this.marks.has(n.id)).sort((a, b) => off(a) - off(b));
      if (!near.length) { this.wrong++; this.feedback = "Extra " + name; }
      else {
        const by = (now - near[0].start) / w;
        if (by < -0.5) { this.early++; this.feedback = "A little early"; } else if (by > 0.5) { this.late++; this.feedback = "A little late"; } else this.feedback = "On time";
        for (const n of near) if (n.start === near[0].start) this.marks.set(n.id, "hit");
      }
    }
    this.host.changed();
  }
  finish() {
    const total = this.groups.reduce((t, g) => t + g.notes.length, 0), hit = [...this.marks.values()].filter(m => m === "hit").length;
    if (this.loop) { const go = this.mode !== "wait"; this.rewind(); if (go) this.play(); return; }
    this.running = false;
    if (this.mode === "listen") return this.rewind();
    if (this.mode === "tempo") this.pause();
    const accuracy = total ? hit / Math.max(total, hit + this.wrong) : 0;
    const r = this.result = { hit, total, wrong: this.wrong, early: this.early, late: this.late, mode: this.mode, bar: this.hardBar, accuracy, stars: accuracy >= 0.95 ? 3 : accuracy >= 0.8 ? 2 : accuracy >= 0.6 ? 1 : 0 };
    this.feedback = "";
    if (this.mode === "tempo" && this.firstBar === 1 && this.lastBar === this.song.barCount) this.host.record(this.song.id, r.stars);
    this.host.changed();
  }
}
export function advice(r) {
  if (r.mode === "wait") return r.wrong === 0 ? SAY.waitClean : SAY.waitSome;
  if (r.accuracy < 0.8) return SAY.slower;
  if (r.early > r.late + 2) return SAY.rush;
  if (r.late > r.early + 2) return SAY.late;
  return r.stars === 3 ? SAY.solid : SAY.close;
}
