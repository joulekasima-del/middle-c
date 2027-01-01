import { Pitch, INTERVALS, SCALES, CHORDS, ROOTS, chord, scale, chordName, fingering, identify } from "./theory.js";
import { readMIDI, revive } from "./music.js";
import { units, lessons } from "./lessons.js";
import { songs } from "./songs.js";
import { Piano } from "./audio.js";
import { Mic } from "./mic.js";
import { Practice, advice } from "./practice.js";
import { Drill, DRILLS } from "./drills.js";
import { drawStaff, drawScore, drawFalling } from "./staff.js";
import { Keyboard, fit } from "./keyboard.js";
import { Teacher, Check, makeCheck } from "./teacher.js";
import { SCRIPT, PRAISE, SAY, STARS, wasNote, goLeft, goRight, lookFor, catching, score, lastScore, lookAgain } from "./script.js";

const $ = s => document.querySelector(s), view = $("#view"), tabs = $("#tabs"), sheet = $("#sheet"), shade = $("#shade");
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const rich = s => esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\*(.+?)\*/g, "<i>$1</i>").split("\n\n").map(p => `<p>${p.replace(/\n/g, "<br>")}</p>`).join("");
const icon = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const I = {
  learn: icon('<path d="M12 6c-2-1.6-5-2-8-2v14c3 0 6 .4 8 2 2-1.6 5-2 8-2V4c-3 0-6 .4-8 2zM12 6v14"/>'), songs: icon('<circle cx="7" cy="18" r="3"/><circle cx="18" cy="16" r="3"/><path d="M10 18V6l11-2v12"/>'),
  drills: icon('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/><path d="M12 12h0"/>'), explore: icon('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 20v-7M15 20v-7M7.5 4v9h3V4M13.500 4v9h3V4"/>'),
  more: icon('<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>'), back: icon('<path d="M15 5l-7 7 7 7"/>'), check: icon('<path d="M5 13l4 4L19 7"/>'),
  play: icon('<path fill="currentColor" d="M7 4.500v15l12-7.500z"/>'), pause: icon('<path stroke-width="4" d="M8 6v12M16 6v12"/>'), start: icon('<path d="M6 5v14"/><path fill="currentColor" d="M19 5v14L9 12z"/>'),
  hush: icon('<path d="M4 9.500v5h4l5 4v-13l-5 4zM17 9.500l5 5M22 9.500l-5 5"/>'), sound: icon('<path d="M4 9.500v5h4l5 4v-13l-5 4zM16.500 9a4 4 0 010 6M19 6.500a8 8 0 010 11"/>'), swap: icon('<path d="M4 8h14l-4-4M20 16H6l4 4"/>'), left: icon('<path d="M14 6l-6 6 6 6"/>'), right: icon('<path d="M10 6l6 6-6 6"/>'),
};

// ---------- What is remembered ----------
const load = (k, d) => { try { return { ...d, ...JSON.parse(localStorage.getItem(k)) }; } catch { return d; } };
const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const progress = load("progress", { lessons: [], stars: {}, misses: {}, seconds: {}, check: null });
const prefs = load("prefs", { names: true, volume: 0.8, echo: true, view: "score", tab: "learn", hideInstall: false, voice: true, voiceURI: "", slow: false });
let imported = Object.values(load("songs", {})).map(revive);
const save = () => store("progress", progress), savePrefs = () => store("prefs", prefs);
const today = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, "0")).join("-"); };
let lastNote = 0;
function played() { // counts time between notes, ignoring breaks longer than ten seconds
  const now = Date.now(), gap = (now - lastNote) / 1000; lastNote = now;
  if (gap < 10) { progress.seconds[today()] = (progress.seconds[today()] ?? 0) + gap; save(); }
}

// ---------- Notes in and out ----------
const piano = new Piano(); piano.setVolume(prefs.volume);
const teacher = new Teacher(prefs, piano);
const held = new Set(), auto = new Map();
let screen = null, lastAuto = 0, demoTimers = [];
const kb = new Keyboard($("#piano"), (n, on) => note(n, on, "touch")); kb.names = prefs.names;
const wide = () => innerWidth > innerHeight;

function note(n, on, source, velocity = 0.75) {
  if (source === "mic" && on && (auto.size || teacher.heard || performance.now() - lastAuto < 500)) return; // that was the app itself
  if (on) teacher.stop(); // she stops talking when you play
  if (on) {
    held.add(n);
    if (source !== "mic" && (source !== "midi" || prefs.echo)) piano.on(n, velocity);
    played(); screen?.press?.(n);
  } else { if (!held.delete(n)) return; if (!auto.has(n)) piano.off(n); screen?.release?.(n); }
  kb.paint(held, auto);
}
function autoOn(n, hand = "right", loud = true) { lastAuto = performance.now(); auto.set(n, hand); piano.on(n, loud ? 0.7 : 0.5); kb.paint(held, auto); }
function autoOff(n) { if (auto.delete(n)) { lastAuto = performance.now(); if (!held.has(n)) piano.off(n); kb.paint(held, auto); } }
function stopAuto() { demoTimers.forEach(clearTimeout); demoTimers = []; [...auto.keys()].forEach(autoOff); }
function demo(steps, beat = 0.55) {
  stopAuto(); teacher.stop(); piano.unlock();
  steps.forEach((s, i) => demoTimers.push(setTimeout(() => s.forEach(n => autoOn(n)), i * beat * 1000 + 40), setTimeout(() => s.forEach(autoOff), (i + 0.9) * beat * 1000 + 40)));
}
for (const t of ["touchend", "pointerup", "click", "keydown"]) addEventListener(t, () => piano.unlock(), { capture: true, passive: true });
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { teacher.stop(); kb.lift(); stopAuto(); screen?.hidden?.(); if (mic.on) { mic.stop(); piano.session("playback"); } } else { piano.ctx && piano.unlock(); awake(); if (screen?.name === "more") screen.draw(); }
});
const mic = new Mic((n, on) => note(n, on, "mic"));

let midiAccess = null, midiNames = [];
async function connectMIDI() {
  try { midiAccess = await navigator.requestMIDIAccess(); } catch { return "No permission to use MIDI. You can allow it in the browser's settings for this app."; }
  const hook = () => {
    midiNames = [...midiAccess.inputs.values()].map(i => {
      i.onmidimessage = e => { const [s, n, v] = e.data, k = s & 0xf0; if (k === 0x90 && v) note(n, true, "midi", 0.2 + 0.8 * v / 127); else if (k === 0x80 || k === 0x90) note(n, false, "midi"); };
      return i.name;
    });
    if (screen?.name === "more") screen.draw();
  };
  midiAccess.onstatechange = hook; hook();
}
let lock = null;
async function awake() { try { if (screen?.piano && !document.hidden && (!lock || lock.released)) lock = await navigator.wakeLock?.request("screen"); else if (!screen?.piano) { await lock?.release(); lock = null; } } catch {} }

