// IMPORTANT: bump V whenever this file changes, or old caches linger.
// Fireside service worker: app shell works offline; live data (Supabase) is never cached.
const V = "fireside-v6", SHELL = ["./", "manifest.webmanifest", "icon-192.png", "icon-512.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(V).then(c => Promise.all(SHELL.map(u => c.add(u).catch(() => {})))).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const r = e.request; if (r.method !== "GET") return; const u = new URL(r.url);
  if (/supabase\.(co|in)$/.test(u.hostname)) return;                       // never cache API / realtime
  const same = u.origin === location.origin;
  if (!same && !["script", "style", "font", "image"].includes(r.destination)) return; // e.g. YouTube iframes: leave alone
  if (same && r.mode === "navigate") {                                       // pages: network first, offline fallback
    e.respondWith(fetch(r).then(res => { if (res.ok) { const cp = res.clone(); caches.open(V).then(c => c.put("./", cp)); } return res; /* error pages are never cached */ }).catch(() => caches.match("./").then(x => x || caches.match(r)))); return; }
  e.respondWith(caches.match(r).then(hit => {                                // assets: stale-while-revalidate
    const net = fetch(r).then(res => { if (res && (res.ok || res.type === "opaque")) { const cp = res.clone(); caches.open(V).then(c => c.put(r, cp)); } return res; }).catch(() => hit);
    return hit || net; }));
});

// Tapping a notification focuses Fireside (or opens it) and jumps to the right page.
self.addEventListener("notificationclick", e => {
  e.notification.close(); const route = (e.notification.data && e.notification.data.go) || "";
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(cs => {
    for (const c of cs) { if ("focus" in c) { c.postMessage({ go: route }); return c.focus(); } }
    return self.clients.openWindow("./#" + route); }));
});
// Ready for server push later: shows a notification if a push message ever arrives.
self.addEventListener("push", e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { d = { body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || "Fireside", { body: d.body || "", icon: "icon-192.png", badge: "icon-192.png", data: { go: d.go || "notifications" } }));
});
