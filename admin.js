/* ============================================================
   admin.js — 🛠 관리자 화면: 링크로 글 찾아 삭제 / 신고 목록
   실제 권한은 Firestore 규칙(isAdmin)이 막아요. 여기 UID 는 화면 표시용이에요.
   ============================================================ */
import { initializeApp } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-app.js";
import { getFirestore, collection, doc, getDoc, getDocs, writeBatch, query, where, orderBy, limit } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-firestore.js";
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-auth.js";

const ADMIN_UID = "dFS9lorSvPcS30DugsOFHG63Ilt2"; // ★ firestore_rules.txt 의 isAdmin, report.js 와 똑같이
const firebaseConfig = { // index.html 과 같은 값
  apiKey: "AIzaSyA6RzzQpUim0lZJCiOF1qd9rvSKdGqHNhA",
  authDomain: "oocnetrealese.firebaseapp.com",
  projectId: "oocnetrealese",
  storageBucket: "oocnetrealese.firebasestorage.app",
  messagingSenderId: "408692210635",
  appId: "1:408692210635:web:fa40257dd48a4145db144e",
};
const app = initializeApp(firebaseConfig), db = getFirestore(app), auth = getAuth(app);
const $ = (id) => document.getElementById(id);
const COL = { ooc: "posts", prompt: "promptPosts" }, PARAM = { ooc: "id", prompt: "p" }, LABEL = { ooc: "OOC", prompt: "prompt" };
const REASON = { leak: "프롬프트 유출", delete: "삭제 요청", etc: "기타" };
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const fmt = (ts) => { try { const d = ts.toDate(); return d.getFullYear() + "." + (d.getMonth() + 1) + "." + d.getDate() + " " + String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); } catch (e) { return ""; } };
const say = (id, text, kind) => { $(id).textContent = text; $(id).className = "msg" + (kind ? " " + kind : ""); };
const postLink = (mode, id) => "./?" + PARAM[mode] + "=" + encodeURIComponent(id);

// ---------- 로그인 상태 ----------
onAuthStateChanged(auth, (user) => {
  $("login-card").classList.toggle("hidden", !!user);
  $("admin-area").classList.toggle("hidden", !(user && user.uid === ADMIN_UID));
  $("who").textContent = user ? user.email || "" : "";
  if (!user) say("state-msg", "관리자 계정으로 로그인해 주세요.");
  else if (user.uid !== ADMIN_UID) say("state-msg", "이 계정은 관리자가 아니에요. 다른 계정으로 로그인해 주세요.", "err");
  else { say("state-msg", "관리자로 로그인했어요.", "ok"); loadReports(); }
  if (user && user.uid !== ADMIN_UID) { const b = el("button", "btn ghost small", "로그아웃"); b.onclick = () => signOut(auth); $("state-msg").appendChild(document.createElement("br")); $("state-msg").appendChild(b); }
});
$("login-btn").onclick = async () => {
  say("login-msg", "");
  try { await signInWithEmailAndPassword(auth, $("login-email").value.trim(), $("login-pw").value); }
  catch (e) { say("login-msg", "로그인하지 못했어요. 이메일과 비밀번호를 확인해 주세요.", "err"); }
};
$("logout-btn").onclick = () => signOut(auth);

// ---------- 링크 → (모드, 글 ID) ----------
function parseTarget(text) {
  text = text.trim(); if (!text) return null;
  try {
    const u = new URL(text, location.href), q = u.searchParams;
    if (q.get("p")) return { mode: "prompt", id: q.get("p") };
    if (q.get("id")) return { mode: "ooc", id: q.get("id") };
  } catch (e) {}
  if (/^[A-Za-z0-9_-]{6,100}$/.test(text)) return { mode: "", id: text }; // ID 만 넣은 경우: 두 곳 다 찾아봄
  return null;
}