// ---------- Moving between screens ----------
const TABS = { learn: "Learn", songs: "Songs", drills: "Drills", explore: "Explore", more: "More" };
function show(s) {
  closeSheet(); screen?.close?.(); teacher.stop(); stopAuto(); kb.lift();
  screen = s; kb.hints = new Map();
  $("#piano").hidden = !s.piano; tabs.hidden = !s.tab;
  tabs.innerHTML = Object.entries(TABS).map(([k, v]) => `<button data-do="tab" data-v="${k}" ${s.tab === k ? 'aria-current="page"' : ""}>${I[k]}${v}</button>`).join("");
  s.opened?.(); s.draw(); layout(); awake();
}
function open(s) { history.pushState({ deep: true }, ""); show(s); }
function tab(k) { prefs.tab = k; savePrefs(); show({ learn: Learn, songs: Songs, drills: Drills, explore: Explore, more: More }[k]()); }
addEventListener("popstate", () => { if (!sheet.hidden) closeSheet(); tab(prefs.tab); });
const goBack = () => history.state?.deep ? history.back() : tab(prefs.tab);
function layout() { if (screen?.piano) { const [lo, hi] = screen.range(); kb.range(lo, hi); } screen?.paint?.(); }
new ResizeObserver(() => layout()).observe(document.body);
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => setTimeout(layout));

let sheetDraw = null;
function openSheet(draw) { sheetDraw = draw; sheet.innerHTML = draw(); sheet.hidden = shade.hidden = false; }
function closeSheet() { sheet.hidden = shade.hidden = true; sheetDraw = null; }
shade.onclick = closeSheet;

const act = (el, e) => { const f = screen?.on?.[el.dataset.do] ?? common[el.dataset.do]; f?.(el.dataset.v ?? (el.type === "checkbox" ? el.checked : el.value), el, e); };
const speaker = () => `<button class="icon" data-do="hush" aria-label="Sorrel's voice" aria-pressed="${prefs.voice}">${prefs.voice ? I.sound : I.hush}</button>`;
function setVoice(on) { teacher.stop(); prefs.voice = on; savePrefs(); teacher.show(teacher.text, teacher.tone); if (on) teacher.again(); }
const common = { sorrel: () => teacher.again(), hush: (v, el) => { setVoice(!prefs.voice); el.innerHTML = prefs.voice ? I.sound : I.hush; el.setAttribute("aria-pressed", prefs.voice); }, tab, back: goBack, closeSheet, install: () => installPrompt?.prompt(), hideInstall: () => { prefs.hideInstall = true; savePrefs(); screen.draw(); } };
document.addEventListener("click", e => { const b = e.target.closest("button[data-do]"); if (b) act(b, e); });
document.addEventListener("input", e => { if (e.target.dataset?.do && e.target.type !== "file") act(e.target, e); });
document.addEventListener("keydown", e => { if (e.key === "Escape" && !sheet.hidden) closeSheet(); });
const seg = (name, options, value) => `<div class="seg">${Object.entries(options).map(([k, v]) => `<button data-do="${name}" data-v="${k}" aria-pressed="${String(value) === k}">${v}</button>`).join("")}</div>`;
const pickList = (name, options, value, label) => `<select data-do="${name}" aria-label="${label}">${options.map(([k, v]) => `<option value="${k}" ${String(k) === String(value) ? "selected" : ""}>${v}</option>`).join("")}</select>`;
const toggle = (name, label, on) => `<div class="set"><label for="t-${name}">${label}</label><input type="checkbox" id="t-${name}" data-do="${name}" ${on ? "checked" : ""}></div>`;
const stars = n => `<span class="stars" aria-label="${n} of 3 stars">${"★".repeat(n)}<i>${"★".repeat(3 - n)}</i></span>`;
const head = (title, sub, extra = "") => `<header><button class="icon" data-do="back" aria-label="Back">${I.back}</button><div class="t"><b>${esc(title)}</b><span>${esc(sub)}</span></div>${extra}</header>`;

