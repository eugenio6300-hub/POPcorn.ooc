/* ============================================================
   mode-messenger.js — 💬 메신저 모드 (말풍선)
   · 프로필에서 "나(내 말풍선)"을 체크하면 오른쪽, 아니면 왼쪽(상대)
   · 같은 사람이 이어서 말하면 사진·이름은 처음 한 번만
   · 나레이션 = 가운데 안내 문구 / 시간은 블록의 '시간' 칸에 적은 글자 그대로
   ============================================================ */
(function (EX) {
  "use strict";
  EX.modes = EX.modes || {};
  const { W } = EX, rt = EX.rt;
  const AV = 88, M = 40, PADX = 22, PADY = 14, RAD = 26, BUBBLE_MAX = 640, HEADGAP = 16, X0 = M + AV + HEADGAP;
  const bubLH = () => Math.round(EX.fs() * 1.5);
  const namePx = () => Math.round(EX.fs() * 0.82);
  const timePx = () => Math.round(EX.fs() * 0.6);
  const nameBlockH = () => Math.round(namePx() * 1.3) + 6;

  const lum = (hex) => { const n = parseInt(hex.slice(1), 16), f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(n >> 16) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255); };
  const textOn = (hex) => (lum(hex) > 0.4 ? "#111111" : "#ffffff");
  const bgLight = () => lum(EX.state.msg.bg) > 0.4;
  const sideOf = (b) => { const p = EX.profOf(b); return p && p.me ? "me" : "other"; };

  function sizeBub(lay, ctx) { // 말풍선 크기 계산
    let mw = 0; for (const ln of lay.lines) mw = Math.max(mw, rt.lineW(ctx, ln, EX.fs()));
    lay.bw = Math.min(BUBBLE_MAX, Math.ceil(mw) + PADX * 2);
    lay.bh = lay.lines.length * bubLH() + PADY * 2;
    const headH = lay.head && lay.name ? nameBlockH() : 0;
    lay.h = lay.kind === "nar" ? lay.bh : Math.max(headH + lay.bh, lay.head ? AV : 0);
  }
  function sizeNar(lay, ctx) {
    let mw = 0; for (const ln of lay.lines) mw = Math.max(mw, rt.lineW(ctx, ln, Math.round(EX.fs() * 0.85)));
    lay.bw = Math.ceil(mw) + 40; lay.bh = lay.lines.length * Math.round(EX.fs() * 1.4) + 20; lay.h = lay.bh;
  }

  EX.modes.messenger = {
    bg: () => EX.state.msg.bg,
    // 같은 사람이 이어 말하면 간격을 좁게
    gap(prev, next) { const g = EX.blockGap(); return prev && next && prev.key && prev.key === next.key ? Math.max(6, Math.round(g * 0.3)) : g; },

    layout(env) {
      const out = []; let prevKey = "";
      const msg = EX.state.msg;
      for (const b of EX.state.blocks) {
        if (b.type === "nar") {
          const text = b.text.replace(/\s+$/g, ""); if (!rt.stripTags(text).trim()) continue;
          const lay = { kind: "nar", key: "", lines: rt.wrap(env.ctx, text, 740, Math.round(EX.fs() * 0.85)) };
          sizeNar(lay, env.ctx); out.push(lay); prevKey = ""; continue;
        }
        const side = b.type === "img" && !b.pid ? "center" : sideOf(b);
        const key = side === "center" ? "" : side + ":" + (b.pid || "");
        const first = key !== prevKey; prevKey = key;
        const common = { side, key, first, head: side === "other" && first, name: EX.bName(b), avatar: EX.bAvatar(b), time: (b.time || "").trim() };
        if (b.type === "img") {
          const im = env.imgs.get(b.src); if (!im) continue;
          const ratio = EX.SHAPE_RATIO[b.shape] || im.naturalWidth / im.naturalHeight;
          const colW = b.wide ? 700 : 480;
          let dw = Math.min(colW, W - M * 2), dh = dw / ratio;
          if (dh > env.maxH) { dh = env.maxH; dw = dh * ratio; }
          const lay = Object.assign({ kind: "img", src: b.src, bw: Math.round(dw), bh: Math.round(dh) }, common);
          lay.h = Math.max((lay.head && lay.name ? nameBlockH() : 0) + lay.bh, lay.head ? AV : 0);
          out.push(lay); continue;
        }
        const text = b.text.replace(/\s+$/g, ""); if (!rt.stripTags(text).trim()) continue;
        const fill = side === "me" ? msg.me : msg.other;
        const lay = Object.assign({ kind: "bub", fill, tcolor: textOn(fill), lines: rt.wrap(env.ctx, text, BUBBLE_MAX - PADX * 2, EX.fs()) }, common);
        sizeBub(lay, env.ctx); out.push(lay);
      }
      return out;
    },

    split(lay, maxH) {
      if (lay.kind === "img") return [lay, null];
      const lh = lay.kind === "nar" ? Math.round(EX.fs() * 1.4) : bubLH();
      const pad = lay.kind === "nar" ? 20 : PADY * 2;
      const headH = lay.kind === "bub" && lay.head && lay.name ? nameBlockH() : 0;
      const n = Math.max(1, Math.floor((maxH - headH - pad) / lh));
      const ctx = EX.measureCtx;
      const first = Object.assign({}, lay, { lines: lay.lines.slice(0, n), time: "" });
      (lay.kind === "nar" ? sizeNar : sizeBub)(first, ctx);
      let rest = null;
      if (lay.lines.length > n) {
        rest = Object.assign({}, lay, { lines: lay.lines.slice(n), head: false, first: false, cont: true });
        (lay.kind === "nar" ? sizeNar : sizeBub)(rest, ctx);
      }
      return [first, rest];
    },

    draw(ctx, page, env) {
      const msg = EX.state.msg, light = bgLight();
      const subColor = light ? "#6b7280" : "#a9aebf", nameColor = light ? "#3c4150" : "#e3e6f0";
      let y = EX.L.marginY, prev = null;
      for (const lay of page) {
        y += prev ? this.gap(prev, lay) : 0;
        if (lay.kind === "nar") {
          const px = Math.round(EX.fs() * 0.85), lh = Math.round(EX.fs() * 1.4), x = (W - lay.bw) / 2;
          ctx.fillStyle = light ? "rgba(0,0,0,0.10)" : "rgba(255,255,255,0.14)";
          EX.roundRectPath(ctx, x, y, lay.bw, lay.bh, [Math.min(28, lay.bh / 2), Math.min(28, lay.bh / 2), Math.min(28, lay.bh / 2), Math.min(28, lay.bh / 2)]); ctx.fill();
          lay.lines.forEach((ln, k) => { const lw = rt.lineW(ctx, ln, px); rt.drawLine(ctx, ln, (W - lw) / 2, y + 10 + k * lh + lh / 2, light ? "#4b5060" : "#dfe2ee", px); });
        } else {
          const me = lay.side === "me";
          const headH = lay.head && lay.name ? nameBlockH() : 0;
          if (lay.head) {
            EX.drawAvatar(ctx, env.imgs.get(lay.avatar), lay.name, M, y, AV);
            if (lay.name) { ctx.fillStyle = nameColor; ctx.font = "700 " + namePx() + "px " + EX.fontCss(); ctx.fillText(lay.name, X0, y + nameBlockH() / 2 - 2); }
          }
          const bx = lay.side === "center" ? (W - lay.bw) / 2 : me ? W - M - lay.bw : X0, by = y + headH;
          if (lay.kind === "img") {
            const im = env.imgs.get(lay.src); if (im) EX.drawCover(ctx, im, bx, by, lay.bw, lay.bh, 24);
          } else {
            const small = 6, r = lay.first ? (me ? [RAD, small, RAD, RAD] : [small, RAD, RAD, RAD]) : [RAD, RAD, RAD, RAD];
            ctx.fillStyle = lay.fill; EX.roundRectPath(ctx, bx, by, lay.bw, lay.bh, r); ctx.fill();
            lay.lines.forEach((ln, k) => rt.drawLine(ctx, ln, bx + PADX, by + PADY + k * bubLH() + bubLH() / 2, lay.tcolor, EX.fs()));
          }
          if (lay.time) { // 시간: 말풍선 옆 아래쪽
            ctx.font = "400 " + timePx() + "px " + EX.fontCss(); ctx.fillStyle = subColor;
            const ty = by + lay.bh - timePx() * 0.7;
            if (me) { ctx.textAlign = "right"; ctx.fillText(lay.time, bx - 10, ty); ctx.textAlign = "left"; }
            else ctx.fillText(lay.time, bx + lay.bw + 10, ty);
          }
        }
        y += lay.h; prev = lay;
      }
    },
  };
})(window.EX);
