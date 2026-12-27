(() => {
  if (window.__adblockerToolInstallerStarted) return;
  window.__adblockerToolInstallerStarted = true;

  const chromeScript = String.raw`(() => {
    const PREF_ENABLED = "extensions.codexAdblock.enabled";
    const PREF_COSMETIC = "extensions.codexAdblock.cosmetic";
    const PREF_CUSTOM = "extensions.codexAdblock.customDomains";
    const PREF_WHITELIST = "extensions.codexAdblock.whitelist";

    const DEFAULT_DOMAINS = ${t};

    const getBool = (name, fallback) => {
      try { return Services.prefs.getBoolPref(name); } catch (_) { return fallback; }
    };
    const setBool = (name, value) => {
      try { Services.prefs.setBoolPref(name, !!value); } catch (_) {}
    };
    const getList = (name, fallback) => {
      try {
        const raw = Services.prefs.getStringPref(name);
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : fallback;
      } catch (_) {
        return fallback;
      }
    };
    const setList = (name, arr) => {
      try { Services.prefs.setStringPref(name, JSON.stringify(arr)); } catch (_) {}
    };

    const normalizeDomain = (input) => {
      return String(input || "")
        .trim()
        .toLowerCase()
        .replace(/^https?:\\/\\//, "")
        .replace(/^\\*\\./, "")
        .split("/")[0]
        .split(":")[0]
        .trim();
    };

    // 初回プリファレンス設定
    try {
      if (!Services.prefs.prefHasUserValue(PREF_ENABLED)) {
        setBool(PREF_ENABLED, ${e.adblockEnabled?`true`:`false`});
      }
      if (!Services.prefs.prefHasUserValue(PREF_COSMETIC)) {
        setBool(PREF_COSMETIC, ${e.cosmeticFilterEnabled?`true`:`false`});
      }
      if (!Services.prefs.prefHasUserValue(PREF_CUSTOM)) {
        setList(PREF_CUSTOM, ${n});
      }
      if (!Services.prefs.prefHasUserValue(PREF_WHITELIST)) {
        setList(PREF_WHITELIST, []);
      }
    } catch (_) {}

    const state = window.__codexAdblockState || {
      enabled: getBool(PREF_ENABLED, ${e.adblockEnabled?`true`:`false`}),
      cosmetic: getBool(PREF_COSMETIC, ${e.cosmeticFilterEnabled?`true`:`false`}),
      customDomains: getList(PREF_CUSTOM, ${n}),
      whitelist: getList(PREF_WHITELIST, []),
      blockedCount: 0,
      recentBlocked: [],
      observerRegistered: false,
      sheetRegistered: false,
    };
    window.__codexAdblockState = state;

    const applyTrackingPrefs = (enabled) => {
      try {
        Services.prefs.setStringPref("browser.contentblocking.category", enabled ? "strict" : "standard");
        setBool("privacy.trackingprotection.enabled", enabled);
        setBool("privacy.trackingprotection.pbmode.enabled", enabled);
        setBool("privacy.trackingprotection.socialtracking.enabled", enabled);
        setBool("privacy.trackingprotection.cryptomining.enabled", enabled);
        setBool("privacy.trackingprotection.fingerprinting.enabled", enabled);
      } catch (_) {}
    };

    // 広告要素を非表示にするコスメティック CSS（AGENT_SHEET）
    const COSMETIC_CSS = [
      "ins.adsbygoogle",
      ".adsbygoogle",
      "[id^='div-gpt-ad']",
      "[id^='google_ads_']",
      "[data-ad-slot]",
      ".ad-banner",
      ".ad-container",
      ".ad-slot",
      ".ad-wrapper",
      ".sponsored-ad",
      "iframe[src*='doubleclick.net']",
      "iframe[src*='googlesyndication.com']",
      "iframe[src*='amazon-adsystem.com']",
      "iframe[src*='taboola.com']",
      "iframe[src*='outbrain.com']",
      "iframe[src*='microad.jp']",
      "iframe[src*='i-mobile.co.jp']",
      "iframe[src*='geniee.jp']"
    ].join(",") + "{ display: none !important; visibility: hidden !important; }";

    const updateCosmeticSheet = () => {
      try {
        const sss = Cc["@mozilla.org/content/style-sheet-service;1"].getService(Ci.nsIStyleSheetService);
        const io = Services.io;
        const uri = io.newURI("data:text/css;charset=utf-8," + encodeURIComponent(COSMETIC_CSS));
        const shouldEnable = state.enabled && state.cosmetic;
        const registered = sss.sheetRegistered(uri, sss.AGENT_SHEET);
        if (shouldEnable && !registered) {
          sss.loadAndRegisterSheet(uri, sss.AGENT_SHEET);
          state.sheetRegistered = true;
        } else if (!shouldEnable && registered) {
          sss.unregisterSheet(uri, sss.AGENT_SHEET);
          state.sheetRegistered = false;
        }
      } catch (_) {}
    };

    const matchesRule = (host, path, rule) => {
      if (!rule) return false;
      if (rule.includes("/")) {
        return (host + path).toLowerCase().includes(rule);
      }
      return host === rule || host.endsWith("." + rule);
    };

    const shouldBlock = (uri) => {
      if (!uri || !state.enabled) return null;
      const scheme = (uri.scheme || "").toLowerCase();
      if (scheme !== "http" && scheme !== "https") return null;
      const host = (uri.host || "").toLowerCase();
      const path = (uri.pathQueryRef || "").toLowerCase();
      if (!host) return null;

      for (const white of state.whitelist) {
        if (matchesRule(host, path, white)) return null;
      }
      for (const rule of DEFAULT_DOMAINS) {
        if (matchesRule(host, path, rule)) return host;
      }
      for (const rule of state.customDomains) {
        if (matchesRule(host, path, rule)) return host;
      }
      return null;
    };

    // HTTP リクエストを監視して広告・トラッカー通信を実際に遮断
    const registerObserver = () => {
      if (state.observerRegistered) return;
      try {
        const observer = {
          observe(subject, topic) {
            if (topic !== "http-on-modify-request") return;
            try {
              const channel = subject.QueryInterface(Ci.nsIHttpChannel);
              const blockedHost = shouldBlock(channel.URI);
              if (blockedHost) {
                channel.cancel(Cr.NS_ERROR_ABORT);
                state.blockedCount += 1;
                state.recentBlocked.unshift({
                  host: blockedHost,
                  time: new Date().toLocaleTimeString("ja-JP", { hour12: false })
                });
                if (state.recentBlocked.length > 8) state.recentBlocked.length = 8;
                if (typeof state.onUpdate === "function") state.onUpdate();
              }
            } catch (_) {}
          }
        };
        Services.obs.addObserver(observer, "http-on-modify-request");
        state.observerRegistered = true;
      } catch (_) {}
    };

    applyTrackingPrefs(state.enabled);
    updateCosmeticSheet();
    registerObserver();

    const doc = document;
    const BTN_ID = "codex-adblock-toolbar-button";
    const PANEL_ID = "codex-adblock-panel";
    const VPN_BTN_ID = "codex-vpn-toolbar-button";

    // 三本線メニュー (#PanelUI-menu-button) のすぐ左に配置する
    // 並び順: [ダウンロード] [⊗ VPN] [拡張機能] [アカウント] [広告ブロッカー] [≡]
    const placeNextToMenu = (btn) => {
      const menuBtn = doc.getElementById("PanelUI-menu-button");
      if (menuBtn && menuBtn.parentNode) {
        if (btn.parentNode !== menuBtn.parentNode || btn.nextElementSibling !== menuBtn) {
          menuBtn.parentNode.insertBefore(btn, menuBtn);
        }
        return true;
      }
      const fxaBtn = doc.getElementById("fxa-toolbar-menu-button");
      if (fxaBtn && fxaBtn.parentNode) {
        if (fxaBtn.nextSibling) {
          if (btn.previousElementSibling !== fxaBtn) fxaBtn.parentNode.insertBefore(btn, fxaBtn.nextSibling);
        } else {
          fxaBtn.parentNode.appendChild(btn);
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
      placeNextToMenu(existing);
      return "installed";
    }

    const bar = doc.getElementById("PanelUI-menu-button")?.parentNode ||
                doc.getElementById("nav-bar-customization-target") ||
                doc.getElementById("nav-bar");
    if (!bar) return "toolbar-not-ready";

    const ns = "http://www.w3.org/1999/xhtml";
    const button = doc.createXULElement("toolbarbutton");
    button.id = BTN_ID;
    button.setAttribute("class", "toolbarbutton-1 chromeclass-toolbar-additional");
    button.setAttribute("label", "");
    button.setAttribute("aria-label", "広告ブロッカー");
    button.setAttribute("tooltiptext", "広告ブロッカー");
    button.setAttribute("removable", "false");
    button.setAttribute("context", "");

    const styleId = "codex-adblock-toolbar-style";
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
        "  gap: 5px !important;",
        "  height: 32px !important;",
        "  min-width: 34px !important;",
        "  padding: 0 9px !important;",
        "  margin: 0 2px !important;",
        "  border-radius: 16px !important;",
        "  border: none !important;",
        "  background-color: transparent !important;",
        "  color: #fbfbfe !important;",
        "  box-shadow: none !important;",
        "  cursor: pointer !important;",
        "  list-style-image: none !important;",
        "  transition: background-color 140ms ease, opacity 140ms ease !important;",
        "}",
        "#" + BTN_ID + ":hover {",
        "  background-color: rgba(255, 255, 255, 0.1) !important;",
        "}",
        "#" + BTN_ID + '[open="true"] {',
        "  background-color: #4b4a4f !important;",
        "}",
        "#" + BTN_ID + '[data-active="false"] {',
        "  opacity: 0.55 !important;",
        "}",
        "#" + BTN_ID + " > .toolbarbutton-icon,",
        "#" + BTN_ID + " > .toolbarbutton-text,",
        "#" + BTN_ID + " > .toolbarbutton-badge-stack {",
        "  display: none !important;",
        "}",
        "#" + BTN_ID + " .codex-ab-wrap {",
        "  display: inline-flex;",
        "  align-items: center;",
        "  gap: 4px;",
        "  pointer-events: none;",
        "}",
        "#" + BTN_ID + " .codex-ab-count {",
        "  font: 600 11px/1 system-ui, -apple-system, sans-serif;",
        "  font-variant-numeric: tabular-nums;",
        "  color: #fbfbfe;",
        "  background: #52525e;",
        "  padding: 2px 5px;",
        "  border-radius: 8px;",
        "  display: ${e.showBlockedBadge?`inline-block`:`none`};",
        "}",
        "#" + BTN_ID + ' .codex-ab-count[data-empty="true"] {',
        "  display: none !important;",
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

    const wrap = doc.createElementNS(ns, "span");
    wrap.setAttribute("class", "codex-ab-wrap");

    const shieldSvg = doc.createElementNS("http://www.w3.org/2000/svg", "svg");
    shieldSvg.setAttribute("viewBox", "0 0 24 24");
    shieldSvg.setAttribute("width", "18");
    shieldSvg.setAttribute("height", "18");
    shieldSvg.setAttribute("aria-hidden", "true");
    const sPath = doc.createElementNS("http://www.w3.org/2000/svg", "path");
    sPath.setAttribute("d", "M12 2.5L4.5 5.5V11.2C4.5 16.05 7.72 20.5 12 21.8C16.28 20.5 19.5 16.05 19.5 11.2V5.5L12 2.5Z");
    sPath.setAttribute("fill", "none");
    sPath.setAttribute("stroke", "#fbfbfe");
    sPath.setAttribute("stroke-width", "1.9");
    sPath.setAttribute("stroke-linejoin", "round");
    const sCheck = doc.createElementNS("http://www.w3.org/2000/svg", "path");
    sCheck.setAttribute("d", "M8.8 12.1L11 14.3L15.4 9.7");
    sCheck.setAttribute("fill", "none");
    sCheck.setAttribute("stroke", "#fbfbfe");
    sCheck.setAttribute("stroke-width", "1.9");
    sCheck.setAttribute("stroke-linecap", "round");
    sCheck.setAttribute("stroke-linejoin", "round");
    shieldSvg.appendChild(sPath);
    shieldSvg.appendChild(sCheck);

    const badge = doc.createElementNS(ns, "span");
    badge.setAttribute("class", "codex-ab-count");
    badge.setAttribute("data-empty", "true");
    badge.textContent = "0";

    wrap.appendChild(shieldSvg);
    wrap.appendChild(badge);
    button.appendChild(wrap);

    placeNextToMenu(button);

    try {
      const obs = new MutationObserver(() => {
        const current = doc.getElementById(BTN_ID);
        if (current) placeNextToMenu(current);
      });
      const navBar = doc.getElementById("nav-bar");
      if (navBar) obs.observe(navBar, { childList: true });
    } catch (_) {}

    // 広告ブロッカーパネル（VPNパネルと同じ #383842 デザインで統一）
    const existingPanel = doc.getElementById(PANEL_ID);
    if (existingPanel) existingPanel.remove();

    const panel = doc.createXULElement("panel");
    panel.id = PANEL_ID;
    panel.setAttribute("flip", "slide");
    panel.setAttribute("consumeoutsideclicks", "true");

    const make = (tag, css, text) => {
      const node = doc.createElementNS(ns, tag);
      if (css) node.style.cssText = css;
      if (text !== undefined) node.textContent = text;
      return node;
    };

    const card = make(
      "div",
      "width:316px;box-sizing:border-box;background:#383842;color:#fbfbfe;border:1px solid #52525e;border-radius:10px;padding:22px 24px;font:13.5px/1.45 system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;display:flex;flex-direction:column;gap:14px;box-shadow:0 12px 30px rgba(0,0,0,0.48);"
    );

    const headerRow = make("div", "display:flex;align-items:center;justify-content:space-between;gap:12px;");
    const titleEl = make("div", "font-size:15px;font-weight:700;color:#fbfbfe;", "広告ブロッカー");
    const toggleBtn = make(
      "button",
      "border:1px solid #6b6b78;border-radius:9999px;padding:4px 12px;font:600 12px/1.2 system-ui,sans-serif;cursor:pointer;color:#fbfbfe;background:#0060df;"
    );
    headerRow.appendChild(titleEl);
    headerRow.appendChild(toggleBtn);
    card.appendChild(headerRow);

    const statRow = make("div", "display:grid;grid-template-columns:1fr 1fr;gap:10px;padding:12px 0;border-top:1px solid rgba(255,255,255,0.1);border-bottom:1px solid rgba(255,255,255,0.1);");
    const statCountWrap = make("div", "display:flex;flex-direction:column;gap:2px;");
    statCountWrap.appendChild(make("span", "font-size:11px;color:#b8b8c4;", "ブロック件数"));
    const countVal = make("span", "font-size:20px;font-weight:700;font-variant-numeric:tabular-nums;color:#fbfbfe;", "0");
    statCountWrap.appendChild(countVal);

    const statRuleWrap = make("div", "display:flex;flex-direction:column;gap:2px;");
    statRuleWrap.appendChild(make("span", "font-size:11px;color:#b8b8c4;", "登録ルール数"));
    const ruleVal = make("span", "font-size:20px;font-weight:700;font-variant-numeric:tabular-nums;color:#fbfbfe;", String(DEFAULT_DOMAINS.length));
    statRuleWrap.appendChild(ruleVal);
    statRow.appendChild(statCountWrap);
    statRow.appendChild(statRuleWrap);
    card.appendChild(statRow);

    const cosmeticRow = make("div", "display:flex;align-items:center;justify-content:space-between;gap:10px;");
    const cosmeticLabel = make("div", "font-size:12.5px;color:#e4e4ec;", "広告枠の非表示（CSS）");
    const cosmeticBtn = make(
      "button",
      "border:1px solid #6b6b78;border-radius:6px;padding:4px 10px;font:600 11px/1.2 system-ui,sans-serif;cursor:pointer;color:#fbfbfe;background:#4c4c59;"
    );
    cosmeticRow.appendChild(cosmeticLabel);
    cosmeticRow.appendChild(cosmeticBtn);
    card.appendChild(cosmeticRow);

    const customWrap = make("div", "display:flex;flex-direction:column;gap:6px;");
    customWrap.appendChild(make("div", "font-size:12px;font-weight:600;color:#d6d6e0;", "カスタムブロックドメイン"));
    const inputRow = make("div", "display:flex;gap:6px;");
    const domainInput = doc.createElementNS(ns, "input");
    domainInput.type = "text";
    domainInput.placeholder = "例: ads.example.com";
    domainInput.style.cssText = "flex:1;min-width:0;padding:6px 9px;border-radius:6px;border:1px solid #5c5c6a;background:#2a2a33;color:#fbfbfe;font:12px system-ui,sans-serif;outline:none;";
    const addBtn = make(
      "button",
      "padding:6px 11px;border:0;border-radius:6px;background:#52525e;color:#fbfbfe;font:600 12px system-ui,sans-serif;cursor:pointer;white-space:nowrap;",
      "追加"
    );
    inputRow.appendChild(domainInput);
    inputRow.appendChild(addBtn);
    customWrap.appendChild(inputRow);

    const customList = make("div", "display:flex;flex-direction:column;gap:4px;max-height:84px;overflow-y:auto;");
    customWrap.appendChild(customList);
    card.appendChild(customWrap);

    const recentWrap = make("div", "display:flex;flex-direction:column;gap:4px;border-top:1px solid rgba(255,255,255,0.1);padding-top:10px;");
    const recentHead = make("div", "display:flex;align-items:center;justify-content:space-between;");
    recentHead.appendChild(make("span", "font-size:11.5px;font-weight:600;color:#b8b8c4;", "最近のブロック"));
    const resetBtn = make(
      "button",
      "border:0;background:transparent;color:#9cc2ff;font:500 11px system-ui,sans-serif;cursor:pointer;padding:0;",
      "リセット"
    );
    recentHead.appendChild(resetBtn);
    recentWrap.appendChild(recentHead);
    const recentList = make("div", "display:flex;flex-direction:column;gap:3px;font:11px/1.35 ui-monospace,SFMono-Regular,monospace;color:#d0d0dc;max-height:76px;overflow-y:auto;");
    recentWrap.appendChild(recentList);
    card.appendChild(recentWrap);

    const render = () => {
      button.setAttribute("data-active", state.enabled ? "true" : "false");
      button.setAttribute("tooltiptext", state.enabled ? "広告ブロッカー: 有効（" + state.blockedCount + "件）" : "広告ブロッカー: 一時停止");
      badge.textContent = String(state.blockedCount);
      badge.setAttribute("data-empty", state.blockedCount === 0 ? "true" : "false");
      sCheck.setAttribute("d", state.enabled ? "M8.8 12.1L11 14.3L15.4 9.7" : "M9.2 9.2L14.8 14.8M14.8 9.2L9.2 14.8");

      toggleBtn.textContent = state.enabled ? "ON" : "OFF";
      toggleBtn.style.background = state.enabled ? "#0060df" : "#52525e";
      toggleBtn.style.borderColor = state.enabled ? "#2b82f6" : "#6b6b78";

      cosmeticBtn.textContent = state.cosmetic ? "有効" : "無効";
      cosmeticBtn.style.background = state.cosmetic ? "#4f6f5b" : "#4c4c59";

      countVal.textContent = String(state.blockedCount);
      ruleVal.textContent = String(DEFAULT_DOMAINS.length + state.customDomains.length);

      while (customList.firstChild) customList.removeChild(customList.firstChild);
      state.customDomains.forEach((domain) => {
        const row = make("div", "display:flex;align-items:center;justify-content:space-between;gap:6px;padding:3px 6px;border-radius:4px;background:#2f2f38;font:11.5px ui-monospace,monospace;");
        row.appendChild(make("span", "overflow:hidden;text-overflow:ellipsis;white-space:nowrap;", domain));
        const rm = make("button", "border:0;background:transparent;color:#f88;cursor:pointer;font:700 12px system-ui,sans-serif;padding:0 2px;", "×");
        rm.addEventListener("click", () => {
          state.customDomains = state.customDomains.filter((d) => d !== domain);
          setList(PREF_CUSTOM, state.customDomains);
          render();
        });
        row.appendChild(rm);
        customList.appendChild(row);
      });

      while (recentList.firstChild) recentList.removeChild(recentList.firstChild);
      if (state.recentBlocked.length === 0) {
        recentList.appendChild(make("div", "color:#8d8d9b;font-family:system-ui,sans-serif;", "まだブロックした通信はありません"));
      } else {
        state.recentBlocked.forEach((entry) => {
          const r = make("div", "display:flex;justify-content:space-between;gap:8px;");
          r.appendChild(make("span", "overflow:hidden;text-overflow:ellipsis;white-space:nowrap;", entry.host));
          r.appendChild(make("span", "color:#8f8f9e;flex-shrink:0;", entry.time));
          recentList.appendChild(r);
        });
      }
    };

    state.onUpdate = render;

    toggleBtn.addEventListener("click", () => {
      state.enabled = !state.enabled;
      setBool(PREF_ENABLED, state.enabled);
      applyTrackingPrefs(state.enabled);
      updateCosmeticSheet();
      render();
    });

    cosmeticBtn.addEventListener("click", () => {
      state.cosmetic = !state.cosmetic;
      setBool(PREF_COSMETIC, state.cosmetic);
      updateCosmeticSheet();
      render();
    });

    const addCustomDomain = () => {
      const normalized = normalizeDomain(domainInput.value);
      if (!normalized) return;
      if (!state.customDomains.includes(normalized)) {
        state.customDomains.push(normalized);
        setList(PREF_CUSTOM, state.customDomains);
      }
      domainInput.value = "";
      render();
    };
    addBtn.addEventListener("click", addCustomDomain);
    domainInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        addCustomDomain();
      }
    });

    resetBtn.addEventListener("click", () => {
      state.blockedCount = 0;
      state.recentBlocked = [];
      render();
    });

    render();

    panel.appendChild(card);
    const popupSet = doc.getElementById("mainPopupSet");
    (popupSet || doc.documentElement).appendChild(panel);

    panel.addEventListener("popupshowing", () => {
      render();
      button.setAttribute("open", "true");
    });
    panel.addEventListener("popuphiding", () => {
      button.removeAttribute("open");
    });

    button.addEventListener("command", () => {
      if (panel.state === "open") {
        panel.hidePopup();
      } else {
        const vpnPanel = doc.getElementById("codex-vpn-panel");
        if (vpnPanel && vpnPanel.state === "open") vpnPanel.hidePopup();
        panel.openPopup(button, "after_end", 0, 8, false, false);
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
