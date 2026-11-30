/* ============================================================
   sns-common.js — SNS 계열(익명 커뮤니티 · 2ch)이 같이 쓰는 도구
   블록 → 게시글 목록 만들기 / 붙는 사진 크기 / 긴 글 나누기 / 아이디·이름 다듬기
   ============================================================ */
(function (EX) {
  "use strict";
  const rt = EX.rt;

  // 대사 블록 = 글 1개, 바로 아래 사진 블록 = 그 글에 붙는 사진, 나레이션 = 안내 줄
  EX.snsItems = function (env) {
    const blocks = EX.state.blocks, out = [];
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      if (b.type === "nar") { if (rt.stripTags(b.text).trim()) out.push({ t: "nar", b }); continue; }
      if (b.type === "img") { const im = env.imgs.get(b.src); if (im) out.push({ t: "img", b, im }); continue; }
      const hasText = !!rt.stripTags(b.text.replace(/\s+$/g, "")).trim();
      let media = null; const nx = blocks[i + 1];
      if (nx && nx.type === "img") { const im = env.imgs.get(nx.src); if (im) media = { b: nx, im }; i++; }
      if (hasText || media) out.push({ t: "post", b, hasText, media });
    }
    return out;
  };
  // 붙는 사진 크기: 최대 가로 maxW, 한 장에 들어가도록 높이 제한(capH)
  EX.fitMedia = (b, im, maxW, capH) => {
    const ratio = EX.SHAPE_RATIO[b.shape] || im.naturalWidth / im.naturalHeight;
    let w = b.wide ? maxW : Math.round(maxW * 0.7), h = w / ratio;
    if (h > capH) { h = capH; w = h * ratio; }
    return { src: b.src, w: Math.round(w), h: Math.round(h) };
  };
  // 한 장보다 긴 글: 글 → (사진·추천 줄) 순서로 나눔. calc(lay) = 높이 계산 함수
  EX.splitPost = (lay, maxH, calc, headH, lh, padB) => {
    const n = Math.max(1, Math.floor((maxH - (lay.head ? headH : 0) - padB) / lh));
    if (lay.lines.length > n) {
      const first = Object.assign({}, lay, { lines: lay.lines.slice(0, n), final: false }); first.h = calc(first);
      const rest = Object.assign({}, lay, { head: false, cont: true, lines: lay.lines.slice(n) }); rest.h = calc(rest);
      return [first, rest];
    }
    if (lay.lines.length && lay.final && (lay.media || lay.votes)) {
      const first = Object.assign({}, lay, { final: false }); first.h = calc(first);
      const rest = Object.assign({}, lay, { head: false, cont: true, lines: [] }); rest.h = calc(rest);
      return [first, rest];
    }
    return [lay, null];
  };
  // 이름·아이디 다듬기
  EX.cleanId = (p) => ((p && p.handle) || "").trim().replace(/^@/, "");
  EX.isAnonName = (n) => !n || n.trim() === "" || n.trim() === "익명";
  // 제목 줄 나누기 (굵게로 재서 넘치지 않게)
  EX.titleLines = (ctx, text, maxW, px) => rt.wrap(ctx, text, maxW, px, (runs) => runs.forEach((r) => { r.b = true; }));
})(window.EX);
