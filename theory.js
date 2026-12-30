// Pitch spelling, scales and chords. A port of the Mac app's Theory.swift.
export const BASE = [0, 2, 4, 5, 7, 9, 11], LETTERS = ["C", "D", "E", "F", "G", "A", "B"];
const mod = (a, b) => ((a % b) + b) % b;
export const accSymbol = a => ({ 1: "♯", 2: "×", "-1": "♭", "-2": "♭♭" })[a] ?? "";

export class Pitch {
  constructor(letter, acc, octave) { this.letter = letter; this.acc = acc; this.octave = octave; }
  static parse(t) {
    const m = /^([A-G])([#b]*)(-?\d+)$/.exec(t);
    if (!m) throw new Error("Not a note: " + t);
    return new Pitch(LETTERS.indexOf(m[1]), [...m[2]].reduce((a, c) => a + (c === "#" ? 1 : -1), 0), +m[3]);
  }
  get midi() { return (this.octave + 1) * 12 + BASE[this.letter] + this.acc; }
  get step() { return this.octave * 7 + this.letter; }
  get accidental() { return accSymbol(this.acc); }
  get name() { return LETTERS[this.letter] + this.accidental; }
  get full() { return this.name + this.octave; }
  /** Spells a key the way the key signature would (positive = sharps). */
  static spell(midi, fifths = 0) {
    const make = (l, a) => {
      const natural = midi - a;
      return mod(natural, 12) === BASE[l] ? new Pitch(l, a, (natural - BASE[l]) / 12 - 1) : null;
    };
    for (let l = 0; l < 7; l++) { const p = make(l, sigAcc(fifths, l)); if (p) return p; }
    for (const a of fifths < 0 ? [0, -1, 1] : [0, 1, -1]) for (let l = 0; l < 7; l++) { const p = make(l, a); if (p) return p; }
  }
  up(degree, semis) {
    const s = this.step + degree, p = new Pitch(mod(s, 7), 0, Math.floor(s / 7));
    p.acc = this.midi + semis - p.midi;
    return p;
  }
}
const SHARPS = [3, 0, 4, 1, 5, 2, 6], FLATS = [6, 2, 5, 1, 4, 0, 3];
export const sigAcc = (fifths, letter) =>
  (fifths >= 0 ? SHARPS.slice(0, fifths) : FLATS.slice(0, -fifths)).includes(letter) ? Math.sign(fifths) : 0;

export const INTERVALS = ["Unison", "Minor 2nd", "Major 2nd", "Minor 3rd", "Major 3rd", "Perfect 4th", "Tritone",
  "Perfect 5th", "Minor 6th", "Major 6th", "Minor 7th", "Major 7th", "Octave"];

export const SCALES = {
  "Major": { tones: [[0,0],[1,2],[2,4],[3,5],[4,7],[5,9],[6,11]], about: "Bright and settled. Steps: whole, whole, half, whole, whole, whole, half." },
  "Natural minor": { tones: [[0,0],[1,2],[2,3],[3,5],[4,7],[5,8],[6,10]], about: "Darker. Same notes as the major scale three half steps higher." },
  "Harmonic minor": { tones: [[0,0],[1,2],[2,3],[3,5],[4,7],[5,8],[6,11]], about: "Natural minor with the 7th raised, which pulls strongly back to the root." },
  "Melodic minor": { tones: [[0,0],[1,2],[2,3],[3,5],[4,7],[5,9],[6,11]], about: "The rising form, with the 6th and 7th raised. Coming down, players usually use natural minor." },
  "Major pentatonic": { tones: [[0,0],[1,2],[2,4],[4,7],[5,9]], about: "Five notes with no half steps, so almost everything sounds good together." },
  "Minor pentatonic": { tones: [[0,0],[2,3],[3,5],[4,7],[6,10]], about: "The backbone of rock and blues melodies." },
  "Blues": { tones: [[0,0],[2,3],[3,5],[4,6],[4,7],[6,10]], about: "Minor pentatonic plus one extra ‘blue’ note between the 4th and 5th." },
  "Dorian": { tones: [[0,0],[1,2],[2,3],[3,5],[4,7],[5,9],[6,10]], about: "Minor with a brighter 6th. Common in jazz and folk." },
  "Mixolydian": { tones: [[0,0],[1,2],[2,4],[3,5],[4,7],[5,9],[6,10]], about: "Major with a lowered 7th. Common in rock and blues." },
};
export const CHORDS = {
  "Major": { tones: [[0,0],[2,4],[4,7]], about: "Root, major 3rd, perfect 5th. Sounds bright and stable." },
  "Minor": { tones: [[0,0],[2,3],[4,7]], about: "Root, minor 3rd, perfect 5th. One key away from major, and much darker." },
  "Diminished": { tones: [[0,0],[2,3],[4,6]], about: "Two minor 3rds stacked. Tense: it wants to move somewhere." },
  "Augmented": { tones: [[0,0],[2,4],[4,8]], about: "Two major 3rds stacked. Floating and unsettled." },
  "Sus2": { tones: [[0,0],[1,2],[4,7]], about: "The 3rd is swapped for the 2nd, so it is neither major nor minor." },
  "Sus4": { tones: [[0,0],[3,5],[4,7]], about: "The 3rd is swapped for the 4th. It usually falls back to the plain chord." },
  "Dominant 7th": { tones: [[0,0],[2,4],[4,7],[6,10]], about: "A major chord with a minor 7th on top. It pulls towards the chord a 5th below." },
  "Major 7th": { tones: [[0,0],[2,4],[4,7],[6,11]], about: "A major chord with a major 7th. Soft and warm." },
  "Minor 7th": { tones: [[0,0],[2,3],[4,7],[6,10]], about: "A minor chord with a minor 7th. Mellow, common in jazz and soul." },
  "Half-diminished": { tones: [[0,0],[2,3],[4,6],[6,10]], about: "A diminished chord with a minor 7th." },
  "Diminished 7th": { tones: [[0,0],[2,3],[4,6],[6,9]], about: "Minor 3rds all the way up. Very tense." },
};
export const ROOTS = ["C", "C♯ / D♭", "D", "D♯ / E♭", "E", "F", "F♯ / G♭", "G", "G♯ / A♭", "A", "A♯ / B♭", "B"];

/** Builds from whichever spelling of the root needs fewer accidentals. */
function build(pc, octave, tones) {
  const target = (octave + 1) * 12 + pc, options = [];
  for (const a of [0, -1, 1]) for (let l = 0; l < 7; l++) {
    const r = new Pitch(l, a, octave);
    if (r.midi === target) options.push(tones.map(([d, s]) => r.up(d, s)));
  }
  const cost = ps => ps.reduce((t, p) => t + p.acc * p.acc, 0);
  return options.reduce((a, b) => cost(b) < cost(a) ? b : a);
}
export function scale(pc, type, octave = 4) {
  const s = build(pc, octave, SCALES[type].tones), r = s[0];
  return [...s, new Pitch(r.letter, r.acc, r.octave + 1)];
}
export function chord(pc, type, octave = 4, inversion = 0) {
  const c = build(pc, octave, CHORDS[type].tones);
  for (let i = 0; i < Math.min(inversion, c.length - 1); i++) { const p = c.shift(); c.push(new Pitch(p.letter, p.acc, p.octave + 1)); }
  return c;
}
export const chordName = (root, type) => root + (type === "Major" || type === "Minor" || type.length > 4 ? " " + type.toLowerCase() : type.toLowerCase());

const A = "12312345", Z = "54321321", FINGERS = {
  "Major": { 0: [A, Z], 7: [A, Z], 2: [A, Z], 9: [A, Z], 4: [A, Z], 11: [A, "43214321"], 5: ["12341234", Z], 10: ["41231234", "32143213"],
    3: ["31234123", "32143213"], 8: ["34123123", "32143213"], 1: ["23123412", "32143213"], 6: ["23412312", "43213214"] },
  "Natural minor": { 9: [A, Z], 4: [A, Z], 2: [A, Z], 7: [A, Z], 0: [A, Z], 11: [A, "43214321"], 5: ["12341234", Z] },
};
FINGERS["Harmonic minor"] = FINGERS["Natural minor"];
export const fingering = (pc, type, right) => FINGERS[type]?.[pc]?.[right ? 0 : 1].split("").map(Number) ?? null;

/** Names whatever keys are held down. */
export function identify(notes) {
  const s = [...notes].sort((a, b) => a - b);
  if (!s.length) return "";
  const bass = s[0], pcs = new Set(s.map(n => n % 12));
  if (s.length === 1) return Pitch.spell(bass).full;
  if (s.length === 2) {
    const d = s[1] - s[0];
    return d <= 12 ? INTERVALS[d] : INTERVALS[(d - 1) % 12 + 1] + " plus an octave";
  }
  const order = [bass % 12, ...[...pcs].filter(p => p !== bass % 12).sort((a, b) => a - b)];
  for (const root of order) for (const t in CHORDS) {
    const want = new Set(CHORDS[t].tones.map(x => (root + x[1]) % 12));
    if (want.size !== pcs.size || [...want].some(p => !pcs.has(p))) continue;
    const c = chord(root, t), b = c.find(p => p.midi % 12 === bass % 12);
    return chordName(c[0].name, t) + (root === bass % 12 ? "" : " / " + b.name);
  }
  return "";
}
