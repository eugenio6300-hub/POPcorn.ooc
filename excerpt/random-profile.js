/* ============================================================
   random-profile.js — 🎲 랜덤 익명 프로필 (닉네임 + 아이디)
   닉네임 방식: "color" = 색깔+식재료 (파란사과 / 빨간양파) · "anon" = 그냥 익명
   아이디: 영문·숫자 8자리 랜덤 (재료 목록은 config.js 에 있어요)
   ============================================================ */
(function (EX) {
  "use strict";
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const ID_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  const randomId = () => { let s = ""; for (let i = 0; i < 8; i++) s += ID_CHARS[Math.floor(Math.random() * ID_CHARS.length)]; return s; };

  // 이미 쓰고 있는 이름·아이디와 안 겹치게 뽑기
  EX.randomIdentity = function (skipProfile) {
    const S = EX.state, others = S.profiles.filter((p) => p !== skipProfile);
    let name = "익명", id = randomId();
    for (let t = 0; t < 30 && others.some((p) => p.handle === id); t++) id = randomId();
    if (S.sns.nickStyle === "color") {
      for (let t = 0; t < 50; t++) { name = pick(EX.NICK_COLORS) + pick(EX.NICK_FOODS); if (!others.some((p) => p.name === name)) break; }
    }
    return { name, handle: id };
  };
  EX.reroll = (p) => { Object.assign(p, EX.randomIdentity(p)); };

  EX.wireRandomProfile = function () {
    const $ = EX.$;
    $("nick-style").onchange = () => { EX.state.sns.nickStyle = $("nick-style").value; EX.saveSoon(); };
    $("rand-add").onclick = () => { // 랜덤 프로필 1개 새로 만들기
      const p = EX.newProfile(""); Object.assign(p, EX.randomIdentity(null)); EX.state.profiles.push(p);
      EX.renderProfiles(); EX.renderBlocks(); EX.changed();
    };
    $("rand-all").onclick = () => { // 모든 프로필 이름·아이디 다시 뽑기
      if (!EX.state.profiles.length) { EX.toast("프로필이 없어요. 먼저 추가해 주세요."); return; }
      if (!confirm("모든 프로필의 이름과 아이디를 새로 뽑을까요?")) return;
      EX.state.profiles.forEach((p) => EX.reroll(p));
      EX.renderProfiles(); EX.renderBlocks(); EX.changed();
    };
  };
})(window.EX);
