/* ============================================================
   mode-ch2.js — 📜 2ch 스레드 모드 (일본 익명 게시판 스레드 모양)
   · 스레드 제목(③ 꾸미기) → 번호 + 名前：이름 시간 ID:아이디 → 들여 쓴 본문
   · 이름이 비어 있거나 '익명'이면 기본 이름 "名無しさん"으로 나와요
   · 시간은 블록의 '시간' 칸에 적은 글자 그대로, ID 는 프로필의 아이디
   · 바로 아래 사진 블록 = 그 글에 붙는 사진 / 나레이션 = 회색 ※ 줄
   ============================================================ */
(function (EX) {
  "use strict";
  EX.modes = EX.modes || {};
  const { W } = EX, rt = EX.rt;
  const M = 40, IND = 44, COLW = W - M * 2, PADB = 8, MEDIA_TOP = 10;
  const C = { bg: "#efefef", text: "#000000", name: "#117743", gray: "#666666", title: "#c40000", line: "#999999" };
  const hPx = () => Math.round(EX.fs() * 0.85), headH = () => Math.round(EX.fs() * 1.35);
  const titlePx = () => Math.round(EX.fs() * 1.25), titleLH = () => Math.round(titlePx() * 1.4);
  const gap = () => Math.round(EX.blockGap() * 0.7);

  function calc(l) {
    if (l.kind === "title") return l.lines.length * titleLH() + 18;
    let h = l.lines.length * EX.lineH() + (l.kind === "post" ? PADB + (l.head ? headH() : 0) : 0);
    if (l.final && l.media) h += MEDIA_TOP + l.media.h;
    return h;
  }

  EX.modes.ch2 = {
    bg: () => C.bg,
    gap,

    layout(env) {
      const S = EX.state, out = []; let n = 0;
      if (S.sns.title.trim()) { const l = { kind: "title", lines: EX.titleLines(env.ctx, S.sns.title.trim(), COLW, titlePx()) }; l.h = calc(l); out.push(l); }
      const capH = env.maxH - PADB - MEDIA_TOP - 8;
      for (const it of EX.snsItems(env)) {
        if (it.t === "nar") { const l = { kind: "nar", lines: rt.wrap(env.ctx, "※ " + it.b.text.replace(/\s+$/g, ""), COLW - IND, EX.fs()) }; l.h = calc(l); out.push(l); continue; }
        if (it.t === "img") { const l = { kind: "post", head: false, final: true, lines: [], media: EX.fitMedia(it.b, it.im, COLW - IND, capH) }; l.h = calc(l); out.push(l); continue; }
        const b = it.b, p = EX.profOf(b); n++;
        const l = {
          kind: "post", head: true, final: true, num: n, time: (b.time || "").trim(), id: EX.cleanId(p),
          name: EX.isAnonName(p && p.name) ? "名無しさん" : p.name.trim(),
          lines: it.hasText ? rt.wrap(env.ctx, b.text.replace(/\s+$/g, ""), COLW - IND, EX.fs()) : [],
          media: it.media ? EX.fitMedia(it.media.b, it.media.im, COLW - IND, capH) : null,
        };
        l.h = calc(l); out.push(l);
      }
      return out;
    },

    split(lay, maxH) {
      if (lay.kind === "title") return [lay, null];
      if (lay.kind === "nar") {
        const n = Math.max(1, Math.floor(maxH / EX.lineH()));
        const first = Object.assign({}, lay, { lines: lay.lines.slice(0, n) }); first.h = calc(first);
        let rest = null; if (lay.lines.length > n) { rest = Object.assign({}, lay, { cont: true, lines: lay.lines.slice(n) }); rest.h = calc(rest); }
        return [first, rest];
      }
      return EX.splitPost(lay, maxH, calc, headH(), EX.lineH(), PADB);
    },

    draw(ctx, page, env) {
      const lh = EX.lineH(), fs = EX.fs(), fam = EX.fontCss();
      let y = EX.L.marginY;
      page.forEach((lay) => {
        if (lay.kind === "title") {
          lay.lines.forEach((ln, k) => rt.drawLine(ctx, ln, M, y + k * titleLH() + titleLH() / 2, C.title, titlePx()));
          ctx.fillStyle = C.line; ctx.fillRect(M, y + lay.h - 6, COLW, 2);
        } else if (lay.kind === "nar") {
          lay.lines.forEach((ln, k) => rt.drawLine(ctx, ln, M + IND, y + k * lh + lh / 2, C.gray, fs));
        } else {
          let ty = y;
          if (lay.head) { // 1 名前：名無しさん 시간 ID:xxxx
            const mid = y + headH() / 2; let x = M;
            const seg = (t, color, bold) => { if (!t) return; ctx.font = (bold ? "700 " : "400 ") + hPx() + "px " + fam; ctx.fillStyle = color; ctx.fillText(t, x, mid); x += ctx.measureText(t).width; };
            seg(lay.num + " ", C.text, true); seg("名前：", C.text, false); seg(lay.name, C.name, true);
            if (lay.time) seg(" " + lay.time, C.text, false);
            if (lay.id) seg(" ID:" + lay.id, C.text, false);
            ty = y + headH();
          }
          lay.lines.forEach((ln, k) => rt.drawLine(ctx, ln, M + IND, ty + k * lh + lh / 2, C.text, fs));
          if (lay.final && lay.media) {
            const my = ty + lay.lines.length * lh + MEDIA_TOP, im = env.imgs.get(lay.media.src);
            if (im) EX.drawCover(ctx, im, M + IND, my, lay.media.w, lay.media.h, 0);
          }
        }
        y += lay.h + gap();
      });
    },
  };
})(window.EX);
