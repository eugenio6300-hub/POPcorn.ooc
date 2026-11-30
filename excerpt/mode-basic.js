/* ============================================================
   mode-basic.js — 📝 기본 모드 (프로필 사진 + 이름 + 글, 흰 배경)
   각 모드 파일은 같은 모양(bg / layout / split / gap / draw)을 갖고 있어요.
   ============================================================ */
(function (EX) {
  "use strict";
  EX.modes = EX.modes || {};
  const { W, L } = EX, rt = EX.rt;
  const TEXT_X = L.marginX + L.avatar + L.gap;          // 글이 시작하는 x
  const TEXT_W = W - L.marginX - L.rightPad - TEXT_X;   // 글이 들어가는 폭
  const nameH = () => EX.lineH();
  const nameGap = () => Math.round(EX.fs() * 0.2);
  const SHAPE_RATIO = { land: 3 / 2, port: 2 / 3, sq: 1 };
  EX.SHAPE_RATIO = SHAPE_RATIO;

  function calcH(lay) {
    const th = lay.lines.length * EX.lineH();
    if (lay.type === "dlg" && lay.header) return Math.max(L.avatar, (lay.name ? nameH() + nameGap() : 0) + th);
    return th;
  }

  EX.modes.basic = {
    bg: () => "#ffffff",
    gap: () => EX.blockGap(),

    // 블록 → 그릴 덩어리 목록 (높이 h 포함)
    layout(env) {
      const out = [];
      for (const b of EX.state.blocks) {
        if (b.type === "img") {
          const im = env.imgs.get(b.src); if (!im) continue;
          const ratio = SHAPE_RATIO[b.shape] || im.naturalWidth / im.naturalHeight;
          const colX = b.wide ? L.marginX : TEXT_X, colW = b.wide ? W - L.marginX * 2 : W - L.marginX - TEXT_X;
          let dw = colW, dh = dw / ratio;
          if (dh > env.maxH) { dh = env.maxH; dw = dh * ratio; }
          out.push({ type: "img", src: b.src, x: colX + (colW - dw) / 2, w: Math.round(dw), h: Math.round(dh), lines: [], header: false });
          continue;
        }
        const text = b.text.replace(/\s+$/g, "");
        if (!rt.stripTags(text).trim()) continue;
        const lay = { type: b.type, name: EX.bName(b), avatar: EX.bAvatar(b), header: b.type === "dlg", lines: rt.wrap(env.ctx, text, TEXT_W, EX.fs()) };
        lay.h = calcH(lay);
        out.push(lay);
      }
      return out;
    },

    // 한 장보다 긴 글 블록만 줄 단위로 쪼갬
    split(lay, maxH) {
      const headH = lay.type === "dlg" && lay.header && lay.name ? nameH() + nameGap() : 0;
      const n = Math.max(1, Math.floor((maxH - headH) / EX.lineH()));
      const first = Object.assign({}, lay, { lines: lay.lines.slice(0, n) }); first.h = calcH(first);
      let rest = null;
      if (lay.lines.length > n) { rest = Object.assign({}, lay, { header: false, cont: true, lines: lay.lines.slice(n) }); rest.h = calcH(rest); }
      return [first, rest];
    },

    draw(ctx, page, env) {
      const lh = EX.lineH(), fs = EX.fs(), S = EX.state.settings;
      let y = L.marginY;
      for (const lay of page) {
        if (lay.type === "img") {
          const im = env.imgs.get(lay.src);
          if (im) EX.drawCover(ctx, im, lay.x, y, lay.w, lay.h, 0);
          y += lay.h + this.gap(); continue;
        }
        const isDlg = lay.type === "dlg";
        const color = isDlg ? S.dlgColor : S.narColor;
        let ty = y;
        if (isDlg && lay.header) {
          EX.drawAvatar(ctx, env.imgs.get(lay.avatar), lay.name, L.marginX, y, L.avatar);
          if (lay.name) {
            ctx.fillStyle = color; ctx.font = "700 " + fs + "px " + EX.fontCss();
            ctx.fillText(lay.name, TEXT_X, y + nameH() / 2);
            ty = y + nameH() + nameGap();
          }
        }
        lay.lines.forEach((ln, k) => rt.drawLine(ctx, ln, TEXT_X, ty + k * lh + lh / 2, color, fs));
        y += lay.h + this.gap();
      }
    },
  };

  // ---- 모드들이 같이 쓰는 그리기 도구 ----
  // 사진을 칸에 꽉 채워(가운데 기준으로 잘라) 그리기. r > 0 이면 모서리를 둥글게
  EX.drawCover = (ctx, im, x, y, w, h, r) => {
    const target = w / h, nat = im.naturalWidth / im.naturalHeight;
    let sx = 0, sy = 0, sw = im.naturalWidth, sh = im.naturalHeight;
    if (nat > target) { sw = im.naturalHeight * target; sx = (im.naturalWidth - sw) / 2; } else { sh = im.naturalWidth / target; sy = (im.naturalHeight - sh) / 2; }
    ctx.save();
    if (r > 0) { EX.roundRectPath(ctx, x, y, w, h, [r, r, r, r]); ctx.clip(); }
    ctx.drawImage(im, sx, sy, sw, sh, x, y, w, h);
    ctx.restore();
  };
  // 둥근 사각형 길 (radii = [왼위, 오른위, 오른아래, 왼아래])
  EX.roundRectPath = (ctx, x, y, w, h, radii) => {
    const [a, b, c, d] = radii.map((r) => Math.max(0, Math.min(r, w / 2, h / 2)));
    ctx.beginPath(); ctx.moveTo(x + a, y); ctx.lineTo(x + w - b, y); ctx.arcTo(x + w, y, x + w, y + b, b);
    ctx.lineTo(x + w, y + h - c); ctx.arcTo(x + w, y + h, x + w - c, y + h, c);
    ctx.lineTo(x + d, y + h); ctx.arcTo(x, y + h, x, y + h - d, d);
    ctx.lineTo(x, y + a); ctx.arcTo(x, y, x + a, y, a); ctx.closePath();
  };
  // 동그란 프로필 (사진이 없으면 회색 + 이름 첫 글자)
  EX.drawAvatar = (ctx, im, name, x, y, size) => {
    const cx = x + size / 2, cy = y + size / 2;
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, size / 2, 0, Math.PI * 2); ctx.closePath(); ctx.clip();
    if (im) ctx.drawImage(im, x, y, size, size); else { ctx.fillStyle = "#717a91"; ctx.fillRect(x, y, size, size); }
    ctx.restore();
    if (!im && name) {
      ctx.fillStyle = "#ffffff"; ctx.font = "700 " + Math.round(size * 0.45) + "px " + EX.fontCss(); ctx.textAlign = "center";
      ctx.fillText(EX.firstChar(name), cx, cy + 2); ctx.textAlign = "left";
    }
  };
})(window.EX);
