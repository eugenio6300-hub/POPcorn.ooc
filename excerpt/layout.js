/* ============================================================
   layout.js — 이미지 만들기의 뼈대: 글꼴 기다리기 → 모드가 덩어리를 만듦 → 블록 단위로 쪽 나누기 → 그리기
   (모드별 모양은 mode-*.js 에 있어요)
   ============================================================ */
(function (EX) {
  "use strict";
  const $ = EX.$;
  EX.currentPages = [];
  const curMode = () => EX.modes[EX.state.settings.mode] || EX.modes.basic;

  // 블록 단위로 쪽 나누기 (한 장보다 긴 블록만 모드의 split 으로 쪼갬)
  function paginate(mode, layouts, contentH) {
    const pages = [[]]; let used = 0, splits = 0;
    for (const lay of layouts) {
      const queue = [lay];
      while (queue.length) {
        const cur = queue.shift(), page = pages[pages.length - 1];
        const need = cur.h + (page.length ? mode.gap(page[page.length - 1], cur) : 0);
        if (used + need <= contentH) { page.push(cur); used += need; continue; }
        if (page.length) { pages.push([]); used = 0; queue.unshift(cur); continue; }
        const [first, rest] = mode.split(cur, contentH);
        if (!cur.cont) splits++;
        page.push(first); used = first.h;
        if (rest) { pages.push([]); used = 0; queue.unshift(rest); }
      }
    }
    if (!pages[pages.length - 1].length) pages.pop();
    return { pages, splits };
  }

  async function drawPage(mode, canvas, page, env) {
    const H = EX.PAGES[EX.state.settings.page].h;
    canvas.width = EX.W; canvas.height = H;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = mode.bg(); ctx.fillRect(0, 0, EX.W, H);
    ctx.textBaseline = "middle"; ctx.textAlign = "left";
    mode.draw(ctx, page, env);
  }

  // 글꼴이 다 불러와진 뒤에 그려야 모양이 어긋나지 않아요
  async function ensureFonts() {
    const f = EX.fontById(EX.state.settings.font);
    if (!f.web || !document.fonts) return;
    const sample = EX.state.blocks.map((b) => EX.rt.stripTags(b.text || "") + EX.bName(b) + (b.time || "")).join("").slice(0, 4000) + "가나다0123456789@";
    const px = EX.fs();
    const jobs = ["400 " + px + "px " + f.css, "700 " + px + "px " + f.css].map((s) => document.fonts.load(s, sample).catch(() => {}));
    await Promise.race([Promise.all(jobs), EX.sleep(6000)]);
  }

  let renderToken = 0, renderTimer = null;
  EX.changed = () => { EX.saveSoon(); clearTimeout(renderTimer); renderTimer = setTimeout(EX.renderAll, 450); };

  EX.renderAll = async function () {
    const token = ++renderToken, status = $("status"), box = $("preview");
    const S = EX.state, mode = curMode();
    status.className = "";
    if (!S.blocks.some((b) => b.type === "img" || b.text.trim())) {
      box.innerHTML = ""; EX.currentPages = []; status.textContent = "블록에 글이 있으면 여기에 미리보기가 나와요."; return;
    }
    status.textContent = "그리는 중...";
    await ensureFonts();
    if (token !== renderToken) return;
    const imgs = new Map(); // 쓰는 사진·프로필 사진 미리 불러오기
    for (const b of S.blocks) {
      const urls = []; if (b.type === "img") urls.push(b.src); const a = EX.bAvatar(b); if (a) urls.push(a);
      for (const u of urls) if (!imgs.has(u)) { try { imgs.set(u, await EX.loadImg(u)); } catch (e) {} }
    }
    if (token !== renderToken) return;
    const H = EX.PAGES[S.settings.page].h, contentH = H - EX.L.marginY * 2;
    const env = { imgs, ctx: EX.measureCtx, maxH: contentH };
    const { pages, splits } = paginate(mode, mode.layout(env), contentH);
    box.innerHTML = ""; EX.currentPages = [];
    for (let i = 0; i < pages.length; i++) {
      const wrap = document.createElement("div"); wrap.className = "page";
      const cap = document.createElement("div"); cap.className = "page-cap";
      const t = document.createElement("span"); t.textContent = (i + 1) + " / " + pages.length;
      const sv = document.createElement("button"); sv.className = "btn small ghost"; sv.textContent = "이 장 저장";
      const cv = document.createElement("canvas");
      await drawPage(mode, cv, pages[i], env);
      if (token !== renderToken) return;
      sv.onclick = () => cv.toBlob((bl) => EX.download(bl, "발췌_" + EX.pad2(i + 1) + ".png"), "image/png");
      cap.append(t, sv); wrap.append(cap, cv); box.appendChild(wrap);
      EX.currentPages.push(cv);
    }
    status.textContent = "블록 " + S.blocks.filter((b) => b.type === "img" || b.text.trim()).length + "개 → 이미지 " + pages.length + "장" +
      (splits ? " (⚠️ 한 장보다 긴 블록 " + splits + "개는 나눠서 그렸어요. ✂️로 직접 나눠도 돼요.)" : "");
  };
  EX.waitRender = async () => { clearTimeout(renderTimer); await EX.renderAll(); return EX.currentPages.length > 0; };
})(window.EX);