// ---------- 글 찾기 ----------
let current = null; // { mode, id, data, lockedIds, reportIds }
async function reportsFor(mode, id) {
  const snap = await getDocs(query(collection(db, "reports"), where("postId", "==", id)));
  return snap.docs.filter((d) => d.data().mode === mode);
}
async function findPost(target) {
  $("post-box").innerHTML = ""; current = null; say("find-msg", "찾는 중...");
  try {
    let mode = target.mode, snap = null;
    for (const m of mode ? [mode] : ["ooc", "prompt"]) { const s = await getDoc(doc(db, COL[m], target.id)); if (s.exists()) { snap = s; mode = m; break; } }
    const reps = await reportsFor(mode || "ooc", target.id).catch(() => []);
    if (!snap) {
      say("find-msg", "글이 없어요. (이미 지워졌거나 링크가 틀렸어요)" + (reps.length ? " 남은 신고 " + reps.length + "개는 아래에서 지울 수 있어요." : ""), "err");
      if (reps.length) { const b = el("button", "btn ghost small", "남은 신고 지우기"); b.onclick = () => dismiss(reps.map((d) => d.id)); $("post-box").appendChild(b); }
      return;
    }
    const data = snap.data(), ref = snap.ref;
    const locked = data.hasPassword ? (await getDocs(collection(ref, "locked"))).docs : [];
    let image = data.image || "";
    if (mode === "prompt" && !image) { try { const md = await getDoc(doc(ref, "media", "main")); if (md.exists()) image = md.data().image || ""; } catch (e) {} }
    current = { mode, id: target.id, data, lockedIds: locked.map((d) => d.id), reportIds: reps.map((d) => d.id) };
    say("find-msg", "");
    renderPost(data, locked, image, reps);
  } catch (e) { console.error(e); say("find-msg", e.code === "permission-denied" ? "권한이 없어요. 규칙을 업데이트했는지 확인해 주세요." : "찾는 중 오류가 났어요.", "err"); }
}
function renderPost(data, locked, image, reps) {
  const box = $("post-box"), { mode, id } = current;
  const badges = el("div"); badges.style.marginTop = "12px";
  badges.appendChild(el("span", "badge", LABEL[mode]));
  if (data.isAdult) badges.appendChild(el("span", "badge red", "🔞 성인"));
  if (data.hasPassword || data.passwordHash) badges.appendChild(el("span", "badge gray", "🔒 비밀번호"));
  (data.tags || []).forEach((t) => badges.appendChild(el("span", "badge gray", "#" + t)));
  box.appendChild(badges);
  box.appendChild(el("div", "post-title", data.title || "(제목 없음)"));
  box.appendChild(el("p", "sub", "ID: " + id + " · " + fmt(data.createdAt) + (reps.length ? " · 🚨 신고 " + reps.length + "개" : "")));
  const contents = data.hasPassword ? locked.map((d) => d.data().content || "") : [data.content || ""];
  contents.forEach((c) => { const ta = el("textarea"); ta.readOnly = true; ta.value = c; ta.style.marginTop = "8px"; box.appendChild(ta); });
  if (data.hasPassword && !locked.length) box.appendChild(el("p", "sub", "비밀번호 본문을 찾지 못했어요."));
  const img = image || (locked[0] && locked[0].data().image) || "";
  if (typeof img === "string" && img.startsWith("data:image/")) { const im = el("img", "thumb"); im.src = img; box.appendChild(im); }
  if (reps.length) {
    const ul = el("ul"); ul.style.fontSize = "13px";
    reps.forEach((d) => { const r = d.data(); ul.appendChild(el("li", "", "[" + (REASON[r.reason] || r.reason) + "] " + (r.detail || "") + " · " + fmt(r.createdAt))); });
    box.appendChild(ul);
  }
  const row = el("div", "row");
  const open = el("a", "btn ghost small", "🔗 글 열기"); open.href = postLink(mode, id); open.target = "_blank";
  const bk = el("button", "btn ghost small", "💾 지우기 전 백업"); bk.onclick = () => {
    const blob = new Blob([JSON.stringify({ mode, id, post: data, locked: locked.map((d) => d.data()), image }, null, 2)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "popcorn_" + mode + "_" + id + ".json"; a.click();
  };
  const del = el("button", "btn danger small", "🗑 이 글 삭제"); del.onclick = deleteCurrent;
  row.append(open, bk, del); box.appendChild(row);
  if (reps.length) { const dm = el("button", "btn ghost small", "삭제 없이 신고만 지우기"); dm.onclick = () => dismiss(current.reportIds); row.appendChild(dm); }
}
$("find-btn").onclick = () => { const t = parseTarget($("find-input").value); if (!t) { say("find-msg", "링크나 글 ID를 확인해 주세요.", "err"); return; } findPost(t); };
$("find-input").onkeydown = (e) => { if (e.key === "Enter") $("find-btn").click(); };

// ---------- 삭제: 본문 + 비밀번호 본문 + 예시 이미지 + 이 글의 신고 ----------
async function deleteCurrent() {
  if (!current) return;
  const { mode, id, data } = current;
  if (!confirm("'" + (data.title || id) + "' 글을 삭제할까요?\n되돌릴 수 없어요.")) return;
  try {
    const ref = doc(db, COL[mode], id), batch = writeBatch(db);
    current.lockedIds.forEach((k) => batch.delete(doc(ref, "locked", k)));
    if (mode === "prompt") batch.delete(doc(ref, "media", "main"));
    current.reportIds.forEach((r) => batch.delete(doc(db, "reports", r)));
    batch.delete(ref);
    await batch.commit();
    $("post-box").innerHTML = ""; current = null;
    say("find-msg", "삭제했어요.", "ok"); loadReports();
  } catch (e) { console.error(e); say("find-msg", e.code === "permission-denied" ? "삭제 권한이 없어요. 규칙을 업데이트했는지 확인해 주세요." : "삭제 중 오류가 났어요.", "err"); }
}
async function dismiss(ids) {
  if (!ids.length || !confirm("신고 " + ids.length + "개를 지울까요? (글은 그대로 둬요)")) return;
  try { const b = writeBatch(db); ids.forEach((r) => b.delete(doc(db, "reports", r))); await b.commit(); say("find-msg", "신고를 지웠어요.", "ok"); $("post-box").innerHTML = ""; current = null; loadReports(); }
  catch (e) { console.error(e); alert("지우지 못했어요."); }
}

// ---------- 신고 목록 (글별로 묶음) ----------
async function loadReports() {
  const box = $("rep-list"); box.innerHTML = ""; box.appendChild(el("p", "sub", "불러오는 중..."));
  try {
    const snap = await getDocs(query(collection(db, "reports"), orderBy("createdAt", "desc"), limit(100)));
    box.innerHTML = "";
    const groups = new Map();
    snap.forEach((d) => { const r = d.data(), k = r.mode + "_" + r.postId; if (!groups.has(k)) groups.set(k, { mode: r.mode, postId: r.postId, items: [] }); groups.get(k).items.push(Object.assign({ _id: d.id }, r)); });
    $("rep-count").textContent = snap.docs.length ? "· 글 " + groups.size + "개 / 신고 " + snap.docs.length + "개" : "";
    if (!groups.size) { box.appendChild(el("p", "sub", "들어온 신고가 없어요. 🎉")); return; }
    groups.forEach((g) => {
      const card = el("div", "rep"), head = el("div", "rep-head");
      const counts = {}; g.items.forEach((r) => (counts[r.reason] = (counts[r.reason] || 0) + 1));
      const left = el("div"); left.appendChild(el("span", "badge", LABEL[g.mode] || g.mode));
      Object.keys(counts).forEach((k) => left.appendChild(el("span", "badge red", (REASON[k] || k) + " " + counts[k])));
      left.appendChild(el("span", "sub", " " + g.postId));
      const btns = el("div");
      const chk = el("button", "btn small", "확인하기"); chk.onclick = () => { $("find-input").value = postLink(g.mode, g.postId); findPost({ mode: g.mode, id: g.postId }); window.scrollTo({ top: 0, behavior: "smooth" }); };
      const dm = el("button", "btn ghost small", "신고 지우기"); dm.style.marginLeft = "6px"; dm.onclick = () => dismiss(g.items.map((r) => r._id));
      btns.append(chk, dm); head.append(left, btns); card.appendChild(head);
      const ul = el("ul"); g.items.forEach((r) => ul.appendChild(el("li", "", "[" + (REASON[r.reason] || r.reason) + "] " + (r.detail || "(내용 없음)") + " · " + fmt(r.createdAt))));
      card.appendChild(ul); box.appendChild(card);
    });
  } catch (e) { console.error(e); box.innerHTML = ""; box.appendChild(el("p", "msg err", e.code === "permission-denied" ? "신고를 볼 권한이 없어요. 규칙을 업데이트했는지 확인해 주세요." : "불러오지 못했어요.")); }
}
$("rep-refresh").onclick = loadReports;
