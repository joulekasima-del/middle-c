// Sorrel, the old witch from The Blank Spellbook. She has her own recorded voice (voice-index.js) and works offline. A phone voice can be picked instead.
import { Pitch, chord, scale } from "./theory.js";
import { aloud } from "./script.js";

/** Written music words, the way a person says them. */
const ORD = { "2nd": "second", "3rd": "third", "4th": "fourth", "5th": "fifth", "6th": "sixth", "7th": "seventh" }, NUM = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
export const spoken = s => s.replace(/♯/g, " sharp").replace(/♭/g, " flat").replace(/♮/g, " natural").replace(/°/g, " diminished")
  .replace(/\b(\d)\/(4|8)\b/g, (_, a, b) => `${a} ${b}`).replace(/½/g, " and a half").replace(/\bCmaj7\b/g, "C major seven").replace(/\b([A-G])m7\b/g, "$1 minor seven").replace(/\b([A-G])7\b/g, "$1 seven")
  .replace(/\s*[–·›+]\s*/g, ", ").replace(/\b\dth|\b2nd|\b3rd/g, x => ORD[x] ?? x).replace(/\b(\d|10)\b/g, x => NUM[x]).replace(/[“”*]/g, "").replace(/\s+/g, " ").trim();
/** One sentence at a time: voices read "That was A. Go left" as if the full stop belonged to the A. */
export const sentences = s => s.match(/[^.?!]+[.?!]*/g)?.map(x => x.trim()).filter(Boolean) ?? [];

// Joke voices that come with Macs and iPhones, and the voices that suit her best.
const SILLY = /^(Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Good News|Jester|Organ|Superstar|Trinoids|Whisper|Wobble|Zarvox|Fred|Junior|Kathy|Ralph|Deranged|Hysterical|Princess|Vicki|Victoria|Bruce|Agnes)\b/;
const LIKED = [/Serena/, /Kate/, /Stephanie/, /Moira/, /Fiona/, /Ava/, /Allison/, /Samantha/, /Karen/, /Tessa/, /UK English Female/];

/** Her own recorded voice: every clip is a small mp3 inside one file, so it is saved for offline use in one go. */
export class Recording {
  constructor() { this.file = null; this.state = "loading"; this.ready = this.load(); }
  async load() {
    try { const { VOICE } = await import("./voice-index.js"); const r = await fetch(VOICE.file); if (!r.ok) throw new Error(r.status); this.data = await r.arrayBuffer(); this.clips = VOICE.clips; this.state = "ready"; } catch { this.state = "failed"; }
  }
  /** Finds the fewest clips that say a line. Returns null when a piece was never recorded. */
  find(line) {
    if (this.clips[line]) return [line];
    const s = sentences(line), out = [];
    for (let i = 0; i < s.length;) { let j = s.length; while (j > i && !this.clips[s.slice(i, j).join(" ")]) j--; if (j === i) return null; out.push(s.slice(i, j).join(" ")); i = j; }
    return out;
  }
  sound(key, ctx) { const [at, size] = this.clips[key]; return ctx.decodeAudioData(this.data.slice(at, at + size)); }
}
export class Teacher {
  constructor(prefs, piano) {
    this.prefs = prefs; this.piano = piano; this.recording = new Recording(); this.playing = []; this.marks = []; this.unsaid = new Set();
    this.text = ""; this.tone = ""; this.talking = false; this.ended = -1e9; this.turn = 0; this.synth = window.speechSynthesis ?? null;
    this.synth?.addEventListener?.("voiceschanged", () => this.onvoices?.());
  }
  /** English voices, best first. Ones that need the internet come last. */
  get voices() {
    const rank = v => (v.localService ? 0 : 1000) + (/enhanced|premium/i.test(v.name + v.voiceURI) ? -50 : 0) + (i => i < 0 ? 40 : i)(LIKED.findIndex(r => r.test(v.name))) + (v.default ? -1 : 0);
    return (this.synth?.getVoices() ?? []).filter(v => /^en/i.test(v.lang) && !SILLY.test(v.name)).sort((a, b) => rank(a) - rank(b));
  }
  get voice() { const l = this.voices; return l.find(v => v.voiceURI === this.prefs.voiceURI && (v.localService || navigator.onLine)) ?? l[0] ?? null; }
  /** Her own voice, unless a phone voice was picked or the recordings couldn't load. */
  get own() { return !this.prefs.voiceURI && this.recording.state !== "failed"; }
  /** True while the microphone would hear her, not the piano. */
  get heard() { return this.talking || performance.now() - this.ended < 350; }

