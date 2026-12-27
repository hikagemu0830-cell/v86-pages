(() => {
  if (window.__browserToolsInstallerStarted) return;
  window.__browserToolsInstallerStarted = true;

  const chromeScript = String.raw`(() => {
    const setBool = (name, value) => {
      try { Services.prefs.setBoolPref(name, value); } catch (_) {}
    };
    const getBool = (name, fallback) => {
      try { return Services.prefs.getBoolPref(name); } catch (_) { return fallback; }
    };

    try {
      const adblockEnabled = getBool("extensions.codexAdblock.enabled", ${e.adblockEnabled?`true`:`false`});
      Services.prefs.setStringPref("browser.contentblocking.category", adblockEnabled ? "strict" : "standard");
      setBool("privacy.trackingprotection.enabled", adblockEnabled);
      setBool("privacy.trackingprotection.pbmode.enabled", adblockEnabled);
      setBool("privacy.trackingprotection.socialtracking.enabled", adblockEnabled);
      setBool("privacy.trackingprotection.cryptomining.enabled", adblockEnabled);
      setBool("privacy.trackingprotection.fingerprinting.enabled", adblockEnabled);
    } catch (_) {}

    const doc = document;
    const BTN_ID = "codex-vpn-toolbar-button";
    const PANEL_ID = "codex-vpn-panel";

    // 三本線のメニューボタン (#PanelUI-menu-button) のすぐ左に配置する
    const placeBeforeHamburger = (btn) => {
      const menuBtn = doc.getElementById("PanelUI-menu-button");
      if (menuBtn && menuBtn.parentNode) {
        if (btn.parentNode !== menuBtn.parentNode || btn.nextElementSibling !== menuBtn) {
          menuBtn.parentNode.insertBefore(btn, menuBtn);
        }
        return true;
      }
      const fallbackRef = doc.getElementById("unified-extensions-button") || doc.getElementById("fxa-toolbar-menu-button");
      if (fallbackRef && fallbackRef.parentNode) {
        if (fallbackRef.nextSibling) {
          fallbackRef.parentNode.insertBefore(btn, fallbackRef.nextSibling);
        } else {
          fallbackRef.parentNode.appendChild(btn);
        }
        return true;
      }
      const bar = doc.getElementById("nav-bar-customization-target") || doc.getElementById("nav-bar");
      if (bar) {
        if (btn.parentNode !== bar) bar.appendChild(btn);
        return true;
      }
      return false;
    };

    const existing = doc.getElementById(BTN_ID);
    if (existing) {
      placeBeforeHamburger(existing);
      return "installed";
    }

    const bar = doc.getElementById("PanelUI-menu-button")?.parentNode ||
                doc.getElementById("nav-bar-customization-target") ||
                doc.getElementById("nav-bar");
    if (!bar) return "toolbar-not-ready";

    // 既存スタイルの干渉を抑え、スクリーンショットそっくりのピル型ボタンを生成
    const ns = "http://www.w3.org/1999/xhtml";
    const button = doc.createXULElement("toolbarbutton");
    button.id = BTN_ID;
    button.setAttribute("class", "toolbarbutton-1 chromeclass-toolbar-additional");
    button.setAttribute("label", "");
    button.setAttribute("aria-label", "VPN BETA");
    button.setAttribute("tooltiptext", "VPN BETA");
    button.setAttribute("removable", "false");
    button.setAttribute("context", "");

    // スタイルシートを一度だけ注入（ホバー・アクティブ・XULデフォルトアイコン非表示）
    const styleId = "codex-vpn-toolbar-style";
    if (!doc.getElementById(styleId)) {
      const styleEl = doc.createElementNS(ns, "style");
      styleEl.id = styleId;
      styleEl.textContent = [
        "#" + BTN_ID + " {",
        "  -moz-appearance: none !important;",
        "  appearance: none !important;",
        "  display: inline-flex !important;",
        "  align-items: center !important;",
        "  justify-content: center !important;",
        "  height: 36px !important;",
        "  min-width: 52px !important;",
        "  padding: 0 11px !important;",
        "  margin: 0 4px 0 2px !important;",
        "  border-radius: 9999px !important;",
        "  border: none !important;",
        "  background-color: #3e3d40 !important;",
        "  box-shadow: none !important;",
        "  cursor: pointer !important;",
        "  list-style-image: none !important;",
        "  transition: background-color 140ms ease !important;",
        "}",
        "#" + BTN_ID + ":hover {",
        "  background-color: #4b4a4f !important;",
        "}",
        "#" + BTN_ID + '[open="true"],',
        "#" + BTN_ID + ":active {",
        "  background-color: #545359 !important;",
        "}",
        "#" + BTN_ID + " > .toolbarbutton-icon,",
        "#" + BTN_ID + " > .toolbarbutton-text,",
        "#" + BTN_ID + " > .toolbarbutton-badge-stack {",
        "  display: none !important;",
        "}",
        "#" + BTN_ID + " .codex-vpn-chip {",
        "  width: 28px;",
        "  height: 28px;",
        "  border-radius: 8px;",
        "  background-color: #7c7b7f;",
        "  display: block;",
        "  pointer-events: none;",
        "  transition: background-color 140ms ease;",
        "}",
        "#" + BTN_ID + ":hover .codex-vpn-chip {",
        "  background-color: #8c8b90;",
        "}",
        "#" + BTN_ID + '[open="true"] .codex-vpn-chip {',
        "  background-color: #96959b;",
        "}",
        "#" + PANEL_ID + " {",
        "  --panel-background: transparent;",
        "  --panel-border-color: transparent;",
        "  --panel-padding: 0;",
        "  padding: 0 !important;",
        "  margin: 0 !important;",
        "  border: 0 !important;",
        "  background: transparent !important;",
        "  box-shadow: none !important;",
        "}",
        "#" + PANEL_ID + "::part(content) {",
        "  padding: 0 !important;",
        "  border: 0 !important;",
        "  background: transparent !important;",
        "  box-shadow: none !important;",
        "}",
      ].join("\\n");
      (doc.head || doc.documentElement).appendChild(styleEl);
    }

    const chip = doc.createElementNS(ns, "span");
    chip.setAttribute("class", "codex-vpn-chip");
    button.appendChild(chip);

    placeBeforeHamburger(button);

    // 他のスクリプトや起動処理で順番が変わっても三本線のすぐ左に固定
    try {
      const obs = new MutationObserver(() => {
        const current = doc.getElementById(BTN_ID);
        if (current) placeBeforeHamburger(current);
      });
      const navBar = doc.getElementById("nav-bar");
      if (navBar) obs.observe(navBar, { childList: true });
    } catch (_) {}

    // VPN パネル（画像そっくりの #383842 スレートグレー、左揃え、余白バランス）
    const existingPanel = doc.getElementById(PANEL_ID);
    if (existingPanel) existingPanel.remove();

    const panel = doc.createXULElement("panel");
    panel.id = PANEL_ID;
    panel.setAttribute("flip", "slide");
    panel.setAttribute("noautofocus", "false");
    panel.setAttribute("consumeoutsideclicks", "true");

    const make = (tag, css, text) => {
      const node = doc.createElementNS(ns, tag);
      if (css) node.style.cssText = css;
      if (text !== undefined) node.textContent = text;
      return node;
    };

    const card = make(
      "div",
      "width:316px;min-height:418px;box-sizing:border-box;background:#383842;color:#fbfbfe;border:1px solid #52525e;border-radius:10px;padding:28px 34px 32px;font:14px/1.5 system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;display:flex;flex-direction:column;align-items:flex-start;text-align:left;box-shadow:0 12px 30px rgba(0,0,0,0.48);"
    );

    const heading = make(
      "div",
      "font-size:16px;font-weight:700;letter-spacing:0.015em;line-height:1.3;color:#fbfbfe;margin:0 0 22px 0;",
      ${z(e.vpnHeading)}
    );
    card.appendChild(heading);

${t}

    const title = make(
      "div",
      "font-size:17px;font-weight:700;line-height:1.42;color:#fbfbfe;margin:0 0 14px 0;",
      ${z(e.vpnTitle)}
    );
    card.appendChild(title);

    const body = make(
      "div",
      "font-size:13.5px;font-weight:400;line-height:1.58;color:#e4e4ec;margin:0 0 42px 0;",
      ${z(e.vpnDescription)}
    );
    card.appendChild(body);

    const protectTitle = make(
      "div",
      "font-size:14px;font-weight:700;line-height:1.4;color:#fbfbfe;margin:0 0 10px 0;",
      "広告・トラッカー保護: 有効"
    );
    card.appendChild(protectTitle);

    const protect = make(
      "div",
      "font-size:12.5px;font-weight:400;line-height:1.58;color:#b8b8c4;margin:0;",
      "Firefoxの強化型トラッキング防止を「厳格」に設定しました。既知の追跡コンテンツや一部の広告をブロックします。"
    );
    card.appendChild(protect);

    const syncProtectStatus = () => {
      const enabled = getBool("extensions.codexAdblock.enabled", ${e.adblockEnabled?`true`:`false`});
      protectTitle.textContent = enabled
        ? "広告・トラッカー保護: 有効"
        : "広告・トラッカー保護: 一時停止";
      protect.textContent = enabled
        ? "Firefoxの強化型トラッキング防止を「厳格」に設定しました。既知の追跡コンテンツや一部の広告をブロックします。"
        : "広告ブロッカーが一時停止されています。ツールバーの盾アイコンから再度有効化できます。";
    };

    panel.appendChild(card);
    const popupSet = doc.getElementById("mainPopupSet");
    (popupSet || doc.documentElement).appendChild(panel);

    panel.addEventListener("popupshowing", () => {
      syncProtectStatus();
      button.setAttribute("open", "true");
    });
    panel.addEventListener("popuphiding", () => {
      button.removeAttribute("open");
    });

    button.addEventListener("command", () => {
      if (panel.state === "open") {
        panel.hidePopup();
      } else {
        const adPanel = doc.getElementById("codex-adblock-panel");
        if (adPanel && adPanel.state === "open") adPanel.hidePopup();
        panel.openPopup(button, "after_end", 6, 8, false, false);
      }
    });

    return "installed";
  })()`;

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
      if (handle.kind === "directory") {
        if (name !== "storage") await scan(handle, prefix + name + "/");
        continue;
      }
      const key = prefix + name;
      if (seen.has(key)) continue;
      const file = await handle.getFile();
      if (Date.now() - file.lastModified > 120000) {
        seen.add(key);
        continue;
      }
      seen.add(key);
      const url = URL.createObjectURL(file);
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      a.click();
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
