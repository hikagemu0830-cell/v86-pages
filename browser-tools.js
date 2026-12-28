(() => {
  if (window.__browserToolsInstallerStarted) return;
  window.__browserToolsInstallerStarted = true;

  const chromeScript = String.raw`(() => {
    const setBool = (name, value) => { try { Services.prefs.setBoolPref(name, value); } catch (_) {} };
    try { Services.prefs.setStringPref("browser.contentblocking.category", "strict"); } catch (_) {}
    setBool("privacy.trackingprotection.enabled", true);
    setBool("privacy.trackingprotection.pbmode.enabled", true);
    setBool("privacy.trackingprotection.socialtracking.enabled", true);
    setBool("privacy.trackingprotection.cryptomining.enabled", true);
    setBool("privacy.trackingprotection.fingerprinting.enabled", true);
    try {
      Services.prefs.setStringPref("browser.search.defaultenginename", "Google");
      Services.prefs.setStringPref("browser.search.selectedEngine", "Google");
      Services.prefs.setStringPref("browser.urlbar.placeholderName", "Google");
      Services.prefs.setStringPref("browser.startup.homepage", "https://www.google.com/");
    } catch (_) {}
    try {
      setTimeout(async () => {
        try {
          if (Services.search && typeof Services.search.init === "function" && !Services.search.isInitialized) await Services.search.init();
          const engine = Services.search && Services.search.getEngineByName("Google");
          if (engine && Services.search.setDefault) await Services.search.setDefault(engine);
        } catch (_) {}
      }, 0);
    } catch (_) {}

    const doc = document;
    try{const st=doc.createElement("style");st.textContent="#appMenu-popup panelview,#PanelUI-menu-button + panel panelview,.panel-viewstack{max-height:90vh!important;overflow-y:auto!important}";doc.documentElement.appendChild(st);}catch(_){}

    const openGoogle = () => { try { openTrustedLinkIn("https://www.google.com/", "current"); } catch (_) {} };
    setBool("browser.download.autohideButton", false);
    const downloadsButton = doc.getElementById("downloads-button");
    if (downloadsButton) { downloadsButton.removeAttribute("hidden"); downloadsButton.style.removeProperty("display"); }
    const bar = doc.getElementById("nav-bar-customization-target") || doc.getElementById("nav-bar");
    if (!bar) return "toolbar-not-ready";
    const existing = doc.getElementById("codex-vpn-toolbar-button");
    if (existing) {
      existing.removeAttribute("hidden");
      existing.style.removeProperty("display");
      if (existing.parentNode !== bar) bar.appendChild(existing);
      openGoogle();
      return "installed";
    }
    const button = doc.createXULElement("toolbarbutton");
    button.id = "codex-vpn-toolbar-button";
    button.setAttribute("class", "toolbarbutton-1 chromeclass-toolbar-additional");
    button.setAttribute("label", "VPN");
    button.setAttribute("image", "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath fill='%23ffffff' d='M8 1l6 2.5V8c0 3.5-2.5 6-6 7C4.5 14 2 11.5 2 8V3.5z'/%3E%3C/svg%3E");
    button.setAttribute("showlabel", "true");
    button.setAttribute("tooltiptext", "VPN（ベータ）");
    button.setAttribute("removable", "true");
    button.style.setProperty("border-radius", "16px", "important");
    button.style.setProperty("padding-inline", "8px", "important");
    button.style.setProperty("color", "#ffffff", "important");
    button.style.setProperty("background-color", "#3b3b3b", "important");
    bar.appendChild(button);

    const panel = doc.createXULElement("panel");
    panel.id = "codex-vpn-panel";
    panel.setAttribute("type", "arrow");
    panel.setAttribute("flip", "slide");
    panel.style.setProperty("padding", "0", "important");
    panel.style.setProperty("border", "0", "important");
    panel.style.setProperty("background", "transparent", "important");
    panel.style.setProperty("box-shadow", "0 8px 28px rgba(0,0,0,.55)", "important");

    const ns = "http://www.w3.org/1999/xhtml";
    const make = (tag, css, text) => {
      const node = doc.createElementNS(ns, tag);
      if (css) node.style.cssText = css;
      if (text !== undefined) node.textContent = text;
      return node;
    };
    const card = make("div", "width:337px;min-height:478px;box-sizing:border-box;background:#000;color:#fff;border:1px solid #333;border-radius:16px;padding:16px 23px;font:14px/1.35 system-ui,-apple-system,sans-serif;display:flex;flex-direction:column;align-items:stretch;");
    const heading = make("div", "text-align:center;font-size:14px;font-weight:700;margin:0 0 14px;", "VPN BETA");
    card.appendChild(heading);

    const svg = doc.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 100 100");
    svg.setAttribute("width", "64");
    svg.setAttribute("height", "64");
    svg.style.cssText = "display:block;margin:0 auto 20px;overflow:visible;";
    const defs = doc.createElementNS("http://www.w3.org/2000/svg", "defs");
    const grad = doc.createElementNS("http://www.w3.org/2000/svg", "linearGradient");
    grad.setAttribute("id", "codex-vpn-purple");
    grad.setAttribute("x1", "0"); grad.setAttribute("y1", "0"); grad.setAttribute("x2", "1"); grad.setAttribute("y2", "1");
    const stop1 = doc.createElementNS("http://www.w3.org/2000/svg", "stop"); stop1.setAttribute("offset", "0"); stop1.setAttribute("stop-color", "#ff3fc5");
    const stop2 = doc.createElementNS("http://www.w3.org/2000/svg", "stop"); stop2.setAttribute("offset", "1"); stop2.setAttribute("stop-color", "#5423ff");
    grad.appendChild(stop1); grad.appendChild(stop2); defs.appendChild(grad); svg.appendChild(defs);
    const shield = doc.createElementNS("http://www.w3.org/2000/svg", "path");
    shield.setAttribute("d", "M50 4 88 22v28c0 22-15 39-38 46C27 89 12 72 12 50V22z");
    shield.setAttribute("fill", "url(#codex-vpn-purple)"); svg.appendChild(shield);
    const check = doc.createElementNS("http://www.w3.org/2000/svg", "path");
    check.setAttribute("d", "M22 48 42 69 82 20"); check.setAttribute("fill", "none"); check.setAttribute("stroke", "#ff9a00"); check.setAttribute("stroke-width", "11"); check.setAttribute("stroke-linecap", "round"); check.setAttribute("stroke-linejoin", "round"); svg.appendChild(check);
    card.appendChild(svg);

    const title = make("div", "font-size:18px;font-weight:700;line-height:1.45;margin:0 0 12px;", "Firefox の組み込み VPN をお試しください");
    card.appendChild(title);
    const body = make("div", "font-size:14px;line-height:1.35;margin:0 0 10px;", "Firefox であなたの現在位置を隠すことができます。いくつかの場所から選ぶか、最速の場所を Firefox にピックアップさせます。");
    card.appendChild(body);

    const row = make("div", "display:flex;gap:9px;align-items:flex-start;font-size:13px;line-height:1.3;margin:3px 0 7px;");
    row.appendChild(make("span", "font-size:17px;line-height:1;", "・"));
    row.appendChild(make("span", "flex:1;", "現在の中継接続はVPN接続とは別です。"));
    card.appendChild(row);

    const protectTitle = make("div", "font-size:14px;font-weight:700;margin:7px 0 4px;", "広告・トラッカー保護: 有効");
    card.appendChild(protectTitle);
    const protect = make("div", "font-size:12px;line-height:1.35;color:#c9c9c9;margin:0;", "Firefoxの強化型トラッキング防止を「厳格」に設定しました。既知の追跡コンテンツや一部の広告をブロックします。");
    card.appendChild(protect);

    const start = make("button", "align-self:center;width:200px;height:36px;border:0;border-radius:4px;background:#0060df;color:#fff;font:700 14px system-ui,sans-serif;margin:16px auto 10px;cursor:pointer;", "はじめる");
    start.addEventListener("click", () => {
      start.textContent = "接続先が未設定です";
      start.disabled = true;
      start.style.background = "#555";
    });
    card.appendChild(start);
    const footer = make("div", "font-size:11px;line-height:1.35;text-align:center;color:#b8b8b8;", "続行すると、VPN接続先の設定が必要であることを確認したものとみなされます。");
    card.appendChild(footer);

    panel.appendChild(card);
    const popupSet = doc.getElementById("mainPopupSet");
    (popupSet || doc.documentElement).appendChild(panel);
    button.addEventListener("command", () => {
      if (panel.state === "open") panel.hidePopup();
      else panel.openPopup(button, "after_end", 0, 6, false, false);
    });
    openGoogle();
    return "installed";
  })()`;

  window.__browserToolsChromeSource = chromeScript;
  let attempts = 0;
  const timer = window.setInterval(async () => {
    attempts += 1;
    if (typeof window.geckoEvalChrome !== "function") {
      if (attempts > 1800) window.clearInterval(timer);
      return;
    }
    try {
      const result = await window.geckoEvalChrome(chromeScript);
      if (result === "installed") window.clearInterval(timer);
    } catch (_) {
      if (attempts > 1800) window.clearInterval(timer);
    }
  }, 1000);
})();

(() => {
  const seen = new Set();
  async function scan(dir, prefix) {
    for await (const [name, handle] of dir.entries()) {
      if (handle.kind === "directory") { if (name !== "storage") await scan(handle, prefix + name + "/"); continue; }
      const key = prefix + name;
      if (seen.has(key)) continue;
      const file = await handle.getFile();
      if (Date.now() - file.lastModified > 120000) { seen.add(key); continue; }
      seen.add(key);
      const url = URL.createObjectURL(file);
      const a = document.createElement("a"); a.href = url; a.download = name; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    }
  }
  setInterval(async () => {
    try {
      const root = await navigator.storage.getDirectory();
      const profile = await root.getDirectoryHandle("gecko-profile");
      const downloads = await profile.getDirectoryHandle("Downloads");
      await scan(downloads, "");
    } catch (_) {}
  }, 5000);
})();