  /** Says something. The bubble follows along, then rests on the last sentence (or on `rest`). `speak` lists the lines to say when they differ from the text. */
  say(text, { tone = "", rest, speak } = {}) {
    this.stop(); this.last = [text, { tone, rest, speak }];
    const parts = sentences(text), end = rest ?? parts.at(-1) ?? "", turn = this.turn, lines = speak ?? [text];
    if (!this.prefs.voice || document.hidden || (!this.own && !this.synth)) return this.show(rest ?? (tone ? text : end), tone);
    this.talking = true; this.show(tone ? text : parts[0], tone); // corrections and praise are short, so they show whole
    const finish = () => { if (turn !== this.turn || !this.talking) return; clearTimeout(this.guard); this.talking = false; this.ended = performance.now(); this.show(end, tone); const f = this.then; this.then = null; f?.(); };
    // Some phones never report the end of a sound, so she can't be left waiting for it.
    const watch = ms => { clearTimeout(this.guard); this.guard = setTimeout(finish, ms); };
    watch(9000); if (this.own) this.playOwn(lines, parts, tone, turn, finish, watch); else this.readAloud(lines, tone, turn, finish, watch);
  }
  async playOwn(lines, parts, tone, turn, finish, watch) {
    this.piano.unlock(); const rec = this.recording, ctx = this.piano.ctx;
    await rec.ready; if (turn !== this.turn) return;
    if (rec.state === "failed") return this.synth ? this.readAloud(lines, tone, turn, finish, watch) : finish();
    const keys = lines.flatMap(l => rec.find(l) ?? (this.unsaid.add(l), []));
    let sounds; try { sounds = await Promise.all(keys.map(k => rec.sound(k, ctx))); } catch { sounds = []; }
    if (turn !== this.turn) return;
    if (!sounds.length) return finish();
    let at = ctx.currentTime + 0.02, wait = 20;
    sounds.forEach((b, i) => {
      const n = ctx.createBufferSource(); n.buffer = b; n.connect(ctx.destination); n.start(at); this.playing.push(n);
      const s = sentences(keys[i]), all = s.join("").length; let gone = 0;
      if (!tone) for (const x of s) { const shown = parts.includes(x) ? x : null; if (shown) this.marks.push(setTimeout(() => this.show(shown, tone), wait + b.duration * 1000 * gone / all)); gone += x.length; }
      at += b.duration + 0.1; wait += b.duration * 1000 + 100;
      if (i === sounds.length - 1) n.onended = finish;
    });
    watch(wait + 1500);
  }
  readAloud(lines, tone, turn, finish, watch) {
    const parts = lines.flatMap(sentences), slow = this.prefs.slow ? 0.78 : 0.95, long = s => 2500 + s.length * 130 / slow;
    watch(long(lines.join(" "))); this.queue = parts.map((p, i) => { // kept, because some browsers forget a voice line nobody holds on to
      const u = new SpeechSynthesisUtterance(spoken(aloud(p))), v = this.voice;
      if (v) { u.voice = v; u.lang = v.lang; } else u.lang = "en-GB";
      u.rate = slow; u.pitch = 1.15;
      u.onstart = () => { if (turn === this.turn) { if (!tone) this.show(p, tone); watch(long(parts.slice(i).join(" "))); } };
      u.onend = u.onerror = () => { if (i === parts.length - 1) finish(); };
      return u;
    });
    for (const u of this.queue) this.synth.speak(u);
  }
  again() { if (this.last) this.say(...this.last); }
  /** Runs f when she has finished, or now if she is quiet. */
  after(f) { if (this.talking) this.then = f; else f(); }
  stop() {
    this.turn++; clearTimeout(this.guard); this.then = null; this.marks.forEach(clearTimeout); this.marks = [];
    for (const n of this.playing) { n.onended = null; try { n.stop(); } catch {} } this.playing = [];
    if (this.talking) { this.talking = false; this.ended = performance.now(); this.synth?.cancel(); this.show(this.text, this.tone); }
  }
  /** Changes the bubble without a word. */
  show(text, tone = "") {
    this.text = text; this.tone = tone;
    for (const el of document.querySelectorAll(".teach")) { el.classList.toggle("talking", this.talking); el.classList.toggle("quiet", !this.prefs.voice); const b = el.querySelector(".says"); if (b && !b.dataset.fixed) { b.textContent = text; b.className = "says " + tone; } }
  }
  html(fixed = "") {
    const esc = s => s.replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
    return `<div class="teach ${this.talking ? "talking" : ""} ${this.prefs.voice ? "" : "quiet"}"><button class="sorrel" data-do="sorrel" aria-label="Sorrel, your teacher. Tap to hear that again"><i></i></button><div class="says ${fixed ? "" : this.tone}" role="status" ${fixed ? 'data-fixed="1"' : ""}>${esc(fixed || this.text)}</div></div>`;
  }
}

