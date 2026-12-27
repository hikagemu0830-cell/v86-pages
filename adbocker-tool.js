(() => {
  if (window.__adblockerToolInstallerStarted) return;
  window.__adblockerToolInstallerStarted = true;

  const chromeScript = String.raw`(() => {
    const PREF_ENABLED = "extensions.codexAdblock.enabled";
    const PREF_COSMETIC = "extensions.codexAdblock.cosmetic";
    const PREF_CUSTOM = "extensions.codexAdblock.customDomains";
    const PREF_WHITELIST = "extensions.codexAdblock.whitelist";

    const DEFAULT_DOMAINS = ["doubleclick.net","googlesyndication.com","googleadservices.com","adservice.google.com","amazon-adsystem.com","adnxs.com","taboola.com","outbrain.com","criteo.com","adroll.com","scorecardresearch.com","connect.facebook.net","google-analytics.com","hotjar.com","ads-twitter.com","adsystem.com","adsafeprotected.com","rubiconproject.com","pubmatic.com","openx.net","casalemedia.com","applovin.com","microad.jp","i-mobile.co.jp","geniee.jp"];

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
        setBool(PREF_ENABLED, true);
      }
      if (!Services.prefs.prefHasUserValue(PREF_COSMETIC)) {
        setBool(PREF_COSMETIC, true);
      }
      if (!Services.prefs.prefHasUserValue(PREF_CUSTOM)) {
        setList(PREF_CUSTOM, []);
      }
      if (!Services.prefs.prefHasUserValue(PREF_WHITELIST)) {
        setList(PREF_WHITELIST, []);
      }
    } catch (_) {}

    const state = window.__codexAdblockState || {
      enabled: getBool(PREF_ENABLED, true),
      cosmetic: getBool(PREF_COSMETIC, true),
      customDomains: getList(PREF_CUSTOM, []),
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

    // Firefox XUL の正しいコンテナ（#nav-bar-customization-target）の末尾に配置する
    // 末尾は #PanelUI-button（≡）のすぐ左になる
    const bar = doc.getElementById("nav-bar-customization-target") || doc.getElementById("nav-bar");
    if (!bar) return "toolbar-not-ready";

    const AB_ICON_ON =
      "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M12 2.5L4.5 5.5V11.2C4.5 16.05 7.72 20.5 12 21.8C16.28 20.5 19.5 16.05 19.5 11.2V5.5L12 2.5Z' fill='none' stroke='%23fbfbfe' stroke-width='1.9' stroke-linejoin='round'/%3E%3Cpath d='M8.8 12.1L11 14.3L15.4 9.7' fill='none' stroke='%23fbfbfe' stroke-width='1.9' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E";
    const AB_ICON_OFF =
      "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M12 2.5L4.5 5.5V11.2C4.5 16.05 7.72 20.5 12 21.8C16.28 20.5 19.5 16.05 19.5 11.2V5.5L12 2.5Z' fill='none' stroke='%23a5a5b5' stroke-width='1.9' stroke-linejoin='round'/%3E%3Cpath d='M9.2 9.2L14.8 14.8M14.8 9.2L9.2 14.8' fill='none' stroke='%23a5a5b5' stroke-width='1.9' stroke-linecap='round'/%3E%3C/svg%3E";

    const existing = doc.getElementById(BTN_ID);
    if (existing) {
      if (existing.parentNode !== bar) {
        existing.remove();
      } else {
        if (bar.lastElementChild !== existing) bar.appendChild(existing);
        return "installed";
      }
    }

    const ns = "http://www.w3.org/1999/xhtml";
    const button = doc.createXULElement("toolbarbutton");
    button.id = BTN_ID;
    button.setAttribute("class", "toolbarbutton-1 chromeclass-toolbar-additional");
    button.setAttribute("image", state.enabled ? AB_ICON_ON : AB_ICON_OFF);
    button.setAttribute("label", "");
    button.setAttribute("aria-label", "広告ブロッカー");
    button.setAttribute("tooltiptext", "広告ブロッカー");
    button.setAttribute("removable", "true");
    button.style.setProperty("display", "inline-flex", "important");
    button.style.setProperty("flex-direction", "row", "important");
    button.style.setProperty("align-items", "center", "important");
    button.style.setProperty("border-radius", "16px", "important");
    button.style.setProperty("padding-inline", "8px", "important");
    button.style.setProperty("margin-inline", "2px", "important");
    button.style.setProperty("min-height", "28px", "important");
    button.style.setProperty("color", "#fbfbfe", "important");
    button.style.setProperty("background-color", "transparent", "important");
    button.style.setProperty("cursor", "pointer", "important");
    bar.appendChild(button);

    [1500, 4000, 8000].forEach((delay) => {
      setTimeout(() => {
        try {
          const cur = doc.getElementById(BTN_ID);
          if (cur && cur.parentNode === bar && bar.lastElementChild !== cur) {
            bar.appendChild(cur);
          }
        } catch (_) {}
      }, delay);
    });

    // 広告ブロッカーパネル（VPNパネルと同じダーク系デザイン）
    const existingPanel = doc.getElementById(PANEL_ID);
    if (existingPanel) existingPanel.remove();

    const panel = doc.createXULElement("panel");
    panel.id = PANEL_ID;
    panel.setAttribute("type", "arrow");
    panel.setAttribute("flip", "slide");
    panel.style.setProperty("padding", "0", "important");
    panel.style.setProperty("border", "0", "important");
    panel.style.setProperty("background", "transparent", "important");
    panel.style.setProperty("box-shadow", "0 12px 30px rgba(0,0,0,0.48)", "important");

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

    const SHOW_BADGE = true;
    const render = () => {
      button.setAttribute("data-active", state.enabled ? "true" : "false");
      button.setAttribute("image", state.enabled ? AB_ICON_ON : AB_ICON_OFF);
      button.setAttribute("tooltiptext", state.enabled ? "広告ブロッカー: 有効（" + state.blockedCount + "件）" : "広告ブロッカー: 一時停止");
      button.style.setProperty("opacity", state.enabled ? "1" : "0.6", "important");
      if (SHOW_BADGE && state.blockedCount > 0) {
        button.setAttribute("label", String(state.blockedCount));
        button.setAttribute("showlabel", "true");
      } else {
        button.setAttribute("label", "");
        button.setAttribute("showlabel", "false");
      }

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

  window.__adblockerChromeSource = chromeScript;
  let attempts = 0;
  const timer = window.setInterval(async () => {
    if (window.__directChromeToolsStarted) { window.clearInterval(timer); return; }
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
