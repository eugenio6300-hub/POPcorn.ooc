/* ============================================================
   mode-board.js — 🗣 익명 커뮤니티 모드 (특정 사이트를 따라 하지 않은 일반적인 익명 게시판)
   블록마다 '📄 글'(제목+본문) 또는 '💬 댓글'을 골라요. (안 고르면 첫 대사 블록 = 글, 나머지 = 댓글)
   그림 순서: 제목 → 닉네임(아이디)·시간·조회 → 본문(+사진) → 추천/비추 → "댓글 N" → 댓글 목록
   · 바로 아래 사진 블록 = 그 글/댓글에 붙는 사진 / 나레이션 = 회색 안내 상자
   ============================================================ */
(function (EX) {
  "use strict";
  EX.modes = EX.modes || {};
  const { W } = EX, rt = EX.rt;
  const M = 44, COLW = W - M * 2;
  const C = { title: "#111418", name: "#2b3a67", gray: "#9aa0ad", text: "#1f2328", line: "#e3e5e8", strong: "#394867", vote: "#5b6475", note: "#f1f3f5", noteText: "#6b7280" };
  const small = () => Math.round(EX.fs() * 0.78), metaH = () => Math.round(EX.fs() * 1.4);
  const titlePx = () => Math.round(EX.fs() * 1.2), titleLH = () => Math.round(titlePx() * 1.4);
  const voteH = () => Math.round(EX.fs() * 2.6), cheadH = () => Math.round(EX.fs() * 1.9);

  // 이 블록이 글인지 댓글인지 (따로 안 골랐으면 첫 대사 블록만 글)
  EX.boardRole = (b) => {
    if (b.role === "post" || b.role === "cmt") return b.role;
    const first = EX.state.blocks.find((x) => x.type === "dlg");
    return first === b ? "post" : "cmt";
  };
  const who = (b) => { const p = EX.profOf(b); return { name: (p && p.name.trim()) || "익명", id: EX.cleanId(p) }; };
  const cmtH = (l) => (l.chead ? cheadH() + 6 : 0) + (l.head ? metaH() : 0) + l.lines.length * EX.lineH() + (l.final && l.media ? 12 + l.media.h : 0) + (l.final && l.votes ? metaH() : 0) + 20;

  EX.modes.board = {
    bg: () => "#ffffff",
    // 같은 글의 조각들(제목·본문·사진·추천)끼리는 촘촘하게, 댓글 사이는 블록 간격의 절반
    gap(prev, next) {
      if (!prev || !next) return 0;
      if (["pbody", "pmedia", "pvote"].includes(next.kind)) return 18;
      if (next.kind === "cmt" && next.chead) return 24;
      return Math.round(EX.blockGap() * 0.5);
    },

    layout(env) {
      const out = [], items = EX.snsItems(env); let pendingHead = 0;
      const capH = env.maxH - 40;
      items.forEach((it, idx) => {
        if (it.t === "nar") { const l = { kind: "nar", lines: rt.wrap(env.ctx, it.b.text.replace(/\s+$/g, ""), COLW - 60, EX.fs()) }; l.h = l.lines.length * EX.lineH() + 24; out.push(l); return; }
        if (it.t === "img") { const md = EX.fitMedia(it.b, it.im, COLW, capH); out.push({ kind: "pmedia", media: md, h: md.h }); return; }
        const b = it.b, w = who(b), text = b.text.replace(/\s+$/g, "");
        if (EX.boardRole(b) === "post") {
          // 제목 + 작성자 줄
          const title = (b.title || "").trim() || "제목 없음";
          const th = { kind: "phead", tlines: EX.titleLines(env.ctx, title, COLW, titlePx()), name: w.name, id: w.id, time: (b.time || "").trim(), views: (b.views || "").trim() };
          th.h = th.tlines.length * titleLH() + 10 + metaH() + 16; out.push(th);
          if (it.hasText) { const l = { kind: "pbody", lines: rt.wrap(env.ctx, text, COLW, EX.fs()) }; l.h = l.lines.length * EX.lineH(); out.push(l); }
          if (it.media) { const md = EX.fitMedia(it.media.b, it.media.im, COLW, capH); out.push({ kind: "pmedia", media: md, h: md.h }); }
          const up = (b.likes || "").trim(), down = (b.rts || "").trim();
          if (up || down) out.push({ kind: "pvote", up, down, h: voteH() });
          // 다음 글이 나오기 전까지의 댓글 수
          let n = 0; for (let k = idx + 1; k < items.length; k++) { const x = items[k]; if (x.t !== "post") continue; if (EX.boardRole(x.b) === "post") break; n++; }
          pendingHead = n; // "댓글 N" 머리줄은 첫 댓글과 붙여서 그려요 (쪽이 넘어가도 떨어지지 않게)
          return;
        }
        const l = { kind: "cmt", head: true, final: true, name: w.name, id: w.id, time: (b.time || "").trim(), votes: (b.likes || "").trim() ? "추천 " + b.likes.trim() : "",
          lines: it.hasText ? rt.wrap(env.ctx, text, COLW, EX.fs()) : [], media: it.media ? EX.fitMedia(it.media.b, it.media.im, Math.round(COLW * 0.6), capH - 120) : null };
        if (pendingHead) { l.chead = pendingHead; pendingHead = 0; }
        l.h = cmtH(l); out.push(l);
      });
      return out;
    },

    split(lay, maxH) {
      const lh = EX.lineH();
      if (lay.kind === "pbody" || lay.kind === "nar") {
        const pad = lay.kind === "nar" ? 24 : 0, n = Math.max(1, Math.floor((maxH - pad) / lh));
        const first = Object.assign({}, lay, { lines: lay.lines.slice(0, n) }); first.h = first.lines.length * lh + pad;
        let rest = null; if (lay.lines.length > n) { rest = Object.assign({}, lay, { cont: true, lines: lay.lines.slice(n) }); rest.h = rest.lines.length * lh + pad; }
        return [first, rest];
      }
      if (lay.kind === "cmt") {
        const hd = lay.chead ? cheadH() + 6 : 0;
        const [a, b] = EX.splitPost(lay, maxH - hd, cmtH, metaH(), lh, 20);
        if (b) { b.chead = 0; b.h = cmtH(b); }
        return [a, b];
      }
      return [lay, null];
    },

    draw(ctx, page, env) {
      const lh = EX.lineH(), fs = EX.fs(), fam = EX.fontCss(), R = EX.roundRectPath;
      const meta = (x, mid, name, id, rightText) => {
        ctx.font = "700 " + Math.round(fs * 0.9) + "px " + fam; ctx.fillStyle = C.name; ctx.fillText(name, x, mid);
        let nx = x + ctx.measureText(name).width + 8; ctx.font = "400 " + small() + "px " + fam; ctx.fillStyle = C.gray;
        if (id) ctx.fillText("(" + id + ")", nx, mid);
        if (rightText) { ctx.textAlign = "right"; ctx.fillText(rightText, W - M, mid); ctx.textAlign = "left"; }
      };
      let y = EX.L.marginY, prev = null;
      page.forEach((lay, idx) => {
        y += prev ? this.gap(prev, lay) : 0;
        if (lay.kind === "phead") {
          ctx.fillStyle = C.strong; ctx.fillRect(M, y, COLW, 4);
          let ty = y + 10;
          lay.tlines.forEach((ln, k) => rt.drawLine(ctx, ln, M, ty + k * titleLH() + titleLH() / 2, C.title, titlePx()));
          ty += lay.tlines.length * titleLH();
          meta(M, ty + metaH() / 2, lay.name, lay.id, [lay.time, lay.views && "조회 " + lay.views].filter(Boolean).join("  ·  "));
          ctx.fillStyle = C.line; ctx.fillRect(M, y + lay.h - 2, COLW, 2);
        } else if (lay.kind === "pbody") {
          lay.lines.forEach((ln, k) => rt.drawLine(ctx, ln, M, y + k * lh + lh / 2, C.text, fs));
        } else if (lay.kind === "pmedia") {
          const im = env.imgs.get(lay.media.src); if (im) EX.drawCover(ctx, im, M, y, lay.media.w, lay.media.h, 10);
        } else if (lay.kind === "pvote") {
          const items = [lay.up && "추천 " + lay.up, lay.down && "비추 " + lay.down].filter(Boolean), bw = 200, gp = 24;
          let x = (W - (items.length * bw + (items.length - 1) * gp)) / 2;
          items.forEach((t, k) => {
            ctx.strokeStyle = k === 0 && lay.up ? C.strong : C.gray; ctx.lineWidth = 3; R(ctx, x, y + 4, bw, lay.h - 8, [16, 16, 16, 16]); ctx.stroke();
            ctx.font = "700 " + Math.round(fs * 0.9) + "px " + fam; ctx.fillStyle = ctx.strokeStyle; ctx.textAlign = "center"; ctx.fillText(t, x + bw / 2, y + lay.h / 2); ctx.textAlign = "left";
            x += bw + gp;
          });
        } else if (lay.kind === "nar") {
          ctx.fillStyle = C.note; R(ctx, M, y, COLW, lay.h, [14, 14, 14, 14]); ctx.fill();
          lay.lines.forEach((ln, k) => { const w = rt.lineW(ctx, ln, fs); rt.drawLine(ctx, ln, (W - w) / 2, y + 12 + k * lh + lh / 2, C.noteText, fs); });
        } else { // 댓글
          let ty = y + 10;
          if (lay.chead) {
            ctx.fillStyle = C.strong; ctx.fillRect(M, y, COLW, 3);
            ctx.font = "700 " + Math.round(fs * 0.9) + "px " + fam; ctx.fillText("댓글 " + lay.chead, M, y + cheadH() / 2 + 3);
            ty += cheadH() + 6;
          }
          if (lay.head) { meta(M, ty + metaH() / 2, lay.name, lay.id, lay.time); ty += metaH(); }
          lay.lines.forEach((ln, k) => rt.drawLine(ctx, ln, M, ty + k * lh + lh / 2, C.text, fs));
          ty += lay.lines.length * lh;
          if (lay.final && lay.media) { ty += 12; const im = env.imgs.get(lay.media.src); if (im) EX.drawCover(ctx, im, M, ty, lay.media.w, lay.media.h, 10); ty += lay.media.h; }
          if (lay.final && lay.votes) { ctx.font = "400 " + small() + "px " + fam; ctx.fillStyle = C.vote; ctx.textAlign = "right"; ctx.fillText(lay.votes, W - M, ty + metaH() / 2); ctx.textAlign = "left"; }
          const nxt = page[idx + 1];
          if (nxt && nxt.kind === "cmt" && !nxt.cont && !nxt.chead) { ctx.fillStyle = C.line; ctx.fillRect(M, y + lay.h + this.gap(lay, nxt) / 2, COLW, 2); }
        }
        y += lay.h; prev = lay;
      });
    },
  };
})(window.EX);
