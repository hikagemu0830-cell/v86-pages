(() => {
  if (window.__v86FileBridgeStarted) return;
  window.__v86FileBridgeStarted = true;

  const style = document.createElement("style");
  style.textContent = `
    #v86-file-bridge { position: fixed; right: 14px; bottom: 14px; z-index: 2147483000; font: 13px/1.4 system-ui, sans-serif; color: #f8f8fb; }
    #v86-file-toggle { border: 1px solid #777; border-radius: 999px; padding: 9px 14px; color: #fff; background: #25232b; box-shadow: 0 3px 14px #0007; font: 600 13px system-ui,sans-serif; cursor: pointer; }
    #v86-file-panel { width: min(350px, calc(100vw - 28px)); max-height: min(65vh, 480px); overflow: auto; box-sizing: border-box; margin-bottom: 8px; padding: 14px; border: 1px solid #595762; border-radius: 14px; background: #24232b; box-shadow: 0 12px 34px #0009; }
    #v86-file-panel[hidden] { display: none; }
    #v86-file-actions { display: flex; gap: 8px; margin: 10px 0; }
    #v86-file-actions button, .v86-file-save { border: 1px solid #6a6873; border-radius: 8px; padding: 7px 10px; color: #fff; background: #3c3a45; font: 600 12px system-ui,sans-serif; cursor: pointer; }
    #v86-file-status { min-height: 18px; color: #c9c7d1; font-size: 12px; }
    #v86-file-list { display: flex; flex-direction: column; gap: 6px; }
    .v86-file-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 7px 8px; border-radius: 8px; background: #302e38; }
    .v86-file-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .v86-file-save { flex: 0 0 auto; padding: 5px 8px; }
  `;
  document.head.appendChild(style);

  const box = document.createElement("div");
  box.id = "v86-file-bridge";
  const panel = document.createElement("section");
  panel.id = "v86-file-panel";
  panel.hidden = true;
  panel.setAttribute("aria-label", "Firefoxのファイル転送");
  const heading = document.createElement("strong");
  heading.textContent = "Firefox ファイル";
  panel.appendChild(heading);
  const info = document.createElement("p");
  info.style.cssText = "margin:6px 0;color:#c9c7d1;font-size:12px;";
  info.textContent = "PCとの間でFirefoxのDownloadsを転送します。アップロードしたファイルはWebサイトのファイル選択で選べます。";
  panel.appendChild(info);
  const actions = document.createElement("div");
  actions.id = "v86-file-actions";
  const upload = document.createElement("button");
  upload.type = "button";
  upload.textContent = "PCから追加";
  const refresh = document.createElement("button");
  refresh.type = "button";
  refresh.textContent = "一覧を更新";
  actions.append(upload, refresh);
  panel.appendChild(actions);
  const status = document.createElement("div");
  status.id = "v86-file-status";
  panel.appendChild(status);
  const list = document.createElement("div");
  list.id = "v86-file-list";
  panel.appendChild(list);
  const input = document.createElement("input");
  input.type = "file";
  input.multiple = true;
  input.hidden = true;
  input.setAttribute("aria-label", "Firefoxへ追加するファイル");
  const toggle = document.createElement("button");
  toggle.id = "v86-file-toggle";
  toggle.type = "button";
  toggle.textContent = "ファイル";
  toggle.setAttribute("aria-expanded", "false");
  box.append(panel, toggle, input);
  document.body.appendChild(box);

  async function downloadsDirectory() {
    const root = await navigator.storage.getDirectory();
    const profile = await root.getDirectoryHandle("gecko-profile", { create: true });
    return profile.getDirectoryHandle("Downloads", { create: true });
  }

  function safeName(name) {
    const cleaned = String(name || "file").replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").trim();
    return cleaned || "file";
  }

  async function uniqueHandle(dir, original) {
    const dot = original.lastIndexOf(".");
    const stem = dot > 0 ? original.slice(0, dot) : original;
    const ext = dot > 0 ? original.slice(dot) : "";
    for (let i = 0; i < 1000; i++) {
      const name = i === 0 ? original : `${stem} (${i})${ext}`;
      try { await dir.getFileHandle(name); } catch (e) {
        if (e && e.name === "NotFoundError") return { name, handle: await dir.getFileHandle(name, { create: true }) };
        throw e;
      }
    }
    throw new Error("同じ名前のファイルが多すぎます");
  }

  async function importFiles(files) {
    if (!files.length) return;
    status.textContent = "Firefoxへ取り込み中…";
    try {
      const dir = await downloadsDirectory();
      const saved = [];
      for (const file of files) {
        const result = await uniqueHandle(dir, safeName(file.name));
        const stream = await result.handle.createWritable({ keepExistingData: false });
        await stream.write(file);
        await stream.close();
        saved.push(result.name);
      }
      status.textContent = `${saved.length}個のファイルをFirefoxのDownloadsへ追加しました`;
      await refreshFiles();
    } catch (error) {
      status.textContent = `取り込みに失敗しました: ${error?.message || error}`;
    }
  }

  async function refreshFiles() {
    list.replaceChildren();
    try {
      const dir = await downloadsDirectory();
      const files = [];
      for await (const [name, handle] of dir.entries()) {
        if (handle.kind !== "file") continue;
        const file = await handle.getFile();
        files.push({ name, file });
      }
      files.sort((a, b) => b.file.lastModified - a.file.lastModified || a.name.localeCompare(b.name));
      if (!files.length) {
        const empty = document.createElement("div");
        empty.style.cssText = "padding:7px 0;color:#aaa;font-size:12px;";
        empty.textContent = "Downloadsにファイルはありません";
        list.appendChild(empty);
        return;
      }
      for (const item of files.slice(0, 60)) {
        const row = document.createElement("div");
        row.className = "v86-file-row";
        const name = document.createElement("span");
        name.className = "v86-file-name";
        name.textContent = `${item.name} · ${item.file.size.toLocaleString()} bytes`;
        name.title = item.name;
        const save = document.createElement("button");
        save.className = "v86-file-save";
        save.type = "button";
        save.textContent = "保存";
        save.addEventListener("click", () => {
          const url = URL.createObjectURL(item.file);
          const anchor = document.createElement("a");
          anchor.href = url;
          anchor.download = item.name;
          anchor.click();
          setTimeout(() => URL.revokeObjectURL(url), 60000);
        });
        row.append(name, save);
        list.appendChild(row);
      }
    } catch (error) {
      status.textContent = `Downloadsを開けません: ${error?.message || error}`;
    }
  }

  toggle.addEventListener("click", async () => {
    panel.hidden = !panel.hidden;
    toggle.setAttribute("aria-expanded", String(!panel.hidden));
    if (!panel.hidden) await refreshFiles();
  });
  upload.addEventListener("click", () => input.click());
  input.addEventListener("change", () => {
    void importFiles(Array.from(input.files || []));
    input.value = "";
  });
  refresh.addEventListener("click", () => void refreshFiles());
})();