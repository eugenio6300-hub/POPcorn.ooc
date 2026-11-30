/* ============================================================
   editor.js — ② 블록 편집 화면 (대사·나레이션·사진 블록 카드)
   ============================================================ */
(function (EX) {
  "use strict";
  const $ = EX.$, rt = EX.rt;
  const mode = () => EX.state.settings.mode;
  const autoGrow = (ta) => { ta.style.height = "auto"; ta.style.height = ta.scrollHeight + 2 + "px"; };
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  EX.renderBlocks = function () {
    const box = $("blocks"), S = EX.state;
    box.innerHTML = "";
    $("blk-count").textContent = S.blocks.length ? "· " + S.blocks.length + "개" : "";
    if (!S.blocks.length) { box.appendChild(el("p", "sub", "아직 블록이 없어요. 위에서 로그를 나누거나 아래 버튼으로 직접 추가해 보세요.")); return; }
    S.blocks.forEach((b, i) => box.appendChild(blockCard(b, i)));
    box.querySelectorAll("textarea").forEach(autoGrow);
  };
  const rerender = () => { EX.renderBlocks(); EX.changed(); };
  const swap = (a, b) => { const t = EX.state.blocks[a]; EX.state.blocks[a] = EX.state.blocks[b]; EX.state.blocks[b] = t; rerender(); };
  const insertImgBelow = (i) => EX.pickImage((u) => { EX.state.blocks.splice(i + 1, 0, EX.newImg(u)); rerender(); });

  // 번호 + 오른쪽 동작 버튼 줄. 반환: {head, acts, mk}
  function headRow(i, leftNode) {
    const head = el("div", "blk-head"), acts = el("div", "blk-actions");
    head.append(el("span", "blk-no", "#" + (i + 1)), leftNode, acts);
    const mk = (label, title, fn) => { const x = el("button", "ib", label); x.type = "button"; x.title = title; x.onclick = fn; acts.appendChild(x); return x; };
    mk("▲", "위로", () => { if (i > 0) swap(i, i - 1); });
    mk("▼", "아래로", () => { if (i < EX.state.blocks.length - 1) swap(i, i + 1); });
    return { head, mk };
  }

  // 프로필 고르기 (사진 미리보기 + 목록)
  function profileSelect(b, withAvatar) {
    const S = EX.state, who = el("div", "blk-who");
    if (withAvatar) {
      const av = el("span", "av"); av.style.cursor = "default";
      const url = EX.bAvatar(b);
      if (url) { const im = document.createElement("img"); im.src = url; im.alt = ""; av.appendChild(im); } else av.textContent = EX.firstChar(EX.bName(b)) || "?";
      who.appendChild(av);
    }
    const sel = document.createElement("select"); sel.title = "프로필 고르기";
    const opt = (v, t) => { const o = document.createElement("option"); o.value = v; o.textContent = t; sel.appendChild(o); };
    opt("", "프로필 없음"); S.profiles.forEach((p) => opt(p.id, p.name || "(이름 없음)")); opt("__new", "＋ 새 프로필 만들기…");
    sel.value = b.pid && EX.profOf(b) ? b.pid : "";
    sel.onchange = () => {
      if (sel.value === "__new") {
        const nm = (prompt("새 프로필 이름") || "").trim().slice(0, 20);
        if (!nm) { sel.value = b.pid || ""; return; }
        const np = EX.newProfile(nm); S.profiles.push(np); b.pid = np.id;
        EX.renderProfiles(); EX.toast("프로필을 만들었어요. 위 '캐릭터 프로필'에서 사진을 넣을 수 있어요.");
      } else b.pid = sel.value;
      rerender();
    };
    who.appendChild(sel);
    return who;
  }

  // 모드별 추가 입력칸 (시간 / 좋아요 / 리트윗)
  function extraRow(b) {
    const m = mode(); if (m === "basic") return null;
    const row = el("div", "xtra");
    const field = (label, key, ph, w) => {
      const l = el("label"); l.append(document.createTextNode(label));
      const inp = document.createElement("input"); inp.type = "text"; inp.maxLength = key === "time" ? 30 : 12; inp.placeholder = ph; inp.value = b[key] || ""; if (w) inp.style.width = w;
      inp.oninput = () => { b[key] = inp.value; EX.changed(); }; l.appendChild(inp); row.appendChild(l);
    };
    if (m === "review" && EX.boardRole(b) === "post") return null; // 상품 블록은 추가 칸 없음
    const phTime = { messenger: "예: 오후 3:12", twitter: "예: 오후 3:12 · 3시간", board: "예: 2025.05.01 12:34", ch2: "예: 2025/05/01(木) 12:34:56.78", review: "예: 2025.05.01" }[m];
    field(m === "review" ? "🕒 날짜" : "🕒 시간", "time", phTime);
    if (m === "twitter") { field("🔁 리트윗", "rts", "예: 128", "90px"); field("❤ 좋아요", "likes", "예: 1,024", "90px"); }
    if (m === "board") {
      if (EX.boardRole(b) === "post") { field("👀 조회", "views", "예: 1,234", "80px"); field("👍 추천", "likes", "예: 12", "80px"); field("👎 비추", "rts", "예: 1", "80px"); }
      else field("👍 추천", "likes", "예: 3", "80px");
    }
    return row;
  }

  // 익명커뮤: 📄 글 / 💬 댓글 · 리뷰: 📦 상품 / ⭐ 리뷰 고르기 + 글(상품)이면 제목(상품명) 칸
  function boardRow(b) {
    const wrap = el("div", "board-row"), seg = el("div", "seg"), role = EX.boardRole(b), rv = mode() === "review";
    (rv ? [["post", "📦 상품 (상품명+설명)"], ["cmt", "⭐ 리뷰"]] : [["post", "📄 글 (제목+본문)"], ["cmt", "💬 댓글"]]).forEach(([r, label]) => {
      const bt = el("button", role === r ? "on" : "", label); bt.type = "button";
      bt.onclick = () => { if (role !== r) { b.role = r; rerender(); } };
      seg.appendChild(bt);
    });
    wrap.appendChild(seg);
    if (role === "post") {
      const t = document.createElement("input"); t.type = "text"; t.maxLength = 80; t.placeholder = rv ? "상품명" : "글 제목"; t.value = b.title || ""; t.className = "board-title";
      t.oninput = () => { b.title = t.value; EX.changed(); };
      wrap.appendChild(t);
    }
    return wrap;
  }

  function imgCard(b, i) {
    const card = el("div", "blk img");
    const { head, mk } = headRow(i, el("b", "", "🖼 사진")); head.children[1].style.fontSize = "13px";
    mk("🖼", "아래에 사진 더 넣기", () => insertImgBelow(i));
    mk("🗑", "이 사진 지우기", () => { EX.state.blocks.splice(i, 1); rerender(); });
    card.appendChild(head);
    if (mode() === "messenger") card.appendChild(profileSelect(b, false)); // 누구 말풍선 쪽에 둘지
    const box = el("div", "img-box"), im = document.createElement("img"); im.src = b.src; im.alt = "";
    const opts = el("div", "img-opts");
    const mkSel = (label, list, cur, on) => {
      const w = el("label", "", label + " "), sl = document.createElement("select");
      list.forEach(([v, t]) => { const o = document.createElement("option"); o.value = v; o.textContent = t; sl.appendChild(o); });
      sl.value = cur; sl.onchange = () => { on(sl.value); EX.changed(); }; w.appendChild(sl); return w;
    };
    opts.appendChild(mkSel("모양", [["orig", "원본 비율"], ["land", "가로 (3:2)"], ["port", "세로 (2:3)"], ["sq", "정사각형 (1:1)"]], b.shape, (v) => { b.shape = v; }));
    opts.appendChild(mkSel("너비", [["1", "전체 너비"], ["0", mode() === "basic" ? "글 너비 (프로필 오른쪽 줄에 맞춤)" : "좁게"]], b.wide ? "1" : "0", (v) => { b.wide = v === "1"; }));
    const ch = el("button", "ib", "사진 바꾸기"); ch.type = "button";
    ch.onclick = () => EX.pickImage((u) => { b.src = u; rerender(); });
    opts.appendChild(ch);
    const tip = el("span", "sub", mode() === "twitter" ? "트위터 모드: 바로 위 대사 블록의 트윗에 붙어요." : "가로·세로·정사각형을 고르면 가운데를 기준으로 잘라 맞춰요.");
    tip.style.margin = "0"; opts.appendChild(tip);
    box.append(im, opts); card.appendChild(box);
    return card;
  }

  function blockCard(b, i) {
    if (b.type === "img") return imgCard(b, i);
    const S = EX.state, card = el("div", "blk " + b.type);
    // 대사 ↔ 나레이션 전환
    const seg = el("div", "seg");
    [["dlg", "💬 대사"], ["nar", "📖 나레이션"]].forEach(([t, label]) => {
      const bt = el("button", b.type === t ? "on" : "", label); bt.type = "button";
      bt.onclick = () => { if (b.type !== t) { b.type = t; rerender(); } };
      seg.appendChild(bt);
    });
    const { head, mk } = headRow(i, seg);
    const ta = document.createElement("textarea");
    ta.value = b.text; ta.placeholder = b.type === "dlg" ? "대사" : "나레이션";
    const fmt = EX.buildFormat(ta, b, () => { autoGrow(ta); EX.changed(); });
    ta.oninput = () => { b.text = ta.value; autoGrow(ta); fmt.updPrev(); EX.changed(); };

    mk("✂️", "커서 위치에서 두 블록으로 나누기", () => {
      const pos = ta.selectionStart;
      let a = ta.value.slice(0, pos).trim(), c = ta.value.slice(pos).trim();
      if (!rt.stripTags(a).trim() || !rt.stripTags(c).trim()) { EX.toast("나누고 싶은 글자 사이에 커서를 놓고 눌러주세요."); return; }
      // 서식이 열린 채로 나뉘면 앞 조각에서 닫고 뒤 조각에서 다시 열어 줌
      const stack = []; let mm; rt.TAG_RE.lastIndex = 0;
      while ((mm = rt.TAG_RE.exec(a))) {
        const t = mm[0];
        if (t[1] !== "/") stack.push(t);
        else { const nm = t.slice(2, -1); for (let q = stack.length - 1; q >= 0; q--) if (stack[q].startsWith("<" + nm)) { stack.splice(q, 1); break; } }
      }
      a += stack.slice().reverse().map((t) => (t.startsWith("<hl") ? "</hl>" : "</" + t.slice(1))).join("");
      c = stack.join("") + c;
      b.text = a; S.blocks.splice(i + 1, 0, Object.assign(EX.newBlock(b.type, b.pid), { text: c, time: b.time, role: b.role === "post" ? "post" : b.role }));
      rerender();
    });
    mk("⤴", "위 블록과 합치기", () => {
      if (i === 0) { EX.toast("첫 블록은 위에 합칠 블록이 없어요."); return; }
      const prev = S.blocks[i - 1];
      if (prev.type === "img") { EX.toast("사진 블록과는 합칠 수 없어요."); return; }
      prev.text = (prev.text.trimEnd() + "\n" + b.text.trimStart()).trim();
      S.blocks.splice(i, 1); rerender();
    });
    mk("＋", "아래에 같은 종류의 빈 블록 추가", () => { S.blocks.splice(i + 1, 0, EX.newBlock(b.type, b.type === "dlg" ? b.pid : "")); rerender(); });
    mk("🖼", "아래에 사진 넣기", () => insertImgBelow(i));
    mk("🗑", "이 블록 지우기", () => { S.blocks.splice(i, 1); rerender(); });
    card.appendChild(head);
    if (b.type === "dlg") card.appendChild(profileSelect(b, true));
    if (b.type === "dlg" && (mode() === "board" || mode() === "review")) card.appendChild(boardRow(b));
    if (b.type === "dlg") { const x = extraRow(b); if (x) card.appendChild(x); }
    card.append(fmt.bar, ta, fmt.prev);
    fmt.updPrev();
    return card;
  }

  // 아래쪽 "＋ 대사/나레이션/사진 블록" 버튼
  EX.wireAddButtons = function () {
    const S = () => EX.state;
    $("add-dlg").onclick = () => { S().blocks.push(EX.newBlock("dlg")); rerender(); };
    $("add-nar").onclick = () => { S().blocks.push(EX.newBlock("nar")); rerender(); };
    $("add-img").onclick = () => EX.pickImage((u) => { S().blocks.push(EX.newImg(u)); rerender(); });
    $("add-prof").onclick = () => { S().profiles.push(EX.newProfile("")); EX.renderProfiles(); EX.changed(); const ins = document.querySelectorAll("#profiles .prof-row input"); if (ins.length) ins[ins.length - 1].focus(); };
  };
})(window.EX);
