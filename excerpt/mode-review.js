/* ============================================================
   mode-review.js — ⭐ 리뷰 모드 (상품 소개 + 리뷰 목록)
   블록마다 '📦 상품'(상품명+설명) 또는 '⭐ 리뷰'를 골라요. (안 고르면 첫 대사 블록 = 상품, 나머지 = 리뷰)
   · 상품 블록 바로 아래 사진 블록 = 상품 사진 (없으면 글만 넓게) / 리뷰 바로 아래 사진 = 리뷰 사진
   · 리뷰 글 속 ★☆ (⭐ 포함)는 자동으로 별점으로 떼어내요. 예: "★★★★☆ 배송 빨라요" → 별 4개 + "배송 빨라요"
   · 나레이션 = 회색 안내 상자
   ============================================================ */
(function (EX) {
  "use strict";
  EX.modes = EX.modes || {};
  const { W } = EX, rt = EX.rt;
  const M = 60, COLW = W - M * 2, PHOTO = 330, AV = 84;
  const C = { title: "#111418", text: "#222", desc: "#555b66", gray: "#9aa0ad", line: "#e8e9ed", star: "#ffb400", starOff: "#d9dbe1", strong: "#222", note: "#f3f4f6" };
  const namePx = () => Math.round(EX.fs() * 1.35), nameLH = () => Math.round(namePx() * 1.35);
  const descPx = () => Math.round(EX.fs() * 0.95), descLH = () => Math.round(descPx() * 1.55);
  const starS = () => Math.round(EX.fs() * 0.95), small = () => Math.round(EX.fs() * 0.78), rheadH = () => Math.round(EX.fs() * 2);

  // 별점 떼어내기: 글 속 첫 번째 ★☆ 묶음 → { on: 채운 별, total: 전체 별, text: 별을 뺀 글 }
  EX.splitStars = (raw) => {
    const m = raw.match(/[★☆✩✭⭐]+/u);
    if (!m) return { on: 0, total: 0, text: raw };
    const s = [...m[0]], on = s.filter((c) => c !== "☆" && c !== "✩").length;
    let total = s.length; if (total === on && total <= 5) total = 5; total = Math.min(total, 10);
    const text = (raw.slice(0, m.index) + raw.slice(m.index + m[0].length)).replace(/^[ \t]+|[ \t]+$/gm, "").replace(/^\n+/, "");
    return { on: Math.min(on, total), total, text };
  };
  // 별 하나 그리기 (fill = 0~1 만큼 금색)
  function star(ctx, cx, cy, r, fill) {
    const path = () => { ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } ctx.closePath(); };
    path(); ctx.fillStyle = C.starOff; ctx.fill();
    if (fill > 0) { ctx.save(); ctx.beginPath(); ctx.rect(cx - r, cy - r, r * 2 * Math.min(1, fill), r * 2); ctx.clip(); path(); ctx.fillStyle = C.star; ctx.fill(); ctx.restore(); }
  }
  // 별 줄 그리기 → 그린 너비를 돌려줌
  function stars(ctx, x, mid, on, total, s) { const gap = s * 1.15; for (let i = 0; i < total; i++) star(ctx, x + s / 2 + i * gap, mid, s / 2, Math.max(0, Math.min(1, on - i))); return total * gap; }

  const who = (b) => { const p = EX.profOf(b); return { name: (p && p.name.trim()) || "익명", avatar: EX.bAvatar(b) }; };
  const revH = (l) => (l.rhead ? rheadH() + 8 : 0) + (l.head ? AV + 14 : 0) + l.lines.length * EX.lineH() + (l.final && l.media ? 14 + l.media.h : 0) + 18;

  EX.modes.review = {
    bg: () => "#ffffff",
    gap: (prev, next) => (!prev || !next ? 0 : next.rhead ? 36 : Math.round(EX.blockGap() * 0.6)),

    layout(env) {
      const out = [], items = EX.snsItems(env), capH = env.maxH - 60; let pendingHead = null;
      items.forEach((it, idx) => {
        if (it.t === "nar") { const l = { kind: "nar", lines: rt.wrap(env.ctx, it.b.text.replace(/\s+$/g, ""), COLW - 60, EX.fs()) }; l.h = l.lines.length * EX.lineH() + 24; out.push(l); return; }
        if (it.t === "img") { const md = EX.fitMedia(it.b, it.im, COLW, capH); out.push({ kind: "img", media: md, h: md.h }); return; }
        const b = it.b;
        // 다음 상품이 나오기 전까지의 리뷰 (개수·평균 별점용)
        const following = []; for (let k = idx + 1; k < items.length; k++) { const x = items[k]; if (x.t !== "post") continue; if (EX.boardRole(x.b) === "post") break; following.push(x.b); }
        if (EX.boardRole(b) === "post") {
          const photo = it.media ? { src: it.media.b.src, w: PHOTO, h: PHOTO } : null;
          const tx = photo ? M + PHOTO + 44 : M, tw = photo ? COLW - PHOTO - 44 : COLW;
          const rated = following.map((x) => EX.splitStars(x.text)).filter((s) => s.total);
          const avg = rated.length ? rated.reduce((a, s) => a + (s.on / s.total) * 5, 0) / rated.length : 0;
          const l = { kind: "prod", photo, tx, tw, avg, count: following.length,
            nlines: EX.titleLines(env.ctx, (b.title || "").trim() || "상품명", tw, namePx()),
            dlines: it.hasText ? rt.wrap(env.ctx, b.text.replace(/\s+$/g, ""), tw, descPx()) : [] };
          const textH = l.nlines.length * nameLH() + (l.dlines.length ? 10 + l.dlines.length * descLH() : 0) + (rated.length ? 18 + starS() * 1.4 : 0);
          l.h = Math.round(Math.max(photo ? PHOTO : 0, textH)); out.push(l);
          pendingHead = following.length; return;
        }
        const st = EX.splitStars(b.text.replace(/\s+$/g, "")), w = who(b);
        const l = { kind: "rev", head: true, final: true, name: w.name, avatar: w.avatar, on: st.on, total: st.total, time: (b.time || "").trim(),
          lines: rt.stripTags(st.text).trim() ? rt.wrap(env.ctx, st.text, COLW, EX.fs()) : [],
          media: it.media ? EX.fitMedia(it.media.b, it.media.im, Math.round(COLW * 0.5), capH - 200) : null };
        if (pendingHead !== null) { l.rhead = pendingHead || following.length + 1; pendingHead = null; }
        else if (!out.some((o) => o.kind === "rev")) l.rhead = following.length + 1; // 상품 없이 리뷰만 있을 때
        l.h = revH(l); out.push(l);
      });
      return out;
    },

    split(lay, maxH) {
      const lh = EX.lineH();
      if (lay.kind === "nar") {
        const n = Math.max(1, Math.floor((maxH - 24) / lh));
        const a = Object.assign({}, lay, { lines: lay.lines.slice(0, n) }); a.h = a.lines.length * lh + 24;
        let b = null; if (lay.lines.length > n) { b = Object.assign({}, lay, { cont: true, lines: lay.lines.slice(n) }); b.h = b.lines.length * lh + 24; }
        return [a, b];
      }
      if (lay.kind === "rev") {
        const hd = (lay.rhead ? rheadH() + 8 : 0);
        const [a, b] = EX.splitPost(lay, maxH - hd, revH, AV + 14, lh, 18);
        if (b) { b.rhead = 0; b.h = revH(b); }
        return [a, b];
      }
      return [lay, null];
    },

    draw(ctx, page, env) {
      const lh = EX.lineH(), fs = EX.fs(), fam = EX.fontCss();
      let y = EX.L.marginY + 10, prev = null;
      page.forEach((lay, idx) => {
        y += prev ? this.gap(prev, lay) : 0;
        if (lay.kind === "prod") {
          if (lay.photo) { const im = env.imgs.get(lay.photo.src); if (im) EX.drawCover(ctx, im, M, y, PHOTO, PHOTO, 12); }
          let ty = y;
          lay.nlines.forEach((ln, k) => rt.drawLine(ctx, ln, lay.tx, ty + k * nameLH() + nameLH() / 2, C.title, namePx()));
          ty += lay.nlines.length * nameLH();
          if (lay.dlines.length) { ty += 10; lay.dlines.forEach((ln, k) => rt.drawLine(ctx, ln, lay.tx, ty + k * descLH() + descLH() / 2, C.desc, descPx())); ty += lay.dlines.length * descLH(); }
          if (lay.avg) {
            ty += 18; const mid = ty + starS() * 0.7, w = stars(ctx, lay.tx, mid, lay.avg, 5, starS());
            ctx.font = "700 " + small() + "px " + fam; ctx.fillStyle = C.strong; ctx.fillText(lay.avg.toFixed(1), lay.tx + w + 8, mid);
            const aw = ctx.measureText(lay.avg.toFixed(1)).width; ctx.font = "400 " + small() + "px " + fam; ctx.fillStyle = C.gray; ctx.fillText("· 리뷰 " + lay.count, lay.tx + w + 16 + aw, mid);
          }
        } else if (lay.kind === "img") {
          const im = env.imgs.get(lay.media.src); if (im) EX.drawCover(ctx, im, M, y, lay.media.w, lay.media.h, 12);
        } else if (lay.kind === "nar") {
          ctx.fillStyle = C.note; EX.roundRectPath(ctx, M, y, COLW, lay.h, [14, 14, 14, 14]); ctx.fill();
          lay.lines.forEach((ln, k) => { const w = rt.lineW(ctx, ln, fs); rt.drawLine(ctx, ln, (W - w) / 2, y + 12 + k * lh + lh / 2, "#6b7280", fs); });
        } else { // 리뷰
          let ty = y;
          if (lay.rhead) {
            ctx.fillStyle = C.strong; ctx.fillRect(M, ty, COLW, 3);
            ctx.font = "700 " + Math.round(fs * 0.95) + "px " + fam; ctx.fillText("리뷰 " + lay.rhead, M, ty + rheadH() / 2 + 4);
            ty += rheadH() + 8;
          }
          if (lay.head) {
            EX.drawAvatar(ctx, env.imgs.get(lay.avatar), lay.name, M, ty, AV);
            const mid = ty + AV / 2; ctx.font = "700 " + fs + "px " + fam; ctx.fillStyle = C.title; ctx.fillText(lay.name, M + AV + 18, mid);
            const sx = M + AV + 18 + ctx.measureText(lay.name).width + 22;
            if (lay.total) stars(ctx, sx, mid, lay.on, lay.total, starS());
            if (lay.time) { ctx.font = "400 " + small() + "px " + fam; ctx.fillStyle = C.gray; ctx.textAlign = "right"; ctx.fillText(lay.time, W - M, mid); ctx.textAlign = "left"; }
            ty += AV + 14;
          }
          lay.lines.forEach((ln, k) => rt.drawLine(ctx, ln, M, ty + k * lh + lh / 2, C.text, fs));
          ty += lay.lines.length * lh;
          if (lay.final && lay.media) { const im = env.imgs.get(lay.media.src); if (im) EX.drawCover(ctx, im, M, ty + 14, lay.media.w, lay.media.h, 10); }
          const nxt = page[idx + 1];
          if (nxt && nxt.kind === "rev" && !nxt.cont && !nxt.rhead) { ctx.fillStyle = C.line; ctx.fillRect(M, y + lay.h + this.gap(lay, nxt) / 2 - 1, COLW, 2); }
        }
        y += lay.h; prev = lay;
      });
    },
  };
})(window.EX);
