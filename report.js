/* ============================================================
   report.js — 🚨 글 신고 버튼 + 관리자에게만 보이는 "🛠 관리자" 메뉴
   index.html 이 Firebase 를 먼저 켠 뒤에 불러와요 (index.html 맨 아래 <script type="module" src="report.js">)
   ============================================================ */
import { getApp } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-app.js";
import { getFirestore, collection, addDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-firestore.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-auth.js";

// ★ 관리자 UID (firestore_rules.txt 의 isAdmin, admin.js 와 똑같이)
const ADMIN_UID = "dFS9lorSvPcS30DugsOFHG63Ilt2";

// ★ 신고 사유 (값은 규칙의 ['leak', 'delete', 'etc'] 와 맞춰야 해요)
const REASONS = [
  ["leak", "프롬프트 유출"],
  ["delete", "삭제 요청"],
  ["etc", "기타 (직접 입력)"],
];

const app = getApp();
const db = getFirestore(app);
const auth = getAuth(app);
const $ = (id) => document.getElementById(id);

// ---------- 관리자 메뉴 (홈 화면에 한 칸 추가) ----------
onAuthStateChanged(auth, (user) => {
  const old = $("admin-link"); if (old) old.remove();
  if (!user || user.uid !== ADMIN_UID) return;
  const grid = document.querySelector(".menu-grid"); if (!grid) return;
  const a = document.createElement("a"); a.id = "admin-link"; a.className = "menu-btn wide"; a.href = "admin.html";
  a.innerHTML = "🛠<span>관리자</span>"; grid.appendChild(a);
});

// ---------- 신고 버튼 (글 보기 화면) ----------
const css = document.createElement("style");
css.textContent = `
  .report-link { background: none; border: none; color: #999; font-size: 13px; text-decoration: underline; cursor: pointer; padding: 4px 0; margin-top: 8px; }
  .report-ov { position: fixed; inset: 0; background: rgba(0,0,0,.45); display: flex; align-items: center; justify-content: center; z-index: 200; padding: 16px; }
  .report-card { background: #fff; border-radius: 14px; padding: 20px; width: 100%; max-width: 380px; box-shadow: 0 8px 30px rgba(0,0,0,.2); }
  .report-card h2 { font-size: 18px; margin: 0 0 6px; }
  .report-card p { font-size: 13px; color: #777; margin: 0 0 12px; line-height: 1.5; }
  .report-card label.r { display: flex; align-items: center; gap: 8px; padding: 10px; border: 1px solid #e3e3ee; border-radius: 10px; margin-bottom: 8px; font-size: 15px; cursor: pointer; }
  .report-card textarea { width: 100%; min-height: 80px; border: 1px solid #ccc; border-radius: 8px; padding: 10px; font-size: 14px; font-family: inherit; resize: vertical; box-sizing: border-box; }
  .report-card .row { display: flex; gap: 8px; margin-top: 12px; }
  .report-card .row button { flex: 1; padding: 11px; border-radius: 8px; font-size: 15px; font-weight: bold; cursor: pointer; }
  .report-send { background: #e74c3c; color: #fff; border: none; }
  .report-send:disabled { background: #bbb; }
  .report-cancel { background: #fff; color: #555; border: 1px solid #ccc; }
  .report-msg { font-size: 13px; margin-top: 8px; min-height: 18px; }
`;
document.head.appendChild(css);

const doneKey = (mode, id) => "popcorn-reported:" + mode + "_" + id;
function alreadyReported(mode, id) { try { return localStorage.getItem(doneKey(mode, id)) === "1"; } catch (e) { return false; } }

function openReport(mode, id, btn) {
  const ov = document.createElement("div"); ov.className = "report-ov";
  const card = document.createElement("div"); card.className = "report-card";
  card.innerHTML = "<h2>🚨 이 글 신고하기</h2><p>관리자가 확인한 뒤 처리해요. 신고한 사람은 알려지지 않아요.</p>";
  REASONS.forEach(([v, label], i) => {
    const l = document.createElement("label"); l.className = "r";
    l.innerHTML = '<input type="radio" name="report-reason" value="' + v + '"' + (i === 0 ? " checked" : "") + " />" + label;
    card.appendChild(l);
  });
  const ta = document.createElement("textarea"); ta.maxLength = 300; ta.placeholder = "자세한 내용 (선택, 기타는 필수 · 300자까지)";
  const msg = document.createElement("div"); msg.className = "report-msg";
  const row = document.createElement("div"); row.className = "row";
  const cancel = document.createElement("button"); cancel.className = "report-cancel"; cancel.textContent = "취소";
  const send = document.createElement("button"); send.className = "report-send"; send.textContent = "신고 보내기";
  row.append(cancel, send); card.append(ta, msg, row); ov.appendChild(card); document.body.appendChild(ov);
  const close = () => ov.remove();
  cancel.onclick = close; ov.onclick = (e) => { if (e.target === ov) close(); };
  send.onclick = async () => {
    const reason = card.querySelector('input[name="report-reason"]:checked').value, detail = ta.value.trim().slice(0, 300);
    if (reason === "etc" && !detail) { msg.style.color = "#e74c3c"; msg.textContent = "기타를 고르면 내용을 적어주세요."; ta.focus(); return; }
    send.disabled = true; msg.style.color = "#888"; msg.textContent = "보내는 중...";
    try {
      await addDoc(collection(db, "reports"), { mode, postId: id, reason, detail, createdAt: serverTimestamp() });
      try { localStorage.setItem(doneKey(mode, id), "1"); } catch (e) {}
      btn.textContent = "🚨 신고했어요"; btn.disabled = true;
      close(); alert("신고를 보냈어요. 관리자가 확인할게요.");
    } catch (err) {
      console.error("신고 실패:", err); send.disabled = false; msg.style.color = "#e74c3c";
      msg.textContent = err && err.code === "permission-denied" ? "신고를 보낼 수 없어요. (이미 삭제된 글일 수 있어요)" : "보내지 못했어요. 잠시 뒤 다시 해주세요.";
    }
  };
}

// index.html 이 글을 불러온 뒤 알려줌: { id, mode, exists }
function showReportButton(info) {
  const { id, mode, exists } = info || {};
  const old = $("report-btn"); if (old) old.remove();
  if (!exists || !id) return;
  const btn = document.createElement("button"); btn.id = "report-btn"; btn.type = "button"; btn.className = "report-link";
  if (alreadyReported(mode, id)) { btn.textContent = "🚨 신고했어요"; btn.disabled = true; }
  else { btn.textContent = "🚨 신고하기"; btn.onclick = () => openReport(mode, id, btn); }
  const anchor = $("viewer-error"); if (anchor) anchor.parentNode.insertBefore(btn, anchor);
}
window.addEventListener("popcorn:post", (e) => showReportButton(e.detail));
if (window.POPCORN_POST) showReportButton(window.POPCORN_POST); // 이 파일보다 글이 먼저 불러와졌을 때
