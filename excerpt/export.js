/* ============================================================
   export.js — 이미지(PNG) · PDF 저장, 백업 파일 저장/불러오기/초기화
   ============================================================ */
(function (EX) {
  "use strict";
  const $ = EX.$;

  // 라이브러리 없이 만드는 간단한 PDF (쪽마다 JPEG 한 장)
  function makePdf(pages) {
    const enc = new TextEncoder(); const chunks = []; let len = 0; const offsets = [];
    const push = (d) => { const u = typeof d === "string" ? enc.encode(d) : d; chunks.push(u); len += u.length; };
    const obj = (id, fn) => { offsets[id] = len; push(id + " 0 obj\n"); fn(); push("endobj\n"); };
    push("%PDF-1.4\n"); push(new Uint8Array([37, 226, 227, 207, 211, 10]));
    const n = pages.length;
    obj(1, () => push("<< /Type /Catalog /Pages 2 0 R >>\n"));
    obj(2, () => push("<< /Type /Pages /Kids [" + pages.map((_, i) => (3 + 3 * i) + " 0 R").join(" ") + "] /Count " + n + " >>\n"));
    pages.forEach((p, i) => {
      const pid = 3 + 3 * i, cid = 4 + 3 * i, iid = 5 + 3 * i;
      const pw = +(p.w * 0.75).toFixed(2), ph = +(p.h * 0.75).toFixed(2);
      const content = "q " + pw + " 0 0 " + ph + " 0 0 cm /Im0 Do Q";
      obj(pid, () => push("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + pw + " " + ph + "] /Resources << /XObject << /Im0 " + iid + " 0 R >> >> /Contents " + cid + " 0 R >>\n"));
      obj(cid, () => push("<< /Length " + content.length + " >>\nstream\n" + content + "\nendstream\n"));
      obj(iid, () => {
        push("<< /Type /XObject /Subtype /Image /Width " + p.w + " /Height " + p.h + " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " + p.jpeg.length + " >>\nstream\n");
        push(p.jpeg); push("\nendstream\n");
      });
    });
    const total = 3 + 3 * n, xrefPos = len;
    let xref = "xref\n0 " + total + "\n0000000000 65535 f \n";
    for (let id = 1; id < total; id++) xref += String(offsets[id]).padStart(10, "0") + " 00000 n \n";
    push(xref); push("trailer\n<< /Size " + total + " /Root 1 0 R >>\nstartxref\n" + xrefPos + "\n%%EOF\n");
    return new Blob(chunks, { type: "application/pdf" });
  }

  EX.wireExport = function () {
    $("save-all").onclick = async () => {
      if (!(await EX.waitRender())) { EX.toast("저장할 내용이 없어요."); return; }
      for (let i = 0; i < EX.currentPages.length; i++) {
        const bl = await new Promise((r) => EX.currentPages[i].toBlob(r, "image/png"));
        EX.download(bl, "발췌_" + EX.pad2(i + 1) + ".png");
        await EX.sleep(450);
      }
      EX.toast(EX.currentPages.length + "장을 저장했어요. (여러 장이면 브라우저가 허용을 물을 수 있어요)");
    };
    $("save-pdf").onclick = async () => {
      if (!(await EX.waitRender())) { EX.toast("저장할 내용이 없어요."); return; }
      const pages = [];
      for (const cv of EX.currentPages) {
        const bl = await new Promise((r) => cv.toBlob(r, "image/jpeg", 0.92));
        pages.push({ jpeg: new Uint8Array(await bl.arrayBuffer()), w: cv.width, h: cv.height });
      }
      EX.download(makePdf(pages), "발췌.pdf");
    };

    // 백업
    $("bk-save").onclick = () => {
      const data = JSON.stringify({ app: "popcorn-excerpt", version: 3, savedAt: new Date().toISOString(), state: EX.state });
      const d = new Date();
      EX.download(new Blob([data], { type: "application/json" }), "발췌기_백업_" + d.getFullYear() + EX.pad2(d.getMonth() + 1) + EX.pad2(d.getDate()) + ".json");
    };
    $("bk-load").onchange = async () => {
      const f = $("bk-load").files && $("bk-load").files[0]; $("bk-load").value = "";
      if (!f) return;
      try {
        const json = JSON.parse(await f.text());
        if (!json || json.app !== "popcorn-excerpt" || !json.state) throw new Error("형식");
        if (!confirm("지금 작업 중인 내용이 백업 파일 내용으로 바뀌어요. 계속할까요?")) return;
        EX.state = EX.mergeState(json.state);
        EX.applyStateToControls(); EX.renderBlocks(); EX.changed();
        EX.toast("백업을 불러왔어요.");
      } catch (e) { EX.toast("발췌기 백업 파일이 아니에요."); }
    };
    $("bk-reset").onclick = async () => {
      if (!confirm("블록, 설정, 캐릭터 프로필이 모두 지워져요. 되돌릴 수 없어요.\n(백업 파일은 먼저 저장하셨나요?)")) return;
      EX.state = EX.defState(); EX.imgCache.clear();
      try { await EX.idbDel("state"); } catch (e) {}
      EX.applyStateToControls(); EX.renderBlocks(); EX.renderAll();
      EX.toast("모두 지웠어요.");
    };
  };
})(window.EX);