// ---------- Learn ----------
function Learn() {
  return { name: "learn", tab: "learn", on: { lesson: id => open(Lesson(lessons.find(l => l.id === id))), check: () => open(CheckScreen()) },
    draw() {
      const next = lessons.find(l => !progress.lessons.includes(l.id)), mins = Math.floor((progress.seconds[today()] ?? 0) / 60);
      teacher.last = [greeting(next), {}]; teacher.show(greeting(next));
      view.innerHTML = `<div class="scroll"><h1>Learn</h1><p class="sub small">${progress.lessons.length} of ${lessons.length} lessons done${mins ? ` · ${mins} min played today` : ""}</p>${installCard()}
        <div class="next">${teacher.html()}${next ? `<h3>${next.title}</h3><button class="btn main" data-do="lesson" data-v="${next.id}">${progress.lessons.length ? "Continue" : "Begin"}</button>` : ""}
          ${progress.lessons.length ? `<button class="btn ${next ? "" : "main"}" data-do="check" style="margin-top:${next ? 4 : 12}px">Check me</button>` : ""}</div>
        ${units.map((u, i) => `<h2>${u}</h2><div class="list">${lessons.filter(l => l.unit === i).map(l => { const d = progress.lessons.includes(l.id); return `<button class="row" data-do="lesson" data-v="${l.id}"><div><b>${l.title}</b></div><i class="tick ${d ? "done" : ""}" ${d ? 'role="img" aria-label="Done"' : ""}>${d ? I.check : ""}</i></button>`; }).join("")}</div>`).join("")}</div>`;
    } };
}
/** What she says on the first screen, from how things have been going. */
function greeting(next) {
  const c = progress.check, hard = Object.entries(progress.misses).sort((a, b) => b[1] - a[1])[0];
  if (!progress.lessons.length) return SAY.first;
  if (c?.weak?.length) { const l = lessons.find(x => x.id === c.weak[0]); return `${lastScore(c.right)} ${lookAgain(l.title)}`; }
  if (hard?.[1] >= 3) return `${catching(hard[0].replace(/-?\d+$/, ""))} ${SAY.reading}`;
  return next ? SAY.welcome : SAY.allDone;
}
/** "That was D. Go left to C." Which way to go is what a beginner needs. */
function correction(n, want, fifths, any, showing) {
  const was = Pitch.spell(n, fifths).name, near = want.reduce((a, b) => Math.abs(b - n) < Math.abs(a - n) ? b : a), name = Pitch.spell(near, fifths).name;
  const far = near % 12 === n % 12 ? `${SAY.octave} ${near < n ? SAY.left : SAY.right}` : `${wasNote(was)} ${any ? lookFor(name) : (near < n ? goLeft : goRight)(name)}`;
  return far + (showing ? " " + SAY.blue : "");
}
function Lesson(l) {
  let at = 0, step = 0, wrong = 0, slips = 0, done = false, tried = new Set(), timer, nudge;
  const page = () => l.pages[at], task = () => page().task, playing = () => task()?.kind === "play" && !done;
  const tell = () => { const t = task(); teacher.say(SCRIPT[l.id][at] + (t?.kind === "quiz" ? " " + t.q : ""), { speak: [SCRIPT[l.id][at], ...(t?.kind === "quiz" ? [t.q] : [])] }); clearTimeout(nudge); if (t?.kind === "play") nudge = setTimeout(() => { if (playing() && !step && !wrong && !teacher.talking && !auto.size) teacher.say(SAY.nudge); }, 30000); };
  const go = n => { clearTimeout(timer); stopAuto(); at = n; step = wrong = slips = 0; tried = new Set(); done = !task(); tell(); s.draw(); layout(); };
  const s = { name: "lesson", piano: true,
    range() {
      const p = page(), ns = [...p.keys.map(k => k.midi), ...p.staff.flat().map(x => x.midi), ...(task()?.steps?.flat() ?? [])];
      return task()?.any ? fit([60, 83], wide()) : fit(ns, wide());
    },
    draw() {
      const p = page(), t = task(), last = at === l.pages.length - 1;
      view.innerHTML = `${head(l.title, `Step ${at + 1} of ${l.pages.length}`, speaker())}<div class="dots">${l.pages.map((_, i) => `<i class="${i <= at ? "on" : ""}"></i>`).join("")}</div>
        <div class="lesson"><div class="words"><h3>${p.title}</h3>${rich(p.text)}
          ${t?.kind === "quiz" ? `<p><b>${esc(t.q)}</b></p><div class="options">${t.options.map((o, i) => `<button class="btn ${tried.has(i) ? (i === t.answer ? "right" : "wrong") : ""}" data-do="answer" data-v="${i}">${esc(o)}</button>`).join("")}</div>` : ""}</div>
        <div class="side">${p.staff.length ? `<div class="staffbox"><canvas id="staff" style="height:${p.clef === "grand" ? 190 : 118}px"></canvas></div>` : ""}
        <div class="foot">${teacher.html()}<div class="btns">${at ? `<button class="btn" data-do="prev" style="flex:.6">Back</button>` : ""}
          ${t?.kind === "play" ? `<button class="btn" data-do="hear">Hear it</button>` : ""}<button class="btn ${done ? "main" : ""}" data-do="next">${done ? (last ? "Finish" : "Next") : "Skip"}</button></div></div></div></div>`;
      s.paint();
    },
    paint() {
      const p = page(), c = $("#staff"), h = new Map(), now = playing() ? task().steps[step] : [];
      if (c) drawStaff(c, { columns: p.staff, clef: p.clef, fifths: p.fifths, current: playing() ? step : null, done: task()?.kind === "play" ? (done ? 99 : step) : 0, sp: Math.min(10, c.clientHeight / (p.clef === "grand" ? 19 : 11.8)) });
      for (const k of p.keys) h.set(k.midi, { label: k.label, color: "soft" });
      // Reading pages only show the key once you've had a couple of tries.
      if (playing() && !task().any && (p.keys.length || slips >= 2)) for (const n of now) h.set(n, { label: h.get(n)?.label ?? Pitch.spell(n, p.fifths).name, color: held.has(n) ? "good" : "right" });
      else if (slips >= 2 && playing()) for (const n of now) h.set(n, { label: Pitch.spell(n).name, color: "right" });
      kb.show(h);
    },
    press(n) {
      if (!playing()) return;
      const t = task(), want = t.steps[step], same = w => t.any ? w % 12 === n % 12 : w === n, showing = () => slips >= 2 || page().keys.length > 0 && !t.any;
      if (!want.some(same)) { wrong++; slips++; teacher.say(correction(n, want.filter(w => !held.has(w)).length ? want.filter(w => !held.has(w)) : want, page().fifths, t.any, slips >= 2 && showing()), { tone: "bad" }); return s.paint(); }
      if (want.every(w => t.any ? [...held].some(h => h % 12 === w % 12) : held.has(w))) {
        step++; slips = 0;
        if (step === t.steps.length) { done = true; teacher.say(wrong ? PRAISE.done() : PRAISE.clean(), { tone: "good" }); timer = setTimeout(() => s.draw(), 150); } else teacher.show(`${step} of ${t.steps.length}`);
      } else teacher.show("Hold it, and add the rest.");
      s.paint();
    },
    release() { if (playing()) s.paint(); },
    on: {
      hear: () => demo(task().steps, task().steps[0].length > 1 ? 0.9 : 0.5), prev: () => go(at - 1),
      answer(v) { const t = task(), i = +v; if (done) return; tried.add(i); done = i === t.answer; teacher.say(done ? "Yes! " + t.why : SAY.notThat, { speak: done ? ["Yes, that's right!", t.why] : null, tone: done ? "good" : "bad", rest: done ? t.why : undefined }); s.draw(); },
      next() {
        if (at < l.pages.length - 1) return go(at + 1);
        if (!progress.lessons.includes(l.id)) { progress.lessons.push(l.id); save(); navigator.storage?.persist?.(); }
        goBack();
      } },
    close() { clearTimeout(timer); clearTimeout(nudge); } };
  done = !task(); s.opened = tell;
  return s;
}

