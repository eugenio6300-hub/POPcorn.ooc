/* ============================================================
   profiles.js — 👤 캐릭터 프로필 목록 (이름·@아이디·사진·내 말풍선 여부)
   ============================================================ */
(function (EX) {
  "use strict";
  const $ = EX.$;
  EX.renderProfiles = function () {
    const S = EX.state, box = $("profiles"); box.innerHTML = "";
    if (!S.profiles.length) { const e = document.createElement("div"); e.className = "prof-empty"; e.textContent = "아직 프로필이 없어요. 아래 버튼으로 추가해 보세요."; box.appendChild(e); }
    S.profiles.forEach((p) => {
      const card = document.createElement("div"); card.className = "prof-box";
      const row = document.createElement("div"); row.className = "prof-row";
      const av = document.createElement("button"); av.type = "button"; av.className = "av"; av.title = "사진 고르기";
      const paint = () => { av.innerHTML = ""; if (p.avatar) { const im = document.createElement("img"); im.src = p.avatar; im.alt = ""; av.appendChild(im); } else av.textContent = EX.firstChar(p.name) || "＋"; };
      paint();
      av.onclick = () => EX.pickPhoto((url) => { p.avatar = url; paint(); EX.renderBlocks(); EX.changed(); });
      const nm = document.createElement("input"); nm.type = "text"; nm.maxLength = 20; nm.placeholder = "이름"; nm.value = p.name;
      nm.oninput = () => { p.name = nm.value; paint(); EX.renderBlocks(); EX.changed(); };
      row.append(av, nm);
      if (p.avatar) {
        const rm = document.createElement("button"); rm.type = "button"; rm.className = "ib"; rm.textContent = "사진 빼기";
        rm.onclick = () => { p.avatar = ""; EX.renderProfiles(); EX.renderBlocks(); EX.changed(); };
        row.appendChild(rm);
      }
      const del = document.createElement("button"); del.type = "button"; del.className = "ib"; del.textContent = "🗑"; del.title = "프로필 지우기";
      del.onclick = () => {
        if (!confirm("'" + (p.name || "이름 없음") + "' 프로필을 지울까요? 이 프로필을 쓰던 블록은 '프로필 없음'이 돼요.")) return;
        S.profiles = S.profiles.filter((q) => q.id !== p.id);
        S.blocks.forEach((b) => { if (b.pid === p.id) b.pid = ""; });
        EX.renderProfiles(); EX.renderBlocks(); EX.changed();
      };
      row.appendChild(del);
      // 둘째 줄: 트위터용 @아이디 / 메신저용 "나"
      // 둘째 줄: SNS 모드 = 아이디(+🎲) / 메신저 모드 = "나" 체크
      const m = EX.state.settings.mode, sns = EX.SNS_IDS.includes(m);
      card.appendChild(row);
      if (sns || m === "messenger") {
        const sub = document.createElement("div"); sub.className = "prof-sub";
        if (sns) {
          const hd = document.createElement("input"); hd.type = "text"; hd.maxLength = 30; hd.value = p.handle || "";
          hd.placeholder = m === "twitter" ? "@아이디 (이름 옆에 표시)" : "아이디 (이름 옆에 표시)";
          hd.oninput = () => { p.handle = hd.value; EX.changed(); };
          const dice = document.createElement("button"); dice.type = "button"; dice.className = "ib"; dice.textContent = "🎲 랜덤"; dice.title = "이 프로필의 이름·아이디를 랜덤으로 다시 뽑기";
          dice.onclick = () => { EX.reroll(p); EX.renderProfiles(); EX.renderBlocks(); EX.changed(); };
          sub.append(hd, dice);
        } else {
          const me = document.createElement("label"); me.className = "chk";
          const cb = document.createElement("input"); cb.type = "checkbox"; cb.checked = !!p.me;
          cb.onchange = () => { p.me = cb.checked; EX.changed(); };
          me.append(cb, document.createTextNode("💬 나 (오른쪽 말풍선)")); sub.append(me);
        }
        card.appendChild(sub);
      }
      box.appendChild(card);
    });
  };
})(window.EX);
