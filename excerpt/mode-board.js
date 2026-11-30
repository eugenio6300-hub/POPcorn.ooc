/* ============================================================
   mode-board.js — 🗣 익명 커뮤니티 모드 (특정 사이트를 따라 하지 않은 일반적인 익명 게시판 댓글 목록)
   · 대사 블록 = 댓글 1개: 닉네임(아이디) + 시간 / 본문 / 추천·비추
   · 바로 아래 사진 블록 = 그 댓글에 붙는 사진 / 나레이션 = 회색 안내 상자
   · ③ 꾸미기의 '글 제목'을 적으면 맨 위에 제목 막대가 나와요
   · 닉네임·아이디는 프로필에서 (🎲 랜덤 프로필도 가능)
   ============================================================ */
(function (EX) {
  "use strict";
  EX.modes = EX.modes || {};
  const { W } = EX, rt = EX.rt;
  const M = 44, COLW = W - M * 2, PADT = 14, PADB = 14, MEDIA_TOP = 12, VOTE_TOP = 10;
  const C = { name: "#2b3a67", gray: "#9aa0ad", text: "#1f2328", line: "#e3e5e8", bar: "#394867", vote: "#7a8090", note: "#f1f3f5", noteText: "#6b7280" };
  const small = () => Math.round(EX.fs() * 0.78), headH = () => Math.round(EX.fs() * 1.45), voteH = () => Math.round(EX.fs() * 1.2);
  const titlePx = () => Math.round(EX.fs() * 1.15), titleLH = () => Math.round(titlePx() * 1.45);
  const gap = () => Math.round(EX.blockGap() * 0.5); // 댓글 목록은 촘촘하게

  function calc(l) {
    if (l.kind === "title") return l.lines.length * titleLH() + 28;
    if (l.kind === "nar") return l.lines.length * EX.lineH() + 24;
    let h = PADT + (l.head ? headH() : 0) + l.lines.length * EX.lineH() + PADB;
    if (l.final && l.media) h += MEDIA_TOP + l.media.h;
    if (l.final && l.votes) h += VOTE_TOP + voteH();
    return h;
  }

  EX.modes.board = {
    bg: () => "#ffffff",
    gap,

    layout(env) {
      const S = EX.state, out = [];
      if (S.sns.title.trim()) { const l = { kind: "title", lines: EX.titleLines(env.ctx, S.sns.title.trim(), COLW - 48, titlePx()) }; l.h = calc(l); out.push(l); }
      for (const it of EX.snsItems(env)) {
        if (it.t === "nar") { const l = { kind: "nar", lines: rt.wrap(env.ctx, it.b.text.replace(/\s+$/g, ""), COLW - 60, EX.fs()) }; l.h = calc(l); out.push(l); continue; }
        const votesOf = (b) => [b.likes && "추천 " + b.likes.trim(), b.rts && "비추 " + b.rts.trim()].filter(Boolean).join("   ");
        const capOf = (votes) => env.maxH - PADT - PADB - MEDIA_TOP - (votes ? VOTE_TOP + voteH() : 0) - 8;
        if (it.t === "img") {
          const l = { kind: "post", head: false, final: true, votes: "", lines: [], media: EX.fitMedia(it.b, it.im, 720, capOf("")) }; l.h = calc(l); out.push(l); continue;
        }
        const b = it.b, p = EX.profOf(b), votes = votesOf(b);
        const l = {
          kind: "post", head: true, final: true, name: (p && p.name.trim()) || "익명", id: EX.cleanId(p), time: (b.time || "").trim(), votes,
          lines: it.hasText ? rt.wrap(env.ctx, b.text.replace(/\s+$/g, ""), COLW, EX.fs()) : [],
          media: it.media ? EX.fitMedia(it.media.b, it.media.im, 720, capOf(votes)) : null,
        };
        l.h = calc(l); out.push(l);
      }
      return out;
    },

    split(lay, maxH) {
      if (lay.kind === "title") return [lay, null];
      if (lay.kind === "nar") {
        const n = Math.max(1, Math.floor((maxH - 24) / EX.lineH()));
        const first = Object.assign({}, lay, { lines: lay.lines.slice(0, n) }); first.h = calc(first);
        let rest = null; if (lay.lines.length > n) { rest = Object.assign({}, lay, { cont: true, lines: lay.lines.slice(n) }); rest.h = calc(rest); }
        return [first, rest];
      }
      return EX.splitPost(lay, maxH, calc, headH(), EX.lineH(), PADB);
    },

    draw(ctx, page, env) {
      const lh = EX.lineH(), fs = EX.fs(), fam = EX.fontCss(), R = EX.roundRectPath;
      let y = EX.L.marginY;
      page.forEach((lay, idx) => {
        if (lay.kind === "title") {
          ctx.fillStyle = C.bar; R(ctx, M, y, COLW, lay.h, [14, 14, 14, 14]); ctx.fill();
          lay.lines.forEach((ln, k) => rt.drawLine(ctx, ln, M + 24, y + 14 + k * titleLH() + titleLH() / 2, "#ffffff", titlePx()));
        } else if (lay.kind === "nar") {
          ctx.fillStyle = C.note; R(ctx, M, y, COLW, lay.h, [14, 14, 14, 14]); ctx.fill();
          lay.lines.forEach((ln, k) => { const w = rt.lineW(ctx, ln, fs); rt.drawLine(ctx, ln, (W - w) / 2, y + 12 + k * lh + lh / 2, C.noteText, fs); });
        } else {
          let ty = y + PADT;
          if (lay.head) {
            const mid = ty + headH() / 2; ctx.font = "700 " + fs + "px " + fam; ctx.fillStyle = C.name; ctx.fillText(lay.name, M, mid);
            let x = M + ctx.measureText(lay.name).width + 10; ctx.font = "400 " + small() + "px " + fam; ctx.fillStyle = C.gray;
            if (lay.id) { const t = "(" + lay.id + ")"; ctx.fillText(t, x, mid); }
            if (lay.time) { ctx.textAlign = "right"; ctx.fillText(lay.time, W - M, mid); ctx.textAlign = "left"; }
            ty += headH();
          }
          lay.lines.forEach((ln, k) => rt.drawLine(ctx, ln, M, ty + k * lh + lh / 2, C.text, fs));
          let cy = ty + lay.lines.length * lh;
          if (lay.final && lay.media) {
            cy += MEDIA_TOP; const im = env.imgs.get(lay.media.src); if (im) EX.drawCover(ctx, im, M, cy, lay.media.w, lay.media.h, 10); cy += lay.media.h;
          }
          if (lay.final && lay.votes) {
            cy += VOTE_TOP; ctx.font = "400 " + small() + "px " + fam; ctx.fillStyle = C.vote; ctx.textAlign = "right"; ctx.fillText(lay.votes, W - M, cy + voteH() / 2); ctx.textAlign = "left";
          }
        }
        const nxt = page[idx + 1]; // 댓글 사이 가는 줄
        if (nxt && lay.kind === "post" && nxt.kind === "post" && !nxt.cont) { ctx.fillStyle = C.line; ctx.fillRect(M, y + lay.h + gap() / 2 - 1, COLW, 2); }
        y += lay.h + gap();
      });
    },
  };
})(window.EX);
