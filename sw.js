// Keeps the whole app on the phone so it opens with no connection. make-phone.py fills in the two lines below.
const VERSION = "e0f4c9fb42";
const FILES = ["./", "app.css", "app.js", "audio.js", "drills.js", "icon-180.png", "icon-192.png", "icon-512.png", "index.html", "keyboard.js", "lessons.js", "manifest.webmanifest", "mic-worklet.js", "mic.js", "music.js", "practice.js", "songs.js", "staff.js", "synth.js", "theory.js"];
const CACHE = "middle-c-" + VERSION;
const save = () => caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" }))));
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
