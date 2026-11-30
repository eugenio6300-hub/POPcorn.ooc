/* ============================================================
   parse.js — 붙여넣은 로그를 블록으로 자동으로 나누기
   큰따옴표(" “ 「 『) 안 = 대사 / 그 밖 = 나레이션 (빈 줄이 있으면 나레이션을 더 잘게 나눔)
   ============================================================ */
(function (EX) {
  "use strict";
  EX.parseLog = function (raw, o) {
    const OPEN = { '"': '"', "“": "”", "「": "」", "『": "』" };
    const chars = [...raw.replace(/\r\n?/g, "\n")];
    const out = [];
    let speaker = "", mode = "n", openCh = "", close = "", buf = "";
    const clean = (t) => { if (o.strip) t = t.replace(/\*+/g, ""); return t.replace(/[ \t]+\n/g, "\n").trim(); };
    const flushN = () => {
      const t = clean(buf); buf = "";
      if (!t) return;
      t.split(/\n\s*\n+/).forEach((p) => { p = p.trim(); if (p) out.push(Object.assign(EX.newBlock("nar"), { text: p })); });
    };
    const flushD = () => {
      let t = clean(buf); buf = "";
      if (!t) return;
      if (o.keepQuotes) t = openCh + t + close;
      out.push(Object.assign(EX.newBlock("dlg"), { text: t, name: speaker })); // name 은 임시: 아래 main.js 에서 프로필로 연결
    };
    for (let i = 0; i < chars.length; i++) {
      const c = chars[i];
      if (mode === "n") {
        if (o.prefix && (i === 0 || chars[i - 1] === "\n")) {
          const m = chars.slice(i, i + 40).join("").match(/^([^\s:："“「『*\n]{1,12})[ \t]*[:：][ \t]*(?=["“「『])/);
          if (m) { flushN(); speaker = m[1]; i += [...m[0]].length - 1; continue; }
        }
        if (OPEN[c]) { flushN(); mode = "d"; openCh = c; close = OPEN[c]; buf = ""; continue; }
        buf += c;
      } else {
        if (c === close) { flushD(); mode = "n"; continue; }
        buf += c;
      }
    }
    if (mode === "n") flushN(); else flushD();
    return out;
  };
})(window.EX);
