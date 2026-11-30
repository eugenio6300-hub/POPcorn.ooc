/* ============================================================
   editor-format.js — 블록 위의 서식 버튼 줄 (굵게·기울임·밑줄·형광펜·서식 지우기) + 서식 미리보기
   ============================================================ */
(function (EX) {
  "use strict";
  const rt = EX.rt;
  let customHl = "#e0c8ff"; // 사용자 지정 형광펜 색 (모든 블록이 같이 씀)

  // ta = 글 입력칸, b = 블록, onEdit = 글이 바뀌었을 때 불러줄 함수
  EX.buildFormat = function (ta, b, onEdit) {
    const prev = document.createElement("div"); prev.className = "fmt-prev";
    const updPrev = () => {
      const has = rt.TAG_RE.test(ta.value); rt.TAG_RE.lastIndex = 0;
      prev.style.display = has ? "block" : "none";
      if (!has) return;
      prev.innerHTML = "";
      for (const r of rt.parseRuns(ta.value)) {
        const sp = document.createElement("span"); sp.textContent = r.ch;
        if (r.b) sp.style.fontWeight = "700"; if (r.i) sp.style.fontStyle = "italic";
        if (r.u) sp.style.textDecoration = "underline"; if (r.hl) sp.style.background = r.hl;
        prev.appendChild(sp);
      }
    };
    let selS = 0, selE = 0;
    const saveSel = () => { selS = ta.selectionStart; selE = ta.selectionEnd; };
    ["select", "keyup", "mouseup", "touchend", "blur", "input"].forEach((ev) => ta.addEventListener(ev, saveSel));
    // 선택이 서식 표시(<b> 등)의 한가운데에 걸리면 표시 바깥으로 넓혀서 표시가 깨지지 않게 함
    const snapSel = () => {
      const v = ta.value; let m; rt.TAG_RE.lastIndex = 0;
      while ((m = rt.TAG_RE.exec(v))) {
        const st = m.index, en = st + m[0].length;
        if (selS > st && selS < en) selS = st;
        if (selE > st && selE < en) selE = en;
      }
      rt.TAG_RE.lastIndex = 0;
    };
    // 선택한 글자의 서식을 고친 뒤, 표시를 깔끔하게 다시 만듦
    const editRange = (fn) => {
      snapSel();
      const v = ta.value;
      const ps = [...rt.stripTags(v.slice(0, selS))].length, pe = [...rt.stripTags(v.slice(0, selE))].length;
      if (pe <= ps) { EX.toast("먼저 서식을 줄 글자를 드래그해서 선택해 주세요."); return; }
      const runs = rt.parseRuns(v);
      fn(runs, ps, pe);
      const ser = rt.serialize(runs);
      ta.value = ser.text; b.text = ser.text; selS = ser.pos[ps]; selE = ser.endp[pe - 1];
      ta.focus(); ta.setSelectionRange(selS, selE);
      onEdit(); updPrev();
    };
    const applyFmt = (kind, color) => editRange((runs, ps, pe) => {
      const part = runs.slice(ps, pe).filter((r) => r.ch !== "\n");
      const all = part.length > 0 && part.every((r) => (kind === "hl" ? r.hl === color : r[kind]));
      for (let k = ps; k < pe; k++) {
        const r = runs[k]; if (r.ch === "\n") continue;
        if (kind === "hl") r.hl = all ? "" : color; else r[kind] = !all;
      }
    });
    const clearFmt = () => editRange((runs, ps, pe) => { for (let k = ps; k < pe; k++) { const r = runs[k]; r.b = r.i = r.u = false; r.hl = ""; } });

    const bar = document.createElement("div"); bar.className = "fmt-bar";
    const fb = (label, title, fn, style) => {
      const x = document.createElement("button"); x.type = "button"; x.className = "ib"; x.innerHTML = label; x.title = title;
      if (style) x.style.cssText = style;
      x.onmousedown = (e) => e.preventDefault(); x.ontouchstart = (e) => { e.preventDefault(); fn(); x._t = 1; };
      x.onclick = () => { if (x._t) { x._t = 0; return; } fn(); };
      bar.appendChild(x); return x;
    };
    const sep = () => { const s = document.createElement("span"); s.className = "sep"; bar.appendChild(s); };
    fb("<b>B</b>", "굵게", () => applyFmt("b"));
    fb("<i>I</i>", "기울임", () => applyFmt("i"));
    fb("<u>U</u>", "밑줄 (검은색)", () => applyFmt("u"));
    sep();
    EX.HL_COLORS.forEach(([name, col]) => fb("", "형광펜 · " + name, () => applyFmt("hl", col), "background:" + col + ";width:26px;height:26px;padding:0;"));
    const cust = fb("🖍", "형광펜 · 지정 색 (오른쪽 색 칸에서 고르면 바로 적용)", () => applyFmt("hl", customHl));
    const ci = document.createElement("input"); ci.type = "color"; ci.value = customHl; ci.title = "형광펜 색 고르기";
    ci.oninput = () => { customHl = ci.value; cust.style.background = customHl; };
    ci.onchange = () => { customHl = ci.value; cust.style.background = customHl; applyFmt("hl", customHl); };
    ci.onmousedown = () => saveSel();
    cust.style.background = customHl; bar.appendChild(ci);
    sep();
    fb("서식 지우기", "선택한 글자의 서식 지우기", clearFmt, "font-size:12px;");
    return { bar, prev, updPrev };
  };
})(window.EX);
