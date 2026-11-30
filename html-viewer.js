/* ============================================================
   html-viewer.js — 🖥 HTML 뷰어
   ① 붙여 넣은 글에서 HTML 고르기 → ② 격리된 상자(sandbox iframe)에 그리기
   → ③ 이미지로 찍기(상자 안에서 찍어서 그림만 받아옴) → PNG 저장 / 발췌기 사진 블록으로 넣기
   ============================================================ */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const SAVE_KEY = "popcorn-htmlviewer";
  const view = $("view");

  // ---------- 상자 안에 같이 넣는 작은 도우미 (크기 알려주기 + 사진 찍기) ----------
  // 찍는 방법: ① 브라우저 기능(SVG)으로 찍기 → 안 되면(아이폰 사파리 등) ② html2canvas 를 불러와서 찍기
  //   바깥 글꼴·스타일을 쓰는 HTML 은 ②를 먼저 써요 (①은 바깥 파일을 못 불러와서)
  const AGENT = `(function(){
  var H2C = "https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js";
  function H(){ var d = document.documentElement, b = document.body; return Math.ceil(Math.max(d.scrollHeight, b ? b.scrollHeight : 0, d.getBoundingClientRect().height)); }
  var last = 0; function report(){ var h = H(); if (h !== last) { last = h; parent.postMessage({ __pv: 1, type: "size", h: h }, "*"); } }
  window.addEventListener("load", report); setInterval(report, 400);
  document.addEventListener("click", function(){ setTimeout(report, 30); setTimeout(report, 400); }, true);
  function toData(blob){ return new Promise(function(res, rej){ var r = new FileReader(); r.onload = function(){ res(r.result); }; r.onerror = rej; r.readAsDataURL(blob); }); }
  async function viaSvg(bg, scale){
    var w = window.innerWidth, h = H();
    var clone = document.documentElement.cloneNode(true);
    clone.querySelectorAll("script").forEach(function(s){ s.remove(); });
    var live = document.querySelectorAll("input, textarea, select"), cl = clone.querySelectorAll("input, textarea, select");
    live.forEach(function(el, i){ var c = cl[i]; if (!c) return;
      if (el.type === "checkbox" || el.type === "radio") { if (el.checked) c.setAttribute("checked", ""); else c.removeAttribute("checked"); }
      else if (el.tagName === "TEXTAREA") c.textContent = el.value; else if (el.tagName === "SELECT") { Array.prototype.forEach.call(c.options, function(o, k){ if (k === el.selectedIndex) o.setAttribute("selected", ""); else o.removeAttribute("selected"); }); }
      else c.setAttribute("value", el.value); });
    var imgs = clone.querySelectorAll("img");
    for (var i = 0; i < imgs.length; i++) { var s = imgs[i].getAttribute("src"); if (!s || s.indexOf("data:") === 0) continue;
      try { var r = await fetch(new URL(s, document.baseURI).href, { mode: "cors" }); imgs[i].setAttribute("src", await toData(await r.blob())); } catch (e) {} }
    var xml = new XMLSerializer().serializeToString(clone);
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '"><foreignObject x="0" y="0" width="100%" height="100%">' + xml + '</foreignObject></svg>';
    var img = new Image(); img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg); await img.decode();
    var c = document.createElement("canvas"); c.width = Math.round(w * scale); c.height = Math.round(h * scale);
    var x = c.getContext("2d"); if (bg !== "transparent") { x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height); }
    x.scale(scale, scale); x.drawImage(img, 0, 0);
    return c.toDataURL("image/png"); // 아이폰 사파리는 여기서 막혀요 → html2canvas 로
  }
  function loadH2C(){ return new Promise(function(res, rej){ if (window.html2canvas) return res();
    var s = document.createElement("script"); s.src = H2C; s.onload = res; s.onerror = function(){ rej(new Error("html2canvas 를 불러오지 못했어요")); };
    document.head.appendChild(s); setTimeout(function(){ rej(new Error("html2canvas 를 불러오지 못했어요")); }, 8000); }); }
  async function viaH2C(bg, scale){
    await loadH2C();
    var c = await window.html2canvas(document.documentElement, { backgroundColor: bg === "transparent" ? null : bg, scale: scale, useCORS: true, logging: false,
      width: window.innerWidth, height: H(), windowWidth: window.innerWidth, windowHeight: H(), scrollX: 0, scrollY: 0 });
    return c.toDataURL("image/png");
  }
  function usesOutside(){ if (document.querySelector('link[rel~="stylesheet"]')) return true;
    var t = ""; document.querySelectorAll("style").forEach(function(s){ t += s.textContent; }); return /@import|url\\(\\s*['"]?https?:/i.test(t); }
  window.addEventListener("message", async function(e){
    var d = e.data; if (!d || d.__pv !== 1 || d.type !== "capture") return;
    if (document.fonts && document.fonts.ready) { try { await document.fonts.ready; } catch (x) {} }
    var order = usesOutside() ? [viaH2C, viaSvg] : [viaSvg, viaH2C], err = null;
    for (var i = 0; i < order.length; i++) {
      try { var url = await order[i](d.bg, d.scale); parent.postMessage({ __pv: 1, type: "shot", id: d.id, url: url }, "*"); return; } catch (x) { err = x; }
    }
    parent.postMessage({ __pv: 1, type: "shotErr", id: d.id, msg: String(err && err.message || err) }, "*");
  });
})();`;

  // ---------- 붙여 넣은 글에서 HTML 고르기 ----------
  function pickHtml(text) {
    const blocks = [...text.matchAll(/```[ \t]*(?:html|HTML|xml)?[ \t]*\r?\n([\s\S]*?)```/g)].map((m) => m[1]);
    if (blocks.length) return { code: blocks.join("\n"), info: "``` 표시 안의 코드 " + blocks.length + "개를 보여주고 있어요." };
    return { code: text, info: "" };
  }
  // 상자에 넣을 문서 만들기: 배경색 + 기본 여백 0 (붙여 넣은 HTML 의 설정이 있으면 그게 이겨요) + 도우미
  function buildDoc(code, bg) {
    const base = "<style>html{background:" + bg + ";}body{margin:0;}</style>";
    const agent = "<script>" + AGENT.replace(/<\/script/gi, "<\\/script") + "<\/script>";
    if (/<head[\s>]/i.test(code)) {
      let d = code.replace(/<head([^>]*)>/i, (m) => m + base);
      d = /<\/body>/i.test(d) ? d.replace(/<\/body>(?![\s\S]*<\/body>)/i, agent + "</body>") : d + agent;
      return d;
    }
    return '<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' + base + "</head><body>" + code + agent + "</body></html>";
  }

  // ---------- 그리기 ----------
  let timer = null;
  function render() {
    const { code, info } = pickHtml($("src").value);
    $("pick-info").textContent = info;
    const w = +$("width").value, bg = $("bg").value;
    view.style.width = w + "px"; view.style.height = "80px";
    view.style.background = bg === "transparent" ? "transparent" : bg;
    view.srcdoc = code.trim() ? buildDoc(code, bg) : buildDoc('<p style="font:14px sans-serif;color:#999;padding:16px;text-align:center;">여기에 미리보기가 나와요</p>', bg);
    try { localStorage.setItem(SAVE_KEY, JSON.stringify({ src: $("src").value, width: $("width").value, bg })); } catch (e) {}
  }
  const renderSoon = () => { clearTimeout(timer); timer = setTimeout(render, 400); };

  // ---------- 상자와 주고받기 ----------
  const waiting = new Map();
  window.addEventListener("message", (e) => {
    if (e.source !== view.contentWindow) return; // 우리 상자에서 온 것만
    const d = e.data; if (!d || d.__pv !== 1) return;
    if (d.type === "size") view.style.height = Math.max(80, Math.min(d.h, 20000)) + "px";
    if ((d.type === "shot" || d.type === "shotErr") && waiting.has(d.id)) { const w = waiting.get(d.id); waiting.delete(d.id); d.type === "shot" ? w.res(d.url) : w.rej(new Error(d.msg)); }
  });
  function capture() {
    return new Promise((res, rej) => {
      const id = "s" + Date.now();
      waiting.set(id, { res, rej });
      view.contentWindow.postMessage({ __pv: 1, type: "capture", id, bg: $("bg").value, scale: 2 }, "*");
      setTimeout(() => { if (waiting.has(id)) { waiting.delete(id); rej(new Error("시간이 너무 오래 걸려요")); } }, 20000);
    });
  }
  const say = (t, kind) => { $("status").textContent = t; $("status").className = kind || ""; };
  const pad = (n) => String(n).padStart(2, "0");
  async function shoot() {
    if (!pickHtml($("src").value).code.trim()) { say("먼저 HTML을 붙여 넣어 주세요.", "err"); return null; }
    say("찍는 중...");
    try { const url = await capture(); $("shot").src = url; $("shot").style.display = "block"; return url; }
    catch (e) { console.error(e); say("이미지로 찍지 못했어요. (" + e.message + ")", "err"); return null; }
  }
  const loadImage = (src) => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src; });

  $("save-png").onclick = async () => {
    const url = await shoot(); if (!url) return;
    const d = new Date(), a = document.createElement("a");
    a.href = URL.createObjectURL(await (await fetch(url)).blob());
    a.download = "html_" + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + "_" + pad(d.getHours()) + pad(d.getMinutes()) + ".png";
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    say("이미지를 저장했어요.", "ok");
  };

  // ---------- 발췌기로 보내기: 발췌기가 쓰는 브라우저 저장공간에 사진 블록을 바로 추가 ----------
  function idb() {
    return new Promise((res, rej) => {
      const r = indexedDB.open("popcorn-excerpt", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("kv");
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
  }
  async function addToExcerpt(dataUrl) {
    const im = await loadImage(dataUrl); // 발췌기와 같게: 긴 쪽 1600px 이하로 줄여 저장
    const k = Math.min(1, 1600 / Math.max(im.naturalWidth, im.naturalHeight));
    const c = document.createElement("canvas"); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
    c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
    let src = c.toDataURL("image/webp", 0.9); if (!src.startsWith("data:image/webp")) src = c.toDataURL("image/png");
    const db = await idb();
    const state = await new Promise((res, rej) => { const q = db.transaction("kv").objectStore("kv").get("state"); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
    const st = state && typeof state === "object" ? state : { v: 3, blocks: [], profiles: [] };
    if (!Array.isArray(st.blocks)) st.blocks = [];
    st.blocks.push({ id: "b" + Date.now().toString(36) + "h", type: "img", pid: "", text: "", time: "", likes: "", rts: "", src, shape: "orig", wide: true });
    await new Promise((res, rej) => { const t = db.transaction("kv", "readwrite"); t.objectStore("kv").put(st, "state"); t.oncomplete = res; t.onerror = () => rej(t.error); });
    return st.blocks.length;
  }
  $("to-excerpt").onclick = async () => {
    const url = await shoot(); if (!url) return;
    try {
      const n = await addToExcerpt(url);
      $("status").className = "ok"; $("status").innerHTML = "";
      $("status").append("발췌기 맨 아래(#" + n + ")에 사진 블록으로 넣었어요. ");
      const a = document.createElement("a"); a.href = "excerpt.html"; a.textContent = "발췌기 열기 →"; $("status").appendChild(a);
    } catch (e) { console.error(e); say("발췌기에 넣지 못했어요. (이 브라우저에서 저장공간을 쓸 수 없을 수 있어요)", "err"); }
  };

  // ---------- 화면 연결 ----------
  $("src").oninput = renderSoon;
  $("width").onchange = render; $("bg").onchange = render; $("reload").onclick = render;
  $("clear").onclick = () => { if ($("src").value && !confirm("붙여 넣은 내용을 지울까요?")) return; $("src").value = ""; $("shot").style.display = "none"; say(""); render(); };
  try { const sv = JSON.parse(localStorage.getItem(SAVE_KEY) || "{}"); if (sv.src) $("src").value = sv.src; if (sv.width) $("width").value = sv.width; if (sv.bg) $("bg").value = sv.bg; } catch (e) {}
  render();
})();
