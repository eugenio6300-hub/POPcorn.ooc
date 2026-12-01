(() => {
  const page = location.pathname.split("/").pop().replace(/\.html$/, "");
  const destination = new URL(({excerpt:"/excerpt", "html-viewer":"/html-viewer", admin:"/admin"})[page] || "/", "https://popcorn-ooc.eugenio6300.workers.dev");
  destination.search = location.search;
  destination.hash = location.hash;
  const link = document.querySelector("a");
  link.href = destination.href;
  function offerBackup(text, contents, filename, type) {
    document.querySelector("p").textContent = text;
    const btn = document.createElement("button");
    btn.textContent = "이 기기의 작업 내려받기";
    btn.onclick = () => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([contents], {type}));
      a.download = filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1500);
    };
    link.before(btn, " ");
  }
  async function openNewSite() {
    if (page === "excerpt") {
      const db = await new Promise((resolve,reject) => {
        const r = indexedDB.open("popcorn-excerpt");
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
      });
      if (db.objectStoreNames.contains("kv")) {
        const state = await new Promise((resolve,reject) => {
          const r = db.transaction("kv").objectStore("kv").get("state");
          r.onsuccess = () => resolve(r.result);
          r.onerror = () => reject(r.error);
        });
        db.close();
        if (state) {
          const backup = JSON.stringify({app:"popcorn-excerpt",version:3,savedAt:new Date().toISOString(),state});
          return offerBackup("이 기기에 저장된 발췌기 작업이 있습니다. 파일을 내려받은 뒤 새 발췌기에서 ‘백업 불러오기’를 선택해 주세요.",backup,"POPcorn-발췌기-백업.json","application/json");
        }
      } else db.close();
    }
    if (page === "html-viewer") {
      const saved = JSON.parse(localStorage.getItem("popcorn-htmlviewer") || "{}");
      if (saved.src) return offerBackup("이 기기에 HTML 뷰어 초안이 있습니다. 파일을 내려받은 뒤 새 뷰어에 내용을 붙여넣을 수 있습니다.",saved.src,"POPcorn-뷰어-초안.txt","text/plain");
    }
    location.replace(destination.href);
  }
  openNewSite().catch(() => { document.querySelector("p").textContent = "브라우저 저장소를 확인하지 못했습니다. 아래 링크에서 새 사이트를 열 수 있습니다."; });
})();