// ---------- Sorrel's check ----------
function CheckScreen() {
  const weakOf = c => [...new Set(c.missed)];
  let c = null, timer, showing = false, mine = false; // mine: this screen turned the microphone on
  const ask = (before = "") => { showing = false; teacher.say(before + c.q.say, { rest: c.q.show }); s.draw(); };
  const start = () => { c = new Check(makeCheck(progress.lessons, progress.check?.weak)); ask(SAY.listen + " "); };
  const forward = () => { clearTimeout(timer); if (c.next()) ask(); else finish(); };
  function finish() {
    const n = c.right, t = c.qs.length, w = lessons.find(l => l.id === c.worst);
    progress.check = { right: n, total: t, weak: weakOf(c), day: today() }; save();
    teacher.say(score(n) + " " + (n === t ? SAY.noSlip : `${n >= t * 0.7 ? SAY.goodWork : SAY.noHarm} ${lookAgain(w.title)}`), { tone: n === t ? "good" : "", rest: n === t ? SAY.noSlip : lookAgain(w.title) });
    s.draw();
  }
  const s = { name: "check", piano: true, get check() { return c; },
    range: () => fit([60, 83], wide()),
    opened() { c = null; teacher.say(SAY.ready); },
    draw() {
      let body;
      if (!c) body = `<div class="tools col"><button class="btn main" data-do="here">Play on the screen</button><button class="btn" data-do="real">${mic.on ? "Play my piano (listening)" : "Play my piano, by microphone"}</button></div>`;
      else if (c.over) { const w = c.worst; body = `<div class="big">${c.right} of ${c.qs.length}</div><div class="tools">${w ? `<button class="btn main" data-do="review" data-v="${w}">Review the lesson</button>` : ""}<button class="btn ${w ? "" : "main"}" data-do="here">Check me again</button></div>`; }
      else body = `${c.q.staff ? `<canvas id="staff" style="height:130px"></canvas>` : ""}<div class="ask">${esc(c.q.show)}</div><div class="tools"><button class="btn" data-do="sayAgain">Say it again</button><button class="btn" data-do="reveal">Show me</button><button class="btn" data-do="skip">Skip</button></div>`;
      view.innerHTML = `${head("Check me", c && !c.over ? `Question ${c.at + 1} of ${c.qs.length}${mic.on ? " · listening to your piano" : ""}` : "", speaker())}<div class="drill check">${body}${teacher.html()}</div>`;
      s.paint();
    },
    paint() {
      const h = new Map(), q = c && !c.over ? c.q : null, el = $("#staff");
      if (q && el) drawStaff(el, { columns: [[q.staff]], clef: q.clef, done: c.solved ? 1 : 0, sp: 9.5 });
      if (q && (showing || c.solved)) { const now = c.solved ? q.steps.flat() : q.steps[c.step]; for (const p of q.keys) if (now.includes(p.midi % 12)) { let m = p.midi; while (m < 60) m += 12; h.set(m, { label: p.name, color: c.solved ? "good" : "right" }); } }
      kb.show(h);
    },
    press(n) {
      if (!c || c.over) return;
      const r = c.press(n, held, mic.on);
      if (r === "wrong") { if (c.slips >= 2) showing = true; teacher.say(`${wasNote(Pitch.spell(n).name)} ${showing ? SAY.playBlue : SAY.again}`, { tone: "bad" }); }
      if (r === "right") { teacher.say(PRAISE.yes(), { tone: "good" }); teacher.after(() => { timer = setTimeout(forward, 500); }); }
      if (r === "part" && c.q.steps.length > 1) teacher.show(`${c.step} of ${c.q.steps.length}`); else if (r === "part") teacher.show("Yes. Now the rest.");
      s.paint();
    },
    hidden() { clearTimeout(timer); if (c?.solved) timer = setTimeout(forward, 300); },
    on: { here: () => { if (mic.on) stopMic(); start(); }, sayAgain: () => teacher.say(c.q.say, { rest: c.q.show }), reveal() { c.giveUp(); showing = true; teacher.say(SAY.here); s.paint(); },
      skip() { if (!c.solved) { c.giveUp(); forward(); } }, review: id => { history.replaceState({ deep: true }, ""); show(Lesson(lessons.find(l => l.id === id))); },
      async real() { const was = mic.on, problem = was ? "" : await startMic(); mine = !was && mic.on; if (screen !== s) { if (mine) stopMic(); return; } if (problem) teacher.say(problem, { tone: "bad" }); else start(); } },
    close() { clearTimeout(timer); if (mine && mic.on) stopMic(); } };
  return s;
}
async function startMic() {
  try { piano.unlock(); piano.session("play-and-record"); await mic.start(piano.ctx); return ""; }
  catch (e) { piano.session("playback"); return e.name === "NotAllowedError" ? SAY.micOff : SAY.micFailed; }
}
function stopMic() { mic.stop(); piano.session("playback"); }

