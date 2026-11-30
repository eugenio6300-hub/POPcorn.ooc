/* ============================================================
   richtext.js — 글자 서식(굵게·기울임·밑줄·형광펜) 읽기, 줄 나누기, 글자 그리기
   글 속에 <b>…</b> <i>…</i> <u>…</u> <hl=#ffd6e5>…</hl> 표시로 저장돼요.
   ============================================================ */
(function (EX) {
  "use strict";
  const TAG_RE = /<\/?(?:b|i|u)>|<hl=#[0-9a-fA-F]{6}>|<\/hl>/g;
  const stripTags = (t) => t.replace(TAG_RE, "");

  // 글을 "글자 하나하나 + 서식" 목록으로 풀기
  function parseRuns(text) {
    const out = []; let b = 0, i = 0, u = 0; const hl = [];
    let last = 0, m; TAG_RE.lastIndex = 0;
    const pushText = (t) => { for (const ch of t) out.push({ ch, b: b > 0, i: i > 0, u: u > 0, hl: hl.length ? hl[hl.length - 1] : "" }); };
    while ((m = TAG_RE.exec(text))) {
      pushText(text.slice(last, m.index)); last = m.index + m[0].length;
      const t = m[0];
      if (t === "<b>") b++; else if (t === "</b>") b = Math.max(0, b - 1);
      else if (t === "<i>") i++; else if (t === "</i>") i = Math.max(0, i - 1);
      else if (t === "<u>") u++; else if (t === "</u>") u = Math.max(0, u - 1);
      else if (t === "</hl>") hl.pop(); else hl.push(t.slice(4, 11));
    }
    pushText(text.slice(last));
    return out;
  }
  // 글자 목록 → 깔끔한 표시가 붙은 글 (선택 위치도 같이 계산)
  function serialize(runs) {
    let out = "", cur = { b: 0, i: 0, u: 0, hl: "" }; const pos = [], endp = [];
    const close = () => { if (cur.hl) out += "</hl>"; if (cur.u) out += "</u>"; if (cur.i) out += "</i>"; if (cur.b) out += "</b>"; cur = { b: 0, i: 0, u: 0, hl: "" }; };
    runs.forEach((r) => {
      const w = { b: r.b ? 1 : 0, i: r.i ? 1 : 0, u: r.u ? 1 : 0, hl: r.hl || "" };
      if (w.b !== cur.b || w.i !== cur.i || w.u !== cur.u || w.hl !== cur.hl) {
        close();
        if (w.b) out += "<b>"; if (w.i) out += "<i>"; if (w.u) out += "<u>"; if (w.hl) out += "<hl=" + w.hl + ">";
        cur = w;
      }
      pos.push(out.length); out += r.ch; endp.push(out.length);
    });
    close();
    return { text: out, pos, endp };
  }

  const runFont = (r, px) => (r.i ? "italic " : "") + (r.b ? "700 " : "400 ") + px + "px " + EX.fontCss();
  const widthCache = new Map();
  function charW(ctx, r, px) {
    const f = runFont(r, px), k = f + "|" + r.ch;
    let w = widthCache.get(k);
    if (w === undefined) { ctx.font = f; w = ctx.measureText(r.ch).width; widthCache.set(k, w); }
    return w;
  }
  const lineW = (ctx, ln, px) => { let w = 0; for (const r of ln) w += charW(ctx, r, px); return w; };

  // 글자 단위로 줄 나누기 (단어 중간에서도 끊김). 줄 하나 = 글자 목록
  // decorate(runs) 를 주면 줄 나누기 전에 글자별 색 같은 걸 덧붙일 수 있어요
  function wrap(ctx, text, maxW, px, decorate) {
    const lines = []; let cur = [], curW = 0;
    const runs = parseRuns(text); if (decorate) decorate(runs);
    for (const r of runs) {
      if (r.ch === "\n") { lines.push(cur); cur = []; curW = 0; continue; }
      const w = charW(ctx, r, px);
      if (cur.length && curW + w > maxW) {
        if (r.ch === " ") { lines.push(cur); cur = []; curW = 0; continue; }
        if (!EX.NO_START.has(r.ch)) { lines.push(cur); cur = [r]; curW = w; continue; }
      }
      cur.push(r); curW += w;
    }
    lines.push(cur);
    return lines;
  }

  // 한 줄 그리기 (x = 왼쪽 끝, mid = 줄 가운데 높이). 형광펜 → 글자 → 밑줄(검정) 순서
  function drawLine(ctx, ln, x0, mid, color, px) {
    if (!ln.length) return;
    const ws = ln.map((r) => charW(ctx, r, px));
    const th = Math.max(2, Math.round(px / 14));
    let x = x0;
    ln.forEach((r, j) => { if (r.hl) { ctx.fillStyle = r.hl; ctx.fillRect(x, mid - px * 0.62, ws[j] + 0.5, px * 1.24); } x += ws[j]; });
    x = x0;
    ln.forEach((r, j) => {
      ctx.font = runFont(r, px); ctx.fillStyle = r.color || color;
      ctx.fillText(r.ch, x, mid);
      x += ws[j];
    });
    x = x0;
    ctx.fillStyle = "#000000";
    ln.forEach((r, j) => { if (r.u) ctx.fillRect(x, mid + px * 0.5, ws[j], th); x += ws[j]; });
  }

  EX.rt = { TAG_RE, stripTags, parseRuns, serialize, runFont, charW, lineW, wrap, drawLine };
  EX.measureCtx = document.createElement("canvas").getContext("2d");
})(window.EX);
