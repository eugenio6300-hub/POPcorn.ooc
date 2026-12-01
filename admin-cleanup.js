/* ============================================================
   admin-cleanup.js — 🧹 스팸 일괄 정리 (관리자 화면)
   최근 글을 불러와 스팸 의심 글을 골라주고, 체크한 글을 한 번에 삭제해요.
   의심 기준: ① 단축어·띄어쓰기 빼고 10글자 미만  ② 한글 없이 띄어쓰기 없는 긴 문자열(OOC만)  ③ 똑같은 내용 3번 이상
   ※ admin.js 가 Firebase 를 먼저 켠 뒤에 불러와요
   ============================================================ */
import { getApp } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-app.js";
import { getFirestore, collection, doc, getDocs, writeBatch, query, where, orderBy, limit, startAfter, Timestamp } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-firestore.js";

const db = getFirestore(getApp());
const $ = (id) => document.getElementById(id);
const COL = { ooc: "posts", prompt: "promptPosts" }, PARAM = { ooc: "id", prompt: "p" };
const MIN_CHARS = 10; // index.html·규칙과 같게
const SHORTCUT_RE = /\{\{\s*(user|char)\s*\}\}|npc:|pc:|ooc:|현재 에피소드를 종료\. 완전히 별개의 새로운 에피소드 시작\.|현재 에피소드 종료\. 완전히 별개의 어나더 에피소드 시작\.|이전 채팅에 영향받지 않음\.|::|\s/gi;
const MAX_READ = 3000; // 한 번에 최대로 읽을 글 수
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const fmt = (ts) => { try { const d = ts.toDate(); return (d.getMonth() + 1) + "/" + d.getDate() + " " + String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); } catch (e) { return ""; } };
const say = (t, kind) => { $("cl-msg").textContent = t; $("cl-msg").className = "msg" + (kind ? " " + kind : ""); };

let rows = []; // { id, mode, data, content, lockedIds, reasons[], checked }

// ---------- 화면 만들기 (관리자 영역의 신고 목록 위에 카드 추가) ----------
const card = el("div", "card");
card.innerHTML = `
  <h2>🧹 스팸 일괄 정리</h2>
  <p class="sub">최근 글을 불러와서 스팸으로 의심되는 글에 미리 체크해 줘요. 확인하고 체크를 고친 뒤 한 번에 지우면 돼요. 지운 글은 되돌릴 수 없으니 먼저 <b>💾 백업</b>을 받아두세요.</p>
  <div class="row" style="margin-top:0;">
    <select id="cl-mode"><option value="ooc">OOC</option><option value="prompt">프롬프트</option></select>
    <select id="cl-range"><option value="1">최근 24시간</option><option value="3" selected>최근 3일</option><option value="7">최근 7일</option><option value="30">최근 30일</option><option value="0">전체 (최대 ${MAX_READ}개)</option></select>
    <button class="btn" id="cl-load">불러와서 검사</button>
  </div>
  <div class="row" style="font-size:13px;color:#555;">
    <label><input type="checkbox" id="cl-c1" checked /> 단축어 빼고 ${MIN_CHARS}글자 미만</label>
    <label><input type="checkbox" id="cl-c2" checked /> 한글 없는 긴 문자열 (OOC)</label>
    <label><input type="checkbox" id="cl-c3" checked /> 같은 내용 3번 이상</label>
  </div>
  <div class="msg" id="cl-msg"></div>
  <div class="row" id="cl-actions" style="display:none;">
    <button class="btn ghost small" id="cl-all">전체 선택</button>
    <button class="btn ghost small" id="cl-none">전체 해제</button>
    <label style="font-size:13px;color:#555;"><input type="checkbox" id="cl-onlysus" checked /> 의심 글만 보기</label>
    <button class="btn ghost small" id="cl-backup">💾 체크한 글 백업</button>
    <button class="btn danger small" id="cl-del">🗑 체크한 글 삭제</button>
  </div>
  <div id="cl-list" style="margin-top:10px;max-height:520px;overflow:auto;"></div>`;
const area = $("admin-area"); area.insertBefore(card, area.children[1] || null);
const style = el("style"); style.textContent = `
  .cl-row { display:flex; gap:8px; align-items:flex-start; border-bottom:1px solid #f0f0f4; padding:8px 4px; font-size:13px; }
  .cl-row input { margin-top:3px; } .cl-row .pv { flex:1; min-width:0; word-break:break-all; color:#333; }
  .cl-row .meta { color:#999; font-size:12px; margin-top:2px; } .cl-row a { color:#4a3aff; font-size:12px; white-space:nowrap; }`;
document.head.appendChild(style);

// ---------- 검사 ----------
const strip = (t) => (t || "").replace(SHORTCUT_RE, "");
function classify(list, mode) {
  const c1 = $("cl-c1").checked, c2 = $("cl-c2").checked, c3 = $("cl-c3").checked, count = new Map();
  list.forEach((r) => { const k = strip(r.content); if (k) count.set(k, (count.get(k) || 0) + 1); });
  list.forEach((r) => {
    const s = strip(r.content), why = [];
    if (r.content == null) why.push("🔒 본문 확인 못함");
    else {
      if (c1 && [...s].length < MIN_CHARS) why.push("짧음(" + [...s].length + "자)");
      if (c2 && mode === "ooc" && !/[가-힣ㄱ-ㅎㅏ-ㅣ]/.test(s) && r.content.split(/\s+/).some((w) => w.replace(SHORTCUT_RE, "").length >= 12)) why.push("의미 없는 문자열");
      if (c3 && s && count.get(s) >= 3) why.push("같은 내용 " + count.get(s) + "번");
    }
    r.reasons = why; r.checked = why.length > 0 && r.content != null;
  });
}