// ---------- Songs ----------
function Songs() {
  let error = "";
  const s = { name: "songs", tab: "songs",
    draw() {
      const group = (t, list) => list.length ? `<h2>${t}</h2><div class="list">${list.map(x => `<button class="row" data-do="song" data-v="${esc(x.id)}"><div><b>${esc(x.title)}</b><span>${esc(x.composer)}</span></div>${stars(progress.stars[x.id] ?? 0)}</button>`).join("")}</div>` : "";
      view.innerHTML = `<div class="scroll"><h1>Songs</h1><p class="sub small">Stars come from playing a whole song In time.</p>
        ${group("First songs", songs.filter(x => x.level === 1))}${group("Next step", songs.filter(x => x.level === 2))}${group("A real challenge", songs.filter(x => x.level === 3))}${group("Your songs", imported)}
        <h2>Add your own</h2><button class="btn" data-do="pick" style="width:100%">Open a MIDI file</button><input type="file" id="file" accept=".mid,.midi,audio/midi,audio/x-midi" hidden>
        <p class="small ${error ? "" : "dim"}" style="margin-top:8px;${error ? "color:var(--bad)" : ""}" role="status">${esc(error || "The song is saved on this phone, so it works offline too.")}</p></div>`;
      $("#file").onchange = async e => {
        const f = e.target.files[0]; if (!f) return;
        error = "";
        try {
          const x = readMIDI(await f.arrayBuffer(), f.name), all = [...imported.filter(y => y.id !== x.id), x];
          if (!store("songs", Object.fromEntries(all.map(y => [y.id, y])))) throw new Error("There isn't enough room to save this song. Remove one of your songs first.");
          imported = all;
        } catch (err) { error = err instanceof RangeError ? `“${f.name}” is damaged or incomplete.` : err.message; }
        s.draw(); if (error) $(".scroll").scrollTop = 1e6;
      };
    },
    on: { song: id => open(SongScreen([...songs, ...imported].find(x => x.id === id))), pick: () => $("#file").click() } };
  return s;
}
function SongScreen(song) {
  let raf = 0, last = 0;
  const host = { autoOn, autoOff, stopAuto, click: a => piano.click(a), lag: () => piano.lag, changed: () => { if (s.p && $("#score")) s.refresh(); },
    record(id, n) { if (n > (progress.stars[id] ?? 0)) { progress.stars[id] = n; save(); } } };
  const both = song.hasLeft && song.hasRight, whole = () => s.p.firstBar === 1 && s.p.lastBar === song.barCount;
  let told = null;
  const s = { name: "song", piano: true,
    opened() { teacher.say(song.tip || SAY.ownSong); },
    range() { const p = s.p, ns = song.notes.filter(n => p.inRange(n) && (p.mode === "listen" || p.mine(n) )).map(n => n.midi); return fit(ns, wide()); },
    draw() {
      view.innerHTML = `<div class="song" data-view="${prefs.view}">${head(song.title, song.composer, `<div class="modes wideonly">${seg("mode", MODES, s.p.mode)}</div><div class="bar wideonly" id="bar2"></div>
          <button class="icon wideonly" data-do="view" aria-label="Switch between notes and falling view">${I.swap}</button><button class="icon" data-do="options" aria-label="Practice options">${I.more}</button>`)}
        <canvas id="score" class="${song.hasLeft ? "two" : ""}" aria-label="Written music"></canvas><div id="stage"><canvas id="falling" aria-hidden="true"></canvas><div class="pill" role="status"></div><div id="result"></div></div>
        <div class="bar" id="bar"></div><div class="modes" id="modes"></div></div>`;
      s.refresh();
    },
    refresh() {
      const p = s.p, r = p.result, ctl = `<button class="btn" data-do="rewind" aria-label="Back to the start">${I.start}</button><button class="btn main" data-do="play" aria-label="${p.running ? "Pause" : "Play"}">${p.running ? I.pause : I.play}</button>`;
      const state = [p.mode, p.running, p.hands].join();
      if (s.shown !== state || !$("#bar").innerHTML) {
        s.shown = state;
        $("#bar").innerHTML = ctl + (both ? seg("hands", HANDS, p.mode === "listen" ? "" : p.hands) : ""); $("#bar2").innerHTML = ctl;
        document.querySelectorAll(".modes").forEach(m => m.innerHTML = seg("mode", MODES, p.mode));
        layout();
      }
      const text = r ? "" : p.feedback || (p.running ? "" : p.mode === "wait" ? song.tip || "Play the highlighted key to begin." : p.mode === "listen" ? "Press play to hear it." : "Press play. You get one bar of clicks first.");
      const pill = $(".pill"); pill.hidden = !text; pill.innerHTML = `<i class="face"></i><span>${esc(text)}</span>`;
      if (r && told !== r) { told = r; teacher.say((r.mode === "tempo" ? STARS[r.stars] + " " : "") + advice(r) + (r.bar ? " " + SAY.hardBar : "")); }
      $("#result").innerHTML = r ? `<div class="result">${r.mode === "tempo" ? `<h3>${stars(r.stars)} ${Math.round(r.accuracy * 100)}% · ${r.hit} of ${r.total}</h3>` : `<h3>${r.wrong ? `${r.wrong} wrong ${r.wrong === 1 ? "note" : "notes"}` : "You played it all the way through"}</h3>`}<div class="teach"><button class="sorrel" data-do="sorrel" aria-label="Sorrel. Tap to hear that again"><i></i></button><div class="says" data-fixed="1">${advice(r)}</div></div><div class="btns" style="margin-top:4px">${r.bar ? `<button class="btn full" data-do="hardBar" data-v="${r.bar}">Practise bar ${r.bar} alone</button>` : whole() ? "" : `<button class="btn full" data-do="whole">Back to the whole song</button>`}<button class="btn" data-do="rewind">Done</button><button class="btn main" data-do="again">Play again</button></div></div>` : "";
      s.hints(); s.paint();
    },
    hints() { kb.show(new Map(s.p.wanted.map(n => [n.midi, { label: n.finger ?? n.pitch.name, color: n.hand }]))); },
    paint() { if (!$("#score")) return; if ($("#score").clientHeight) drawScore($("#score"), s.p); if ($("#falling").clientHeight) drawFalling($("#falling"), s.p, kb.layout); },
    press(n) { const w = s.p.wrong; s.p.press(n); if (s.p.mode === "wait" && s.p.wrong > w && !s.p.result) { teacher.say(s.p.feedback, { tone: "bad", speak: [s.p.aloud] }); } }, hidden() { s.p.pause(); },
    on: {
      hardBar: v => { teacher.stop(); s.p.set({ mode: "wait", firstBar: +v, lastBar: +v }); layout(); }, whole: () => { teacher.stop(); s.p.set({ firstBar: 1, lastBar: song.barCount }); layout(); },
      play: () => { teacher.stop(); s.p.toggle(); }, rewind: () => s.p.rewind(), again: () => { teacher.stop(); s.p.rewind(); if (s.p.mode !== "wait") s.p.play(); }, mode: v => { s.p.set({ mode: v }); layout(); }, hands: v => { s.p.set(s.p.mode === "listen" ? { mode: "wait", hands: v } : { hands: v }); layout(); if (sheetDraw) sheet.innerHTML = sheetDraw(); },
      view() { prefs.view = prefs.view === "score" ? "falling" : "score"; savePrefs(); $(".song").dataset.view = prefs.view; layout(); },
      speed(v) { s.p.set({ speed: v / 100 }); $("#bpm").textContent = Math.round(song.bpm * s.p.speed) + " bpm"; }, metronome: v => s.p.set({ metronome: v }), loop: v => s.p.set({ loop: v }),
      firstBar(v) { s.p.set({ firstBar: +v, lastBar: Math.max(+v, s.p.lastBar) }); layout(); sheet.innerHTML = sheetDraw(); }, lastBar(v) { s.p.set({ lastBar: +v, firstBar: Math.min(+v, s.p.firstBar) }); layout(); sheet.innerHTML = sheetDraw(); },
      remove() { imported = imported.filter(x => x.id !== song.id); store("songs", Object.fromEntries(imported.map(y => [y.id, y]))); goBack(); }, askRemove(v, el) { el.dataset.do = "remove"; el.textContent = "Tap again to remove it for good"; },
      options() {
        s.p.pause();
        const bars = Array.from({ length: song.barCount }, (_, i) => [i + 1, i + 1]);
        openSheet(() => { const p = s.p; return `<h3>Practice options</h3>
          ${both ? `<div class="set"><span>Hands</span>${seg("hands", HANDS, p.hands)}</div>` : ""}
          <div class="set"><label for="sp">Tempo</label><span id="bpm" class="dim">${Math.round(song.bpm * p.speed)} bpm</span></div><input id="sp" type="range" min="40" max="120" step="5" value="${p.speed * 100}" data-do="speed">
          <div class="set"><span>Bars</span>${pickList("firstBar", bars, p.firstBar, "First bar")}<span class="dim">to</span>${pickList("lastBar", bars, p.lastBar, "Last bar")}</div>
          ${toggle("loop", "Loop these bars", p.loop)}${toggle("metronome", "Metronome click", p.metronome)}
          ${song.imported ? `<button class="btn" style="width:100%;color:var(--bad);margin:8px 0" data-do="askRemove">Remove this song</button>` : ""}<button class="btn main" style="width:100%" data-do="closeSheet">Done</button>`; });
      } },
    close() { cancelAnimationFrame(raf); s.p.pause(); } };
  s.p = null; s.p = new Practice(song, host);
  const tick = t => {
    raf = requestAnimationFrame(tick);
    const dt = Math.min(0.1, (t - last) / 1000), was = s.p.beat; last = t;
    s.p.advance(dt);
    if (Math.abs(s.p.beat - was) > 0.0005) s.paint();
  };
  raf = requestAnimationFrame(t => { last = t; tick(t); });
  return s;
}
const MODES = { listen: "Listen", wait: "Wait for me", tempo: "In time" }, HANDS = { left: "Left", right: "Right", both: "Both" };

