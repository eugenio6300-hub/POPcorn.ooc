/* ============================================================
   mode-twitter.js — 🐦 트위터풍 모드 (트윗 카드를 세로로 이어 붙임)
   · 대사 블록 = 트윗 1개 (프로필 사진·이름·@아이디, 본문, 시간, 답글/리트윗/좋아요/공유 줄)
   · 대사 블록 바로 아래의 사진 블록 = 그 트윗에 붙는 사진
   · 나레이션 블록 = 카드 없이 회색 글자 한 줄 (설명·구분용)
   · 좋아요/리트윗 숫자와 시간은 각 블록에서 직접 입력 (비워두면 숫자는 안 보임)
   · #해시태그, @멘션은 파란색 / 실제 트위터 로고는 쓰지 않아요
   ============================================================ */
(function (EX) {
  "use strict";
  EX.modes = EX.modes || {};
  const { W } = EX, rt = EX.rt;
  const AV = 96, M = 40, X0 = M + AV + 20, COLW = W - M - X0;
  const C = { text: "#0f1419", gray: "#536471", link: "#1d9bf0", line: "#eff3f4" };
  const headH = () => Math.round(EX.fs() * 1.55);
  const actH = () => Math.round(EX.fs() * 1.5);
  const MEDIA_TOP = 14, ACT_TOP = 14, PAD_BOTTOM = 6;

  // #해시태그, @멘션 글자를 파랗게
  function markLinks(runs) {
    const plain = runs.map((r) => r.ch).join(""), re = /[#@][A-Za-z0-9_가-힣]+/g; let m;
    while ((m = re.exec(plain))) {
      const s = [...plain.slice(0, m.index)].length, e = s + [...m[0]].length;
      for (let k = s; k < e && k < runs.length; k++) runs[k].color = C.link;
    }
  }
  function calcH(l) {
    let h = (l.head ? headH() : 0) + l.lines.length * EX.lineH() + PAD_BOTTOM;
    if (l.final && l.media) h += MEDIA_TOP + l.media.h;
    if (l.final && l.actions) h += ACT_TOP + actH();
    return h;
  }
  const mediaFor = (b, im, maxH) => {
    const ratio = EX.SHAPE_RATIO[b.shape] || im.naturalWidth / im.naturalHeight;
    const cap = maxH - MEDIA_TOP - ACT_TOP - actH() - PAD_BOTTOM - 8; // 사진만 담은 카드도 한 장에 들어가게
    let w = COLW, h = w / ratio;
    if (h > cap) { h = cap; w = h * ratio; }
    return { src: b.src, w: Math.round(w), h: Math.round(h) };
  };

  // ---- 아이콘 (직접 그린 단순한 모양) ----
  function icon(ctx, kind, x, y, s) {
    ctx.save(); ctx.strokeStyle = C.gray; ctx.lineWidth = Math.max(2, s / 11); ctx.lineCap = "round"; ctx.lineJoin = "round";
    const arrow = (ax, ay, dir) => { ctx.beginPath(); ctx.moveTo(ax - dir * s * 0.16, ay - s * 0.14); ctx.lineTo(ax, ay); ctx.lineTo(ax - dir * s * 0.16, ay + s * 0.14); ctx.stroke(); };
    if (kind === "reply") {
      EX.roundRectPath(ctx, x, y + s * 0.08, s * 1.1, s * 0.72, [s * 0.2, s * 0.2, s * 0.2, s * 0.2]); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + s * 0.3, y + s * 0.8); ctx.lineTo(x + s * 0.3, y + s * 1.02); ctx.lineTo(x + s * 0.52, y + s * 0.8); ctx.stroke();
    } else if (kind === "rt") {
      ctx.beginPath(); ctx.moveTo(x + s * 0.05, y + s * 0.3); ctx.lineTo(x + s * 1.0, y + s * 0.3); ctx.stroke(); arrow(x + s * 1.0, y + s * 0.3, 1);
      ctx.beginPath(); ctx.moveTo(x + s * 1.05, y + s * 0.72); ctx.lineTo(x + s * 0.1, y + s * 0.72); ctx.stroke(); arrow(x + s * 0.1, y + s * 0.72, -1);
    } else if (kind === "like") {
      ctx.beginPath(); const cx = x + s * 0.55, top = y + s * 0.28;
      ctx.moveTo(cx, y + s * 0.95);
      ctx.bezierCurveTo(cx - s * 0.75, y + s * 0.5, cx - s * 0.5, top - s * 0.32, cx, top + s * 0.08);
      ctx.bezierCurveTo(cx + s * 0.5, top - s * 0.32, cx + s * 0.75, y + s * 0.5, cx, y + s * 0.95);
      ctx.stroke();
    } else { // share
      ctx.beginPath(); ctx.moveTo(x + s * 0.55, y + s * 0.65); ctx.lineTo(x + s * 0.55, y + s * 0.05); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + s * 0.3, y + s * 0.28); ctx.lineTo(x + s * 0.55, y + s * 0.03); ctx.lineTo(x + s * 0.8, y + s * 0.28); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + s * 0.1, y + s * 0.5); ctx.lineTo(x + s * 0.1, y + s * 0.95); ctx.lineTo(x + s * 1.0, y + s * 0.95); ctx.lineTo(x + s * 1.0, y + s * 0.5); ctx.stroke();
    }
    ctx.restore();
  }

  EX.modes.twitter = {
    bg: () => "#ffffff",
    gap: () => EX.blockGap(),

    layout(env) {
      const out = [], blocks = EX.state.blocks;
      for (let i = 0; i < blocks.length; i++) {
        const b = blocks[i];
        if (b.type === "nar") {
          const text = b.text.replace(/\s+$/g, ""); if (!rt.stripTags(text).trim()) continue;
          const lay = { kind: "twnar", lines: rt.wrap(env.ctx, text, COLW, EX.fs()) }; lay.h = lay.lines.length * EX.lineH(); out.push(lay); continue;
        }
        if (b.type === "img") { // 앞 블록에 붙지 못한 사진 = 사진만 있는 카드
          const im = env.imgs.get(b.src); if (!im) continue;
          const lay = { kind: "tw", head: false, final: true, actions: false, lines: [], media: mediaFor(b, im, env.maxH) }; lay.h = calcH(lay); out.push(lay); continue;
        }
        const text = b.text.replace(/\s+$/g, ""), hasText = !!rt.stripTags(text).trim();
        let media = null; const nx = blocks[i + 1];
        if (nx && nx.type === "img") { const im = env.imgs.get(nx.src); if (im) media = mediaFor(nx, im, env.maxH); i++; } // 바로 아래 사진은 이 트윗에 붙임
        if (!hasText && !media) continue;
        const lay = {
          kind: "tw", head: true, final: true, actions: true, name: EX.bName(b), avatar: EX.bAvatar(b),
          handle: (EX.profOf(b) && EX.profOf(b).handle || "").trim().replace(/^@?/, "@"), time: (b.time || "").trim(), likes: (b.likes || "").trim(), rts: (b.rts || "").trim(),
          lines: hasText ? rt.wrap(env.ctx, text, COLW, EX.fs(), markLinks) : [], media,
        };
        if (lay.handle === "@") lay.handle = "";
        lay.h = calcH(lay); out.push(lay);
      }
      return out;
    },

    // 한 장보다 긴 트윗: 글 → (사진 + 버튼 줄) 순서로 나눔
    split(lay, maxH) {
      if (lay.kind === "twnar") {
        const n = Math.max(1, Math.floor(maxH / EX.lineH()));
        const first = Object.assign({}, lay, { lines: lay.lines.slice(0, n) }); first.h = first.lines.length * EX.lineH();
        let rest = null; if (lay.lines.length > n) { rest = Object.assign({}, lay, { cont: true, lines: lay.lines.slice(n) }); rest.h = rest.lines.length * EX.lineH(); }
        return [first, rest];
      }
      const hd = lay.head ? headH() : 0;
      const n = Math.max(1, Math.floor((maxH - hd - PAD_BOTTOM) / EX.lineH()));
      if (lay.lines.length > n) {
        const first = Object.assign({}, lay, { lines: lay.lines.slice(0, n), final: false }); first.h = calcH(first);
        const rest = Object.assign({}, lay, { head: false, cont: true, lines: lay.lines.slice(n) }); rest.h = calcH(rest);
        return [first, rest];
      }
      if (lay.lines.length && (lay.media || lay.actions)) { // 글은 들어가는데 사진·버튼 줄이 넘침 → 따로 나눔
        const first = Object.assign({}, lay, { final: false }); first.h = calcH(first);
        const rest = Object.assign({}, lay, { head: false, cont: true, lines: [] }); rest.h = calcH(rest);
        return [first, rest];
      }
      return [lay, null];
    },

    draw(ctx, page, env) {
      const lh = EX.lineH(), fs = EX.fs(), fam = EX.fontCss();
      let y = EX.L.marginY;
      page.forEach((lay, idx) => {
        if (lay.kind === "twnar") {
          lay.lines.forEach((ln, k) => rt.drawLine(ctx, ln, X0, y + k * lh + lh / 2, C.gray, fs));
        } else {
          let ty = y;
          if (lay.head) {
            EX.drawAvatar(ctx, env.imgs.get(lay.avatar), lay.name, M, y + 4, AV);
            const mid = y + headH() / 2; let x = X0;
            if (lay.name) { ctx.font = "700 " + fs + "px " + fam; ctx.fillStyle = C.text; ctx.fillText(lay.name, x, mid); x += ctx.measureText(lay.name).width + 10; }
            const px2 = Math.round(fs * 0.92); ctx.font = "400 " + px2 + "px " + fam; ctx.fillStyle = C.gray;
            const meta = [lay.handle, lay.time].filter(Boolean).join(" · ");
            if (meta) ctx.fillText(meta, x, mid);
            ty = y + headH();
          }
          lay.lines.forEach((ln, k) => rt.drawLine(ctx, ln, X0, ty + k * lh + lh / 2, C.text, fs));
          let cy = ty + lay.lines.length * lh;
          if (lay.final && lay.media) {
            cy += MEDIA_TOP; const im = env.imgs.get(lay.media.src);
            if (im) { ctx.save(); EX.drawCover(ctx, im, X0, cy, lay.media.w, lay.media.h, 28); ctx.strokeStyle = C.line; ctx.lineWidth = 2; EX.roundRectPath(ctx, X0, cy, lay.media.w, lay.media.h, [28, 28, 28, 28]); ctx.stroke(); ctx.restore(); }
            cy += lay.media.h;
          }
          if (lay.final && lay.actions) {
            cy += ACT_TOP; const s = Math.round(fs * 0.95), mid = cy + actH() / 2, sp = (COLW - 70) / 3, px3 = Math.round(fs * 0.85);
            [["reply", ""], ["rt", lay.rts], ["like", lay.likes], ["share", ""]].forEach(([kind, cnt], i) => {
              const ix = X0 + i * sp; icon(ctx, kind, ix, mid - s / 2, s);
              if (cnt) { ctx.font = "400 " + px3 + "px " + fam; ctx.fillStyle = C.gray; ctx.fillText(cnt, ix + s * 1.25 + 8, mid); }
            });
          }
        }
        // 카드와 카드 사이 가는 줄
        const nxt = page[idx + 1];
        if (nxt && lay.kind === "tw" && nxt.kind === "tw" && !nxt.cont) {
          ctx.fillStyle = C.line; ctx.fillRect(0, y + lay.h + this.gap() / 2 - 1, W, 2);
        }
        y += lay.h + this.gap();
      });
    },
  };
})(window.EX);