async function loadAll() {
  const mode = $("cl-mode").value, days = +$("cl-range").value, col = collection(db, COL[mode]);
  rows = []; $("cl-list").innerHTML = ""; $("cl-actions").style.display = "none"; $("cl-load").disabled = true;
  try {
    const base = [orderBy("createdAt", "desc")];
    if (days) base.unshift(where("createdAt", ">=", Timestamp.fromMillis(Date.now() - days * 86400000)));
    let last = null;
    while (rows.length < MAX_READ) {
      const snap = await getDocs(query(col, ...base, ...(last ? [startAfter(last)] : []), limit(50)));
      if (snap.empty) break;
      for (const d of snap.docs) {
        const data = d.data(); let content = typeof data.content === "string" ? data.content : null, lockedIds = [];
        if (data.hasPassword === true) { // 비밀번호 글은 관리자 권한으로 본문 확인
          try { const ls = await getDocs(collection(d.ref, "locked")); lockedIds = ls.docs.map((x) => x.id); if (!ls.empty) content = ls.docs[0].data().content || ""; } catch (e) {}
        }
        rows.push({ id: d.id, mode, data, content, lockedIds, reasons: [], checked: false });
      }
      say("읽는 중... " + rows.length + "개");
      last = snap.docs[snap.docs.length - 1];
      if (snap.docs.length < 50) break;
    }
    classify(rows, mode);
    const sus = rows.filter((r) => r.checked).length;
    say("글 " + rows.length + "개 중 스팸 의심 " + sus + "개를 찾았어요." + (rows.length >= MAX_READ ? " (최대 " + MAX_READ + "개까지만 읽었어요. 지우고 다시 검사하면 이어서 볼 수 있어요)" : ""), sus ? "err" : "ok");
    $("cl-actions").style.display = rows.length ? "flex" : "none";
    renderList();
  } catch (e) { console.error(e); say(e.code === "permission-denied" ? "권한이 없어요. 관리자 계정인지, 규칙을 게시했는지 확인해 주세요." : "불러오다 오류가 났어요: " + (e.message || e), "err"); }
  $("cl-load").disabled = false;
}

function renderList() {
  const box = $("cl-list"), only = $("cl-onlysus").checked; box.innerHTML = "";
  const list = only ? rows.filter((r) => r.reasons.length) : rows;
  if (!list.length) { box.appendChild(el("p", "sub", only ? "의심 글이 없어요. 🎉" : "글이 없어요.")); return; }
  list.slice(0, 1000).forEach((r) => {
    const row = el("div", "cl-row"), cb = el("input"); cb.type = "checkbox"; cb.checked = r.checked;
    cb.onchange = () => { r.checked = cb.checked; updCount(); };
    const pv = el("div", "pv");
    pv.appendChild(el("div", "", (r.content == null ? "(🔒 본문 없음)" : r.content.replace(/\s+/g, " ").slice(0, 120)) || "(빈 글)"));
    pv.appendChild(el("div", "meta", fmt(r.data.createdAt) + (r.data.title ? " · " + r.data.title : "") + (r.reasons.length ? " · ⚠️ " + r.reasons.join(", ") : "")));
    const a = el("a", "", "열기"); a.href = "./?" + PARAM[r.mode] + "=" + encodeURIComponent(r.id); a.target = "_blank";
    row.append(cb, pv, a); box.appendChild(row);
  });
  updCount();
}
function updCount() { const n = rows.filter((r) => r.checked).length; $("cl-del").textContent = "🗑 체크한 글 " + n + "개 삭제"; $("cl-del").disabled = !n; }

// ---------- 삭제 (450개씩 나눠서) ----------
async function deleteChecked() {
  const targets = rows.filter((r) => r.checked);
  if (!targets.length || !confirm("체크한 글 " + targets.length + "개를 삭제할까요?\n되돌릴 수 없어요.")) return;
  $("cl-del").disabled = true; let done = 0;
  try {
    let batch = writeBatch(db), ops = 0;
    const flush = async () => { if (ops) { await batch.commit(); batch = writeBatch(db); ops = 0; } };
    for (const r of targets) {
      const ref = doc(db, COL[r.mode], r.id), need = 1 + r.lockedIds.length + (r.mode === "prompt" ? 1 : 0);
      if (ops + need > 450) await flush();
      r.lockedIds.forEach((k) => batch.delete(doc(ref, "locked", k)));
      if (r.mode === "prompt") batch.delete(doc(ref, "media", "main"));
      batch.delete(ref); ops += need; done++;
      if (ops >= 450) { await flush(); say("지우는 중... " + done + " / " + targets.length); }
    }
    await flush();
    rows = rows.filter((r) => !r.checked);
    say(targets.length + "개를 삭제했어요.", "ok"); renderList();
  } catch (e) { console.error(e); say("삭제 중 오류가 났어요. " + done + "개 정도까지 지워졌을 수 있어요. 다시 검사해 주세요. (" + (e.code || e.message) + ")", "err"); }
  updCount();
}

$("cl-load").onclick = loadAll;
$("cl-onlysus").onchange = renderList;
$("cl-all").onclick = () => { const only = $("cl-onlysus").checked; rows.forEach((r) => { if (!only || r.reasons.length) r.checked = true; }); renderList(); };
$("cl-none").onclick = () => { rows.forEach((r) => (r.checked = false)); renderList(); };
$("cl-del").onclick = deleteChecked;
$("cl-backup").onclick = () => {
  const t = rows.filter((r) => r.checked).map((r) => ({ mode: r.mode, id: r.id, post: r.data, content: r.content }));
  if (!t.length) { say("체크한 글이 없어요.", "err"); return; }
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(t, null, 2)], { type: "application/json" }));
  a.download = "popcorn_spam_backup_" + Date.now() + ".json"; a.click();
};
