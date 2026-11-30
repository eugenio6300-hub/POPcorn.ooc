// POPcorn 서비스 워커: 인터넷이 되면 항상 최신 파일을 받고, 안 될 때만 저장해 둔 파일을 보여줌
// (파일을 고쳐 올리면 바로 반영되도록 "네트워크 우선" 방식이에요. 파일 목록을 바꾸면 아래 CACHE 이름 숫자를 올려주세요.)
const CACHE = "popcorn-shell-v6";
const SHELL = [
  "./index.html", "./excerpt.html", "./manifest.webmanifest", "./report.js",
  "./excerpt/style.css", "./excerpt/config.js", "./excerpt/core.js", "./excerpt/richtext.js", "./excerpt/parse.js",
  "./excerpt/mode-basic.js", "./excerpt/mode-messenger.js", "./excerpt/sns-common.js", "./excerpt/mode-twitter.js", "./excerpt/mode-board.js", "./excerpt/mode-ch2.js", "./excerpt/mode-review.js", "./excerpt/layout.js",
  "./excerpt/profiles.js", "./excerpt/random-profile.js", "./excerpt/editor-format.js", "./excerpt/editor.js", "./excerpt/export.js", "./excerpt/main.js",
  "./icons/icon-192.png", "./icons/icon-512.png",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(SHELL.map((u) => c.add(u).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return; // Firebase·글꼴 등 외부 요청은 그대로 통과
  // 주소 뒤의 ?id=... 같은 부분은 빼고 같은 파일로 취급
  const key = req.mode === "navigate" ? (url.pathname.endsWith("excerpt.html") ? "./excerpt.html" : "./index.html") : req;
  e.respondWith(
    fetch(req, { cache: "no-cache" }).then((res) => { // 브라우저에 남은 예전 파일 말고 서버에 새로 확인
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(key, copy)); }
      return res;
    }).catch(() => caches.match(key, { ignoreSearch: true }))
  );
});
