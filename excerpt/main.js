/* ============================================================
   main.js — 화면 조각들을 서로 연결하고 시작하는 파일 (맨 마지막에 불러옴)
   ============================================================ */
(function (EX) {
  "use strict";
  const $ = EX.$;
  const S = () => EX.state;

  // ---- 처음 한 번: 목록 칸 채우기 ----
  EX.FONTS.forEach((f) => { const o = document.createElement("option"); o.value = f.id; o.textContent = f.label; $("s-font").appendChild(o); });
  Object.keys(EX.PAGES).forEach((k) => { const o = document.createElement("option"); o.value = k; o.textContent = EX.PAGES[k].label; $("s-page").appendChild(o); });
  const setMode = (id) => {
    S().settings.mode = id; if (EX.SNS_IDS.includes(id)) S().settings.snsLast = id;
    showMode(); EX.renderProfiles(); EX.renderBlocks(); EX.changed();
  };
  EX.MODE_GROUPS.forEach((g) => { // 맨 위 큰 탭: 기본 / 메신저 / SNS (SNS 는 마지막으로 쓴 세부 모드로)
    const b = document.createElement("button"); b.type = "button"; b.dataset.group = g.id; b.textContent = g.label;
    b.onclick = () => setMode(g.id === "sns" ? S().settings.snsLast : g.modes[0][0]);
    $("mode-groups").appendChild(b);
  });
  EX.MODE_GROUPS.find((g) => g.id === "sns").modes.forEach(([id, label]) => {
    const b = document.createElement("button"); b.type = "button"; b.dataset.mode = id; b.textContent = label;
    b.onclick = () => setMode(id); $("mode-sns").appendChild(b);
  });
  EX.MSG_PRESETS.forEach((p) => {
    const b = document.createElement("button"); b.type = "button"; b.className = "preset"; b.dataset.preset = p.id;
    b.innerHTML = '<span class="sw3"><i style="background:' + p.bg + '"></i><i style="background:' + p.other + '"></i><i style="background:' + p.me + '"></i></span>' + p.label;
    b.onclick = () => { Object.assign(S().msg, { preset: p.id, bg: p.bg, me: p.me, other: p.other }); showMode(); EX.changed(); };
    $("presets").appendChild(b);
  });

  // 지금 모드에 맞는 설정 칸만 보이기
  function showMode() {
    const m = S().settings.mode;
    const grp = EX.MODE_GROUPS.find((g) => g.modes.some((x) => x[0] === m)) || EX.MODE_GROUPS[0];
    document.querySelectorAll("#mode-groups button").forEach((b) => b.classList.toggle("on", b.dataset.group === grp.id));
    $("mode-sns").classList.toggle("hidden", grp.id !== "sns");
    document.querySelectorAll("#mode-sns button").forEach((b) => b.classList.toggle("on", b.dataset.mode === m));
    $("mode-desc").textContent = (grp.modes.find((x) => x[0] === m) || grp.modes[0])[2];
    document.querySelectorAll("[data-modes]").forEach((e) => e.classList.toggle("hidden", !e.dataset.modes.split(" ").includes(m)));
    document.querySelectorAll("#presets .preset").forEach((b) => b.classList.toggle("on", b.dataset.preset === S().msg.preset));
    $("s-title").value = S().sns.title; $("nick-style").value = S().sns.nickStyle;
    $("m-bg").value = S().msg.bg; $("m-me").value = S().msg.me; $("m-other").value = S().msg.other;
  }
  // 저장된 내용을 화면 칸에 채우기
  EX.applyStateToControls = function () {
    const s = S();
    $("raw").value = s.raw;
    $("o-strip").checked = !!s.parse.strip; $("o-keep").checked = !!s.parse.keepQuotes; $("o-prefix").checked = !!s.parse.prefix;
    EX.renderProfiles();
    $("s-font").value = EX.fontById(s.settings.font).id; $("s-page").value = s.settings.page;
    $("s-size").value = s.settings.fontSize; $("s-size-v").textContent = s.settings.fontSize + "px";
    $("s-gap").value = s.settings.blockGap; $("s-gap-v").textContent = s.settings.blockGap + "px";
    $("s-dlg").value = s.settings.dlgColor; $("s-nar").value = s.settings.narColor;
    showMode();
  };

  // ---- ① 로그 붙여넣기 ----
  $("raw").oninput = () => { S().raw = $("raw").value; EX.saveSoon(); };
  ["o-strip", "o-keep", "o-prefix"].forEach((id) => ($(id).onchange = () => {
    S().parse.strip = $("o-strip").checked; S().parse.keepQuotes = $("o-keep").checked; S().parse.prefix = $("o-prefix").checked; EX.saveSoon();
  }));
  $("raw-clear").onclick = () => {
    if (!$("raw").value) { EX.toast("지울 로그가 없어요."); return; }
    if (!confirm("붙여넣은 로그를 모두 지울까요?\n(아래에서 이미 나눈 블록은 그대로 남아요.)")) return;
    $("raw").value = ""; S().raw = ""; EX.saveSoon(); $("raw").focus(); EX.toast("로그를 지웠어요.");
  };
  $("parse-btn").onclick = () => {
    const raw = $("raw").value;
    if (!raw.trim()) { EX.toast("로그를 먼저 붙여 넣어주세요."); return; }
    if (S().blocks.length && !confirm("지금 편집 중인 블록이 모두 새로 바뀌어요. 계속할까요?")) return;
    S().raw = raw;
    S().blocks = EX.parseLog(raw, S().parse);
    S().blocks.forEach((b) => { // "이름:" 로 잡힌 화자는 같은 이름의 프로필에 연결(없으면 새로 만듦)
      const nm = (b.name || "").trim(); delete b.name;
      if (b.type !== "dlg" || !nm) return;
      let pr = S().profiles.find((q) => q.name === nm);
      if (!pr) { pr = EX.newProfile(nm); S().profiles.push(pr); }
      b.pid = pr.id;
    });
    EX.renderProfiles();
    if (!S().blocks.length) { EX.toast("나눌 내용을 찾지 못했어요."); return; }
    EX.renderBlocks(); EX.changed();
    EX.toast("블록 " + S().blocks.length + "개로 나눴어요. 아래에서 고쳐 보세요.");
    $("blocks").scrollIntoView({ behavior: "smooth", block: "start" });
  };
  EX.wireAddButtons();

  // ---- ③ 꾸미기 ----
  $("s-font").onchange = () => { S().settings.font = $("s-font").value; EX.changed(); };
  $("s-page").onchange = () => { S().settings.page = $("s-page").value; EX.changed(); };
  $("s-size").oninput = () => { S().settings.fontSize = +$("s-size").value; $("s-size-v").textContent = S().settings.fontSize + "px"; EX.changed(); };
  $("s-gap").oninput = () => { S().settings.blockGap = +$("s-gap").value; $("s-gap-v").textContent = S().settings.blockGap + "px"; EX.changed(); };
  $("s-dlg").oninput = () => { S().settings.dlgColor = $("s-dlg").value; EX.changed(); };
  $("s-nar").oninput = () => { S().settings.narColor = $("s-nar").value; EX.changed(); };
  [["m-bg", "bg"], ["m-me", "me"], ["m-other", "other"]].forEach(([id, key]) => ($(id).oninput = () => {
    S().msg[key] = $(id).value; S().msg.preset = "custom"; // 직접 고르면 프리셋 표시는 해제
    document.querySelectorAll("#presets .preset").forEach((b) => b.classList.remove("on")); EX.changed();
  }));

  $("s-title").oninput = () => { S().sns.title = $("s-title").value; EX.changed(); };
  EX.wireRandomProfile();
  EX.wireExport();

  // ---- 시작 ----
  (async function init() {
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}
    try { EX.state = EX.mergeState(await EX.idbGet("state")); } catch (e) { EX.storageFailed(); }
    EX.applyStateToControls(); EX.renderBlocks(); EX.renderAll();
  })();
})(window.EX);