// ---------- Drills ----------
function Drills() {
  return { name: "drills", tab: "drills", on: { drill: k => open(DrillScreen(k)) },
    draw() { view.innerHTML = `<div class="scroll"><h1>Drills</h1><p class="sub small">A few minutes of these each day adds up.</p><div class="list" style="margin-top:16px">${Object.entries(DRILLS).map(([k, d]) => `<button class="row" data-do="drill" data-v="${k}"><div><b>${d.name}</b><span>${d.about}</span></div>${I.right}</button>`).join("")}</div></div>`; } };
}
function DrillScreen(kind) {
  let shift = 0, d = null;
  /** Does something in the drill and says what came of it. */
  const judge = f => { const was = d.step, old = d.message; f(); if (d.message && (d.message !== old || d.step === was)) teacher.say((d.solved && kind === "chords" ? "Yes! " : "") + d.message, { speak: d.solved && kind === "chords" ? [PRAISE.yes()] : null, tone: d.solved ? "good" : "bad" }); else if (!d.message && d.step !== was) teacher.show(`${d.step} of ${d.run.length}`); };
  const s = { name: "drill", piano: kind !== "ear",
    range() {
      let ns = [60, 71];
      if (kind === "reading") ns = !d.exact ? [60, 71] : d.bass ? (d.ledger ? [36, 64] : [41, 60]) : d.ledger ? [57, 84] : [62, 79];
      if (kind === "scales") ns = d.up.map(p => p.midi);
      if (kind === "chords") ns = [60, 83];
      const [lo, hi] = fit(ns, wide()), by = Math.max(24 - lo, Math.min(107 - hi, shift * 12)); return [lo + by, hi + by];
    },
    draw() {
      if (!d) return;
      const tools = kind === "ear" ? "" : `<button class="icon" data-do="lower" aria-label="Lower octave">${I.left}</button><button class="icon" data-do="higher" aria-label="Higher octave">${I.right}</button>`;
      let body = "";
      if (kind === "reading") body = `<canvas id="staff" style="height:150px"></canvas><p class="dim">Play this note${d.exact ? "" : ", in any octave"}</p>`;
      if (kind === "ear") body = `<p class="dim">How far apart are these two notes?</p><div class="tools"><button class="btn main" data-do="hear" style="display:flex;align-items:center;gap:8px">${I.sound} Play the notes</button></div><div class="grid">${d.choices.map(i => `<button class="btn" data-do="answer" data-v="${i}">${INTERVALS[i]}</button>`).join("")}</div>`;
      if (kind === "chords") body = `<p class="dim">Hold down every note of</p><div class="big">${d.chordName}</div>`;
      if (kind === "scales") body = `<div class="big">${d.up[0].name} ${d.type.toLowerCase()}</div><p class="dim">${d.solved ? "" : d.rightHand ? "Right hand, up and back down" : "Left hand, up and back down"}</p>`;
      const buttons = d.solved && kind === "scales" ? `<button class="btn main" data-do="skip">Go again</button>` : kind === "scales" ? "" : `${kind !== "ear" ? `<button class="btn" data-do="reveal">Show me</button>` : ""}<button class="btn" data-do="skip">Skip</button>`;
      view.innerHTML = `${head(DRILLS[kind].name, d.total ? `${d.right} of ${d.total} right first time` : "", tools + `<button class="icon" data-do="options" aria-label="Drill options">${I.more}</button>`)}
        <div class="drill">${body}${teacher.html()}<div class="tools">${buttons}</div></div>`;
      s.paint();
    },
    paint() {
      const c = $("#staff"), h = new Map();
      if (kind === "reading") { if (c) drawStaff(c, { columns: [[d.target]], clef: d.bass ? "bass" : "treble", done: d.solved ? 1 : 0, sp: 10.5 }); if (d.reveal) for (let n = d.target.midi % 12; n < 109; n += 12) if (!d.exact || n === d.target.midi) h.set(n, { label: d.target.name }); }
      if (kind === "chords" && (d.reveal || d.solved)) for (const p of d.chord) h.set(p.midi, { label: p.name, color: d.solved ? "good" : "right" });
      if (kind === "scales" && d.showKeys) { const f = fingering(d.root, d.type, d.rightHand); d.up.forEach((p, i) => h.set(p.midi, { label: f ? f[i] : p.name, color: "soft" })); if (!d.solved) { const w = d.run[d.step].midi; h.set(w, { ...h.get(w), color: d.rightHand ? "right" : "left" }); } }
      if (s.piano) kb.show(h);
    },
    opened() { teacher.say({ reading: SAY.drillReading, ear: SAY.drillEar, chords: SAY.drillChords, scales: SAY.drillScales }[kind]); },
    press(n) { judge(() => d.press(n)); },
    on: {
      hear: () => { teacher.stop(); d.hear(); }, answer: v => judge(() => d.answer(+v)), skip: () => { teacher.stop(); d.next(); teacher.show(""); }, reveal: () => { d.reveal = true; d.first = false; s.paint(); }, lower: () => { shift--; layout(); }, higher: () => { shift++; layout(); },
      ...Object.fromEntries(["clef", "type", "root", "rightHand", "ledger", "exact", "hard", "showKeys"].map(k => [k, v => { d.set({ [k]: k === "root" ? +v : k === "rightHand" ? v === "true" : v }); shift = 0; layout(); if (sheetDraw) sheet.innerHTML = sheetDraw(); }])),
      options() {
        openSheet(() => `<h3>Drill options</h3>${{ reading: () => `<div class="set"><span>Clef</span>${seg("clef", { treble: "Treble", bass: "Bass", both: "Both" }, d.clef)}</div>${toggle("ledger", "Notes above and below the staff", d.ledger)}${toggle("exact", "Must be the right octave", d.exact)}`,
          ear: () => toggle("hard", "Every interval up to an octave", d.hard), chords: () => toggle("hard", "Sevenths and other chords too", d.hard),
          scales: () => `<div class="set"><span>Start on</span>${pickList("root", ROOTS.map((r, i) => [i, r]), d.root, "Root")}</div><div class="set"><span>Scale</span>${pickList("type", Object.keys(SCALES).map(k => [k, k]), d.type, "Scale")}</div><div class="set"><span>Hand</span>${seg("rightHand", { false: "Left", true: "Right" }, d.rightHand)}</div>${toggle("showKeys", "Show keys and fingers", d.showKeys)}` }[kind]()}<button class="btn main" style="width:100%;margin-top:12px" data-do="closeSheet">Done</button>`);
      } },
    close() { clearTimeout(d.timer); d.host.changed = () => {}; } };
  d = new Drill(kind, { misses: progress.misses, saved: save, hear: x => setTimeout(() => { if (screen === s) teacher.after(() => demo(x, 0.65)); }), held: () => held, changed: () => { if (d && screen === s) { s.draw(); layout(); } } });
  return s;
}

