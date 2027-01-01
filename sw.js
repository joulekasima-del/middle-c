// Keeps the whole app on the phone so it opens with no connection. make-phone.py fills in the two lines below.
const VERSION = "9f868a89ac";
const FILES = ["./", "app.css", "app.js", "audio.js", "drills.js", "icon-180.png", "icon-192.png", "icon-512.png", "index.html", "keyboard.js", "lessons.js", "manifest.webmanifest", "mic-worklet.js", "mic.js", "music.js", "practice.js", "script.js", "songs.js", "sorrel.png", "staff.js", "synth.js", "teacher.js", "theory.js", "voice-b5360a71.bin", "voice-index.js"];
const CACHE = "middle-c-" + VERSION;
// The voice file is big and its name changes when its sound does, so an update copies it from the last version instead of downloading it again.
const save = () => caches.open(CACHE).then(async c => {
  const big = FILES.filter(f => f.endsWith(".bin")), rest = FILES.filter(f => !f.endsWith(".bin")).map(f => new Request(f, { cache: "reload" }));
  for (const f of big) { const old = await caches.match(f); if (old) await c.put(f, old); else rest.push(f); }
  await c.addAll(rest);
});
// Other apps on the same web address can clear this one's saved files, so each opening checks and saves them again if needed.
const repair = () => caches.open(CACHE).then(c => c.keys()).then(k => k.length < FILES.length ? save() : null).catch(() => {});
self.addEventListener("install", e => e.waitUntil(save()));
self.addEventListener("activate", e => e.waitUntil(caches.keys()
  .then(ks => Promise.all(ks.filter(k => k.startsWith("middle-c-") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("message", e => { if (e.data === "use-new-version") self.skipWaiting(); });
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  if (e.request.mode === "navigate") e.waitUntil(repair());
  const wanted = e.request.mode === "navigate" ? "./" : e.request;
  e.respondWith(caches.open(CACHE).then(c => c.match(wanted, { ignoreSearch: true })).then(r => r ?? fetch(e.request)));
});