// ---------- Her check: short questions from the lessons already finished ----------
const pick = a => a[Math.floor(Math.random() * a.length)], P = s => Pitch.parse(s), pc = p => p.midi % 12;
const one = (say, p, more) => ({ say, show: say, steps: [[pc(p)]], names: [p.name], keys: [p], ...more });
const all = (say, ps, more) => ({ say, show: say, steps: [ps.map(pc)], names: [ps.map(p => p.name).join(" + ")], keys: ps, ...more });
const run = (say, ps, more) => ({ say, show: say, steps: ps.map(p => [pc(p)]), names: ps.map(p => p.name), keys: ps, ...more });
const readable = (ns, clef) => () => { const p = P(pick(ns.split(" "))); return one("Read this note, and play it.", p, { staff: p, clef, id: p.full }); };
export const BANK = {
  keyboard: () => one("Find any C.", P("C4")),
  touch: () => { const [a, b] = pick([["C4", "G4"], ["C4", "E4"], ["E4", "G4"]]).map(P); return all(`Play ${a.name} and ${b.name} together.`, [a, b]); },
  alphabet: () => { const p = P(pick(["D4", "E4", "F4", "G4", "A4", "B4"])); return one(`Play the note ${p.name}.`, p); },
  hands: () => { const n = 1 + Math.floor(Math.random() * 5), r = Math.random() < 0.5; return one(`${r ? "Right" : "Left"} hand, C position. Play finger ${n}.`, P("CDEFG"[r ? n - 1 : 5 - n] + "4")); },
  "first-tune": () => run("Play the first three notes of Hot Cross Buns.", ["E4", "D4", "C4"].map(P)),
  treble: readable("C4 D4 E4 F4 G4 A4 B4 C5 D5 E5 F5", "treble"),
  bass: readable("G2 A2 B2 C3 D3 E3 F3 G3 A3", "bass"),
  accidentals: () => { const p = P(pick(["F#4", "C#4", "G#4", "Bb4", "Eb4", "Ab4"])); return one(`Play the note ${p.name}.`, p); },
  steps: () => { const [a, d, s] = pick([["C4", 1, 2], ["D4", 1, 2], ["E4", 1, 2], ["E4", 1, 1], ["B4", 1, 1], ["G4", 1, 2], ["A4", 1, 2], ["B4", 1, 2]]), p = P(a); return one(`Play the note one ${s === 2 ? "whole" : "half"} step above ${p.name}.`, p.up(d, s)); },
  major: () => { const r = pick([0, 2, 5, 7]), s = scale(r, "Major"); return run(`Play the ${s[0].name} major scale, going up.`, s); },
  keys: () => { const [k, n, w] = pick([["G", "F#4", "sharp"], ["F", "Bb4", "flat"]]); return one(`Which note is ${w} in ${k} major? Play it.`, P(n)); },
  minor: () => { const t = pick(["Natural minor", "Harmonic minor"]); return run(`Play the A ${t.toLowerCase()} scale, going up.`, scale(9, t, 4)); },
  intervals: () => { const r = P(pick(["C4", "D4", "F4", "G4", "A4"])), [n, d, s] = pick([["major 3rd", 2, 4], ["minor 3rd", 2, 3], ["perfect 4th", 3, 5], ["perfect 5th", 4, 7]]); return one(`Play the note a ${n} above ${r.name}.`, r.up(d, s)); },
  triads: () => { const [r, t] = pick([[0, "Major"], [5, "Major"], [7, "Major"], [9, "Minor"], [2, "Minor"], [4, "Minor"], [0, "Minor"]]), c = chord(r, t); return all(`Play the chord of ${c[0].name} ${t.toLowerCase()}.`, c); },
  sevenths: () => { const [r, t, n] = pick([[7, "Dominant 7th", "G7"], [0, "Dominant 7th", "C7"], [0, "Major 7th", "Cmaj7"], [0, "Minor 7th", "Cm7"]]); return all(`Play the chord ${n}.`, chord(r, t)); },
  diatonic: () => { const [n, r, t] = pick([["one", 0, "Major"], ["four", 5, "Major"], ["five", 7, "Major"], ["six", 9, "Minor"]]); return all(`In C major, play chord ${n}.`, chord(r, t)); },
};
/** Eight questions: two from whatever went wrong last time, the rest from all finished lessons. */
export function makeCheck(done, weak = [], size = 8) {
  const ids = Object.keys(BANK).filter(k => done.includes(k)); if (!ids.length) ids.push("keyboard", "alphabet");
  if (ids.length < 3 && !ids.includes("alphabet")) ids.push("alphabet");
  const sore = weak.filter(w => ids.includes(w)), out = [], key = q => q.say + (q.id ?? ""), used = new Map();
  for (let guard = 0; out.length < size && guard < 400; guard++) {
    // The least used lessons come first, so the check covers as much as it can.
    const least = Math.min(...ids.map(i => used.get(i) ?? 0)), id = out.length < 2 && sore.length && guard < 20 ? pick(sore) : pick(ids.filter(i => (used.get(i) ?? 0) <= least + (guard > 200 ? 9 : 0)));
    const q = BANK[id](); used.set(id, (used.get(id) ?? 0) + 1);
    if (out.some(o => key(o) === key(q)) && guard < 200) continue;
    if (out.length && key(out.at(-1)) === key(q)) continue;
    out.push({ ...q, lesson: id });
  }
  return out;
}
/** Marks the answers. Pure rules, no screen. */
export class Check {
  constructor(qs) { this.qs = qs; this.at = 0; this.right = 0; this.missed = []; this.begin(); }
  begin() { this.step = 0; this.slips = 0; this.got = new Set(); this.solved = false; }
  get q() { return this.qs[this.at]; }
  get over() { return this.at >= this.qs.length; }
  /** Returns "right", "part", "wrong" or null. `held` is what's down now; `single` is true when only one note at a time can be heard. */
  press(n, held, single) {
    if (this.over || this.solved) return null;
    const want = this.q.steps[this.step], p = n % 12;
    if (!want.includes(p)) { if (!this.slips++) this.miss(); return "wrong"; }
    this.got.add(p);
    const have = single ? this.got : new Set([...held].map(x => x % 12));
    if (!want.every(x => have.has(x))) return "part";
    this.got = new Set();
    if (++this.step < this.q.steps.length) return "part";
    this.solved = true; if (!this.slips) this.right++;
    return "right";
  }
  miss() { this.missed.push(this.q.lesson); }
  giveUp() { if (!this.slips++) this.miss(); }
  next() { this.at++; this.begin(); return !this.over; }
  get worst() { const c = {}; for (const m of this.missed) c[m] = (c[m] ?? 0) + 1; return Object.keys(c).sort((a, b) => c[b] - c[a])[0] ?? null; }
}
