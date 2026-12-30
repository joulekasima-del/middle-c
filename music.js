// Lesson and song notation, plus MIDI file import.
import { Pitch, sigAcc } from "./theory.js";

export const col = s => s.split(" ").map(c => c.split("+").map(Pitch.parse));
export const seq = (s, any = false) => ({ kind: "play", steps: col(s).map(c => c.map(p => p.midi)), any });
export const quiz = (q, options, answer, why) => ({ kind: "quiz", q, options, answer, why });
export const keys = (s, labels) => { const l = labels?.split(" "); return s.split(" ").map(Pitch.parse).map((p, i) => ({ midi: p.midi, label: l ? l[i] : p.name })); };
export const page = p => ({ text: "", keys: [], staff: [], clef: "treble", fifths: 0, task: null, ...p });
export const lesson = l => l;

/** Adds the numbers the player needs: bars, ids and which accidentals to print. */
export function finish(s) {
  s.barLength = s.top * 4 / s.bottom; s.clickLength = 4 / s.bottom;
  s.notes.sort((a, b) => a.start - b.start || a.midi - b.midi);
  s.length = Math.max(0, ...s.notes.map(n => n.start + n.dur));
  s.hasLeft = s.notes.some(n => n.hand === "left"); s.hasRight = s.notes.some(n => n.hand === "right");
  s.barCount = Math.max(1, Math.ceil((s.length - s.pickup) / s.barLength - 0.01));
  let state = {}, bar = -99;
  s.notes.forEach((n, i) => {
    n.id = i;
    const b = Math.floor((n.start - s.pickup) / s.barLength + 0.001), key = n.pitch.step + n.hand;
    if (b !== bar) { state = {}; bar = b; }
    n.mark = n.pitch.acc !== (state[key] ?? sigAcc(s.fifths, n.pitch.letter)) ? n.pitch.accidental || "♮" : null;
    state[key] = n.pitch.acc;
  });
  return s;
}
export const barStart = (s, n) => n <= 1 ? 0 : s.pickup + (n - 1) * s.barLength;
export const barEnd = (s, n) => Math.min(s.length, s.pickup + n * s.barLength);

/** `E4:1.5/3` = note, beats, finger. `C3+G3:4` = chord. `R:2` = rest. `|` = bar line. */
export function make(title, composer, o) {
  const s = { id: title, title, composer, level: o.level, bpm: o.bpm, top: o.time?.[0] ?? 4, bottom: o.time?.[1] ?? 4,
    fifths: o.fifths ?? 0, pickup: o.pickup ?? 0, tip: o.tip ?? "", notes: [], rests: [], imported: false };
  for (const hand of ["right", "left"]) {
    let t = 0;
    for (const tok of (o[hand] ?? "").split(/\s+/)) {
      if (!tok || tok === "|") continue;
      const [body, f] = tok.split("/"), [names, d] = body.split(":"), dur = d ? +d : 1;
      if (names === "R") s.rests.push({ start: t, dur, hand });
      else for (const n of names.split("+")) {
        const pitch = Pitch.parse(n);
        let finger = f ? +f : null;
        if (o.fiveFinger && !finger && !pitch.acc && pitch.letter < 5) {
          if (hand === "right" && pitch.octave === 4) finger = pitch.letter + 1;
          if (hand === "left" && pitch.octave === 3) finger = 5 - pitch.letter;
        }
        s.notes.push({ pitch, midi: pitch.midi, start: t, dur, hand, finger });
      }
      t += dur;
    }
  }
  return finish(s);
}

/** Reads a standard MIDI file into a song. */
export function readMIDI(buffer, name) {
  const v = new DataView(buffer), bad = () => new Error(`“${name}” is not a MIDI file this app can read.`);
  const tag = p => p + 4 <= v.byteLength ? String.fromCharCode(v.getUint8(p), v.getUint8(p + 1), v.getUint8(p + 2), v.getUint8(p + 3)) : "";
  if (tag(0) !== "MThd") throw bad();
  const ppq = v.getUint16(12);
  if (!ppq || ppq & 0x8000) throw bad();
  const s = { title: name.replace(/\.midi?$/i, ""), composer: "Imported MIDI file", level: 0, bpm: 100, top: 4, bottom: 4, fifths: 0, pickup: 0, tip: "", notes: [], rests: [], imported: true };
  s.id = "file:" + s.title;
  let p = 8 + v.getUint32(4), gotTempo = false, gotTime = false;
  const tracks = [];
  while (tag(p)) {
    const len = v.getUint32(p + 4), end = Math.min(v.byteLength, p + 8 + len);
    if (tag(p) !== "MTrk") { p = p + 8 + len; continue; }
    let q = p + 8, tick = 0, status = 0;
    const open = new Map(), notes = [];
    const vlq = () => { let n = 0, b; do { b = v.getUint8(q++); n = n * 128 + (b & 127); } while (b & 128); return n; };
    const close = (k) => { const o = open.get(k)?.shift(); if (o) { o.dur = Math.max(0.1, tick / ppq - o.start); } };
    while (q < end) {
      tick += vlq();
      const b = v.getUint8(q);
      if (b & 128) { status = b; q++; }
      if (status === 0xff) {
        const type = v.getUint8(q++), n = vlq();
        if (type === 0x51 && n === 3 && !gotTempo) { s.bpm = Math.min(240, Math.max(20, 6e7 / ((v.getUint8(q) << 16) | v.getUint16(q + 1)))); gotTempo = true; }
        if (type === 0x58 && n >= 2 && !gotTime) { s.top = Math.max(1, v.getUint8(q)); s.bottom = 1 << Math.min(4, v.getUint8(q + 1)); gotTime = true; }
        if (type === 0x59 && n >= 1) s.fifths = Math.max(-7, Math.min(7, v.getInt8(q)));
        q += n; status = 0;
      } else if (status === 0xf0 || status === 0xf7) { q += vlq(); status = 0; }
      else {
        const kind = status & 0xf0, ch = status & 15;
        if (kind < 0x80) throw bad();
        const a = v.getUint8(q++), vel = kind === 0xc0 || kind === 0xd0 ? 0 : v.getUint8(q++), key = ch * 128 + a;
        if (kind === 0x90 && vel && ch !== 9 && a >= 21 && a <= 108) {
          const n = { midi: a, start: tick / ppq, dur: 0.25 };
          notes.push(n); open.set(key, [...(open.get(key) ?? []), n]);
        } else if (kind === 0x80 || kind === 0x90) close(key);
      }
    }
    if (notes.length) tracks.push(notes);
    p = p + 8 + len;
  }
  if (!tracks.length) throw new Error(`“${name}” has no piano notes in it.`);
  const avg = t => t.reduce((x, n) => x + n.midi, 0) / t.length, high = Math.max(...tracks.map(avg));
  for (const t of tracks) {
    // Two tracks are normally one per hand; otherwise split at middle C.
    const whole = tracks.length === 2 ? (avg(t) === high ? "right" : "left") : null;
    for (const n of t) s.notes.push({ pitch: Pitch.spell(n.midi, s.fifths), midi: n.midi, start: Math.round(n.start * 24) / 24, dur: n.dur, hand: whole ?? (n.midi >= 60 ? "right" : "left"), finger: null });
  }
  return finish(s);
}
/** Songs are stored without their class instances; this puts them back. */
export const revive = s => finish({ ...s, notes: s.notes.map(n => ({ ...n, pitch: new Pitch(n.pitch.letter, n.pitch.acc, n.pitch.octave) })) });
