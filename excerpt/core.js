/* ============================================================
   core.js — 공통 도구: 저장된 내용(state), 브라우저 저장소, 프로필·사진 도우미
   ============================================================ */
(function (EX) {
  "use strict";
  EX.$ = (id) => document.getElementById(id);
  const $ = EX.$;

  // ---------------- 작은 도우미 ----------------
  let seq = 0;
  EX.uid = () => "b" + Date.now().toString(36) + (seq++);
  EX.sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  EX.pad2 = (n) => String(n).padStart(2, "0");
  EX.firstChar = (name) => { const a = [...(name || "")]; return a.length ? a[0] : ""; };
  let toastTimer = null;
  EX.toast = (msg) => {
    const t = $("toast"); t.textContent = msg; t.classList.add("show");
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("show"), 2200);
  };
  EX.download = (blob, name) => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };

  // ---------------- 글꼴·크기 ----------------
  EX.fontById = (id) => EX.FONTS.find((f) => f.id === id) || EX.FONTS[0];
  EX.fontCss = () => EX.fontById(EX.state.settings.font).css;
  EX.fs = () => EX.state.settings.fontSize;
  EX.lineH = () => Math.round(EX.state.settings.fontSize * 1.55);
  EX.blockGap = () => EX.state.settings.blockGap;

  // ---------------- 저장되는 내용(state) ----------------
  EX.defState = () => ({
    v: 3, blocks: [], profiles: [], raw: "",
    settings: { font: "noto", fontSize: 28, blockGap: 36, dlgColor: "#111111", narColor: "#555555", page: "square", mode: "basic", snsLast: "twitter" },
    parse: { strip: true, keepQuotes: false, prefix: false },
    msg: { preset: "yellow", bg: "#b9cbdc", me: "#fee500", other: "#ffffff" }, // 메신저 색
    sns: { title: "", nickStyle: "color" }, // 커뮤니티·2ch 제목 / 랜덤 닉네임 방식("color" = 색깔+식재료, "anon" = 그냥 익명)
  });
  EX.state = EX.defState();

  const isHex = (c) => typeof c === "string" && /^#[0-9a-fA-F]{6}$/.test(c);
  const isImg = (u) => typeof u === "string" && u.startsWith("data:image/");
  const clip = (v, n) => String(v == null ? "" : v).slice(0, n);

  // 저장된 내용을 불러올 때 예전 버전·잘못된 값을 정리
  EX.mergeState = (saved) => {
    const d = EX.defState();
    if (!saved || typeof saved !== "object") return d;
    const profiles = Array.isArray(saved.profiles)
      ? saved.profiles.filter((p) => p && p.id).map((p) => ({ id: String(p.id), name: clip(p.name, 20), handle: clip(p.handle, 30), me: p.me === true, avatar: isImg(p.avatar) ? p.avatar : "" }))
      : [];
    const byName = (n) => profiles.find((p) => p.name === n);
    if (saved.avatars && typeof saved.avatars === "object") { // 아주 옛 버전: 이름별 사진
      Object.keys(saved.avatars).forEach((n) => {
        if (!n || byName(n)) return;
        profiles.push({ id: EX.uid(), name: n.slice(0, 20), handle: "", me: false, avatar: isImg(saved.avatars[n]) ? saved.avatars[n] : "" });
      });
    }
    const blocks = Array.isArray(saved.blocks) ? saved.blocks.filter((b) => b && (b.type === "dlg" || b.type === "nar" || (b.type === "img" && isImg(b.src)))).map((b) => {
      let pid = "";
      if (b.type !== "nar") {
        if (b.pid && profiles.some((p) => p.id === b.pid)) pid = b.pid;
        else if (b.type === "dlg" && b.name && byName(String(b.name))) pid = byName(String(b.name)).id;
      }
      const base = { id: b.id || EX.uid(), type: b.type, pid, text: "", time: clip(b.time, 30), likes: clip(b.likes, 12), rts: clip(b.rts, 12), views: clip(b.views, 12), title: clip(b.title, 80), role: ["post", "cmt"].includes(b.role) ? b.role : "" };
      if (b.type === "img") return Object.assign(base, { src: b.src, shape: ["orig", "land", "port", "sq"].includes(b.shape) ? b.shape : "orig", wide: b.wide !== false });
      return Object.assign(base, { text: String(b.text || "") });
    }) : [];
    const st = saved.settings || {};
    const settings = Object.assign(d.settings, st, { font: EX.fontById(st.font).id });
    if (!EX.MODE_IDS.includes(settings.mode)) settings.mode = "basic";
    if (!EX.SNS_IDS.includes(settings.snsLast)) settings.snsLast = "twitter";
    const sns = Object.assign(d.sns, saved.sns || {}); sns.title = clip(sns.title, 80); if (!["color", "anon"].includes(sns.nickStyle)) sns.nickStyle = "color";
    const msg = Object.assign(d.msg, saved.msg || {});
    ["bg", "me", "other"].forEach((k) => { if (!isHex(msg[k])) msg[k] = d.msg[k]; });
    return { v: 3, blocks, profiles, raw: typeof saved.raw === "string" ? saved.raw : "", settings, parse: Object.assign(d.parse, saved.parse || {}), msg, sns };
  };

  // ---------------- 프로필 도우미 ----------------
  EX.profOf = (b) => (b.pid ? EX.state.profiles.find((p) => p.id === b.pid) : null) || null;
  EX.bName = (b) => ((b.type === "dlg" || b.type === "img") && EX.profOf(b) ? EX.profOf(b).name : "");
  EX.bAvatar = (b) => ((b.type === "dlg" || b.type === "img") && EX.profOf(b) ? EX.profOf(b).avatar : "");
  EX.newProfile = (name) => ({ id: EX.uid(), name: name || "", handle: "", me: false, avatar: "" });

  // ---------------- 브라우저 저장소 (IndexedDB) ----------------
  let idbOk = true;
  const idb = () => new Promise((res, rej) => {
    try {
      const r = indexedDB.open("popcorn-excerpt", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("kv");
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    } catch (e) { rej(e); }
  });
  EX.idbGet = async (k) => { const db = await idb(); return new Promise((res, rej) => { const q = db.transaction("kv").objectStore("kv").get(k); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); };
  EX.idbSet = async (k, v) => { const db = await idb(); return new Promise((res, rej) => { const t = db.transaction("kv", "readwrite"); t.objectStore("kv").put(v, k); t.oncomplete = () => res(); t.onerror = () => rej(t.error); }); };
  EX.idbDel = async (k) => { const db = await idb(); return new Promise((res, rej) => { const t = db.transaction("kv", "readwrite"); t.objectStore("kv").delete(k); t.oncomplete = () => res(); t.onerror = () => rej(t.error); }); };
  EX.storageFailed = () => { idbOk = false; $("no-storage").classList.remove("hidden"); };
  let saveTimer = null;
  EX.saveSoon = () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(async () => {
      if (!idbOk) return;
      try { await EX.idbSet("state", JSON.parse(JSON.stringify(EX.state))); }
      catch (e) { console.error("저장 실패", e); EX.storageFailed(); }
    }, 300);
  };

  // ---------------- 사진 불러오기 ----------------
  EX.imgCache = new Map();
  EX.loadImg = (src) => {
    if (EX.imgCache.has(src)) return Promise.resolve(EX.imgCache.get(src));
    return new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => { if (src.startsWith("data:")) EX.imgCache.set(src, im); res(im); };
      im.onerror = rej; im.src = src;
    });
  };
  // 파일 고르기 → 줄여서(=사진 속 위치·기기 정보도 지워짐) 글자 주소(dataURL)로 돌려줌
  function pickFile(draw, quality, done) {
    const inp = document.createElement("input"); inp.type = "file"; inp.accept = "image/*";
    inp.onchange = async () => {
      const f = inp.files && inp.files[0]; if (!f) return;
      try {
        const img = await EX.loadImg(URL.createObjectURL(f));
        const c = draw(img);
        let url = c.toDataURL("image/webp", quality);
        if (!url.startsWith("data:image/webp")) url = c.toDataURL("image/jpeg", quality + 0.03);
        done(url);
      } catch (e) { EX.toast("이미지를 읽을 수 없어요. 다른 파일로 해보세요."); }
    };
    inp.click();
  }
  // 프로필 사진: 정사각형으로 잘라 256px
  EX.pickPhoto = (done) => pickFile((img) => {
    const c = document.createElement("canvas"); c.width = c.height = 256;
    const x = c.getContext("2d"); const s = Math.min(img.naturalWidth, img.naturalHeight);
    x.fillStyle = "#fff"; x.fillRect(0, 0, 256, 256);
    x.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, 256, 256);
    return c;
  }, 0.85, done);
  // 본문 사진: 긴 쪽 1600px 이하
  EX.pickImage = (done) => pickFile((img) => {
    const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas"); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
    return c;
  }, 0.88, done);
  EX.newImg = (src) => ({ id: EX.uid(), type: "img", pid: "", text: "", time: "", likes: "", rts: "", src, shape: "orig", wide: true });
  EX.newBlock = (type, pid) => ({ id: EX.uid(), type, pid: pid || "", text: "", time: "", likes: "", rts: "", views: "", title: "", role: "" });
})(window.EX);