// ---------- Explore ----------
const ex = { what: "chord", root: 0, chord: "Major", scale: "Major", inversion: 0, right: true, shift: 0 };
function Explore() {
  const notes = () => ex.what === "chord" ? chord(ex.root, ex.chord, 4, ex.inversion) : scale(ex.root, ex.scale, ex.right ? 4 : 3);
  const set = c => { Object.assign(ex, c, { shift: 0 }); s.draw(); layout(); };
  const s = { name: "explore", tab: "explore", piano: true,
    range() { const [lo, hi] = fit(notes().map(p => p.midi), wide()), by = Math.max(24 - lo, Math.min(107 - hi, ex.shift * 12)); return [lo + by, hi + by]; },
    draw() {
      const c = ex.what === "chord", info = c ? CHORDS[ex.chord] : SCALES[ex.scale], name = c ? chordName(chord(ex.root, ex.chord)[0].name, ex.chord) : `${notes()[0].name} ${ex.scale.toLowerCase()}`;
      const inv = Object.fromEntries(["Root position", "1st inv.", "2nd inv.", "3rd inv."].slice(0, c ? CHORDS[ex.chord].tones.length : 0).map((v, i) => [i, i ? v : CHORDS[ex.chord].tones.length > 3 ? "Root" : v]));
      view.innerHTML = `<div class="scroll"><div class="explore" style="padding-top:12px"><div style="display:grid;gap:10px">${seg("what", { chord: "Chords", scale: "Scales" }, ex.what)}
        <div class="pair">${pickList("root", ROOTS.map((r, i) => [i, r]), ex.root, "Root")}${c ? pickList("chord", Object.keys(CHORDS).map(k => [k, k]), ex.chord, "Chord") : pickList("scale", Object.keys(SCALES).map(k => [k, k]), ex.scale, "Scale")}</div>
        ${c ? seg("inversion", inv, ex.inversion) : seg("right", { false: "Left hand", true: "Right hand" }, ex.right)}</div>
        <div><div style="display:flex;align-items:center;justify-content:space-between"><h3>${name}</h3><button class="btn" data-do="hear" aria-label="Hear it" style="padding:0 14px;display:grid;place-items:center">${I.sound}</button></div>
        <canvas id="staff" style="width:100%;display:block;height:112px"></canvas><p class="dim small">${info.about}</p></div></div></div>
        <div style="display:flex;align-items:center"><button class="icon" data-do="lower" aria-label="Lower octave">${I.left}</button><div class="named" id="named" style="flex:1" role="status"></div><button class="icon" data-do="higher" aria-label="Higher octave">${I.right}</button></div>`;
      s.paint();
    },
    paint() {
      const c = $("#staff"), ns = notes(), f = ex.what === "scale" ? fingering(ex.root, ex.scale, ex.right) : null;
      if (c) drawStaff(c, { columns: ex.what === "chord" ? [ns] : ns.map(p => [p]), clef: ex.what === "scale" && !ex.right ? "bass" : "treble", sp: 9 });
      kb.show(new Map(ns.map((p, i) => [p.midi, { label: f ? f[i] : p.name, color: ex.what === "scale" && !ex.right ? "left" : "right" }]))); s.name1();
    },
    name1() { const t = $("#named"); if (t) { const n = identify(held); t.textContent = n || (held.size ? "…" : "Play anything to see its name"); t.classList.toggle("dim", !held.size); } },
    press: () => s.name1(), release: () => s.name1(),
    on: { what: v => set({ what: v }), root: v => set({ root: +v }), chord: v => set({ chord: v, inversion: 0 }), scale: v => set({ scale: v }), inversion: v => set({ inversion: +v }), right: v => set({ right: v === "true" }),
      lower: () => { ex.shift--; layout(); }, higher: () => { ex.shift++; layout(); }, hear: () => { const ns = notes().map(p => p.midi); demo(ex.what === "chord" ? [...ns.map(n => [n]), ns, ns] : ns.map(n => [n]), 0.38); } } };
  return s;
}

// ---------- More: guide, sound, connecting ----------
const isApple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const installed = () => navigator.standalone === true || matchMedia("(display-mode: standalone)").matches;
let installPrompt = null, offline = "checking";
addEventListener("beforeinstallprompt", e => { e.preventDefault(); installPrompt = e; if (screen?.name === "learn" || screen?.name === "more") screen.draw(); });
addEventListener("appinstalled", () => { installPrompt = null; if (["learn", "more"].includes(screen?.name)) screen.draw(); });
const installSteps = () => installPrompt ? `<button class="btn main" data-do="install">Install Middle C</button>`
  : isApple ? `<ol class="steps small"><li>Open this page in <b>Safari</b>.</li><li>Tap <b>Share</b> (the square with an arrow). It may be behind the <b>⋯</b> button.</li><li>Choose <b>Add to Home Screen</b>, then <b>Add</b>.</li><li>Open Middle C once from its new icon while you're online. After that it works offline.</li></ol>`
  : `<ol class="steps small"><li>Open this page in <b>Chrome</b>.</li><li>Tap <b>⋮</b>, then <b>Add to Home screen</b> or <b>Install app</b>.</li><li>Open Middle C from its new icon.</li></ol>`;
