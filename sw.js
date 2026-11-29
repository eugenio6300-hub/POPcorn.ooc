// POPcorn 서비스 워커: 화면 뼈대만 저장해 두고, 데이터(Firebase 등)는 건드리지 않음
const CACHE = "popcorn-shell-v1";
const SHELL = ["./index.html", "./excerpt.html", "./manifest.webmanifest", "./icons/icon-192.png", "./icons/icon-512.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});
self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return; // Firebase·글꼴 등 외부 요청은 그대로 통과
  // 페이지: 인터넷이 되면 항상 최신, 안 되면 저장본
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(url.pathname.endsWith("excerpt.html") ? "./excerpt.html" : "./index.html", copy));
        return res;
      }).catch(() => caches.match(url.pathname.endsWith("excerpt.html") ? "./excerpt.html" : "./index.html"))
    );
    return;
  }
  // 그 외(아이콘 등): 저장본 우선
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req)));
});