const installCard = () => installed() || prefs.hideInstall ? "" : `<div class="next"><h3>Put it on your home screen</h3><span class="dim small">Opens full screen like any app, even with no internet.</span>${installSteps()}<button class="btn" data-do="hideInstall">Not now</button></div>`;
function More() {
  let note1 = "", raf = 0;
  const s = { name: "more", tab: "more",
    draw() {
      const top = $(".scroll")?.scrollTop ?? 0, keep = s.drawn, voices = teacher.voices;
      const state = { ready: "Everything is saved on this phone. Works offline.", checking: "Saving the app for offline use…", failed: "Not saved for offline use yet. Open the app once with a good connection.", none: "This browser can't save the app for offline use." }[offline];
      view.innerHTML = `<div class="scroll guide"><h1>More</h1>
        <h2>Offline</h2><div class="list"><div class="row"><i class="tick ${offline === "ready" ? "done" : ""}">${offline === "ready" ? I.check : ""}</i><div>${state}</div></div></div>${installed() ? "" : `<div class="next"><h3>Put it on your home screen</h3>${installSteps()}</div>`}
        <h2>Sorrel, your teacher</h2><div class="list"><div class="row"><div>${teacher.html("She explains each step, listens to what you play and tells you what to fix.")}</div></div>
          <div class="row"><div>${toggle("voiceOn", "Speak out loud", prefs.voice)}${voices.length || teacher.recording.state !== "failed" ? `<div class="set"><span>Voice</span>${pickList("voice", [...(teacher.recording.state === "failed" ? [] : [["", "Sorrel"]]), ...voices.map(v => [esc(v.voiceURI), esc(v.name.replace(/^Microsoft |^Google /, "") + (v.localService ? "" : " (needs internet)"))])], teacher.own ? "" : teacher.voice?.voiceURI, "Voice")}</div>${teacher.own ? "" : `<div class="set"><span>Pace</span>${seg("slow", { true: "Slow", false: "Normal" }, prefs.slow)}</div>`}<button class="btn" style="width:100%" data-do="hearHer">Hear her</button>` : `<p class="small dim">No English voice found on this phone yet. You can add one in the phone's speech settings. Until then she writes instead.</p>`}</div></div></div>
        <h2>Sound</h2><div class="list"><div class="row"><div><label for="vol">Piano volume</label><input id="vol" type="range" min="0" max="100" value="${prefs.volume * 100}" data-do="volume"></div></div><div class="row"><div>${toggle("names", "Letter names on the keys", prefs.names)}</div></div></div>
        <h2>Connect a piano</h2><div class="list">
          <div class="row"><div><b>Real piano, by microphone</b><span>Hears one note at a time. Nothing is recorded or sent anywhere.</span>${mic.on ? `<div class="level" style="margin-top:10px"><i></i></div>` : ""}<button class="btn" style="margin-top:10px;width:100%" data-do="mic">${mic.on ? "Stop listening" : "Start listening"}</button></div></div>
          <div class="row"><div><b>MIDI keyboard or digital piano</b>${navigator.requestMIDIAccess ? `<span>${midiAccess ? (midiNames.length ? "Connected: " + esc(midiNames.join(", ")) : "Nothing connected yet. Plug it in with a USB adapter.") : "Plug it in with a USB adapter, then tap Connect."}</span>${midiAccess ? toggle("echo", "Play its notes through the phone", prefs.echo) : `<button class="btn" style="margin-top:10px;width:100%" data-do="midi">Connect</button>`}` : `<span>${isApple ? "iPhone doesn't let web apps use MIDI." : "This browser can't use MIDI."} Use the microphone here, or the Middle C app on your Mac.</span>`}</div></div></div>
        <p class="small" style="color:var(--bad)" role="status">${esc(note1)}</p>
        <h2>Guide</h2><div class="list">${GUIDE.map(([t, x]) => `<div class="row"><div><b>${t}</b>${rich(x).replace(/<p>/g, '<p class="small dim">')}</div></div>`).join("")}</div></div>`;
      if (keep) $(".scroll").scrollTop = top; s.drawn = true;
      cancelAnimationFrame(raf);
      if (mic.on) { const f = () => { const i = $(".level i"); if (i) { i.style.width = mic.level * 100 + "%"; raf = requestAnimationFrame(f); } }; f(); }
    },
    on: {
      voiceOn: v => setVoice(v), voice(v) { prefs.voiceURI = v; savePrefs(); s.draw(); teacher.say(HELLO); }, slow(v) { prefs.slow = v === "true"; savePrefs(); s.draw(); teacher.say(HELLO); }, hearHer: () => { if (!prefs.voice) { setVoice(true); s.draw(); } teacher.say(HELLO); }, sorrel: () => teacher.say(HELLO),
      volume(v) { prefs.volume = v / 100; piano.setVolume(prefs.volume); savePrefs(); }, names(v) { prefs.names = v; kb.names = v; savePrefs(); }, echo(v) { prefs.echo = v; savePrefs(); },
      async midi() { note1 = await connectMIDI() ?? ""; if (screen === s) s.draw(); },
      async mic() {
        note1 = "";
        if (mic.on) stopMic(); else note1 = await startMic();
        if (screen === s) s.draw();
      } },
    close() { cancelAnimationFrame(raf); } };
  return s;
}
const HELLO = SAY.hello;
teacher.onvoices = () => { if (screen?.name === "more" && !teacher.talking) screen.draw(); };
const GUIDE = [
  ["Where to start", "Open **Learn** and take the lessons in order. Ten minutes a day is plenty."],
  ["Learning with Sorrel", "She talks you through every lesson. Tap her to hear it again, or start playing and she stops. **Check me** on the Learn screen asks eight questions from the lessons you've finished, then tells you what to go back to.\n\nHer voice is saved in the app, so she works offline. You can switch to one of your phone's voices above."],
  ["Holding the phone", "Lay it flat on a table so your fingers can reach the keys. Turn it sideways when a song uses both hands."],
  ["Colors on the keys", "**Blue** is your right hand and **orange** is your left. The number is the finger to use: thumb is 1, little finger is 5. If there's a letter instead, it's the note's name."],
  ["Practising a song", "**Listen** plays it to you. **Wait for me** stops at every note until you find it. **In time** gives you one bar of clicks, then scores you.\n\nStart with one hand in Wait for me. The options button sets the tempo and loops a few hard bars."],
  ["No sound?", "Turn up the volume while a note is playing. If Sorrel is quiet, check that **Speak out loud** is on above. Wireless headphones add a delay, so use the speaker or a cable for In time."],
  ["Your progress", "Lessons, stars and your own songs are kept on this phone only. They don't sync with the Mac app, and deleting the app deletes them."],
];

// ---------- Offline ----------
async function goOffline() {
  if (!("serviceWorker" in navigator)) { offline = "none"; return; }
  try {
    const had = !!navigator.serviceWorker.controller, reg = await navigator.serviceWorker.register("sw.js");
    let reloaded = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => { if (had && swap && !reloaded) { reloaded = true; location.reload(); } });
    let swap = false;
    if (reg.waiting && had) { swap = true; reg.waiting.postMessage("use-new-version"); } // a newer version finished downloading last time
    await navigator.serviceWorker.ready; offline = "ready";
  } catch { offline = navigator.serviceWorker.controller ? "ready" : "failed"; }
  if (screen?.name === "more") screen.draw();
}
history.replaceState(null, "");
tab(TABS[prefs.tab] ? prefs.tab : "learn");
goOffline();
if (["localhost", "127.0.0.1"].includes(location.hostname)) window.dev = { get screen() { return screen; }, note, kb, piano, open, progress, SongScreen, Lesson, DrillScreen, lessons, songs, mic, tab, teacher, CheckScreen, Check, makeCheck, SCRIPT, prefs };
