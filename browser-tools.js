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

      // ダウンロードボタンを常時表示（画像の配置を再現）
      setBool("browser.download.autohideButton", false);

      // Firefox 本体の組み込み VPN（IP Protection）関連プリファレンスを有効化
      setBool("browser.ipProtection.enabled", true);
      setBool("extensions.vpn.enabled", true);

      // デフォルト検索エンジンを Google に設定
      Services.prefs.setStringPref("browser.search.defaultenginename", "Google");
      Services.prefs.setStringPref("browser.search.selectedEngine", "Google");
      Services.prefs.setStringPref("browser.urlbar.placeholderName", "Google");
      Services.prefs.setStringPref("browser.urlbar.placeholderName.private", "Google");
      setBool("keyword.enabled", true);
      setBool("browser.search.suggest.enabled", true);
      setBool("browser.newtabpage.activity-stream.showSearch", true);
    } catch (_) {}

    // SearchService 側でも Google をデフォルトに設定
    try {
      if (typeof Services.search !== "undefined" && Services.search) {
        const applyGoogleDefault = async () => {
          try {
            if (typeof Services.search.init === "function" && !Services.search.isInitialized) {
              await Services.search.init();
            }
            const engine =
              (typeof Services.search.getEngineByName === "function" && Services.search.getEngineByName("Google")) ||
              (typeof Services.search.getEngines === "function" && (await Services.search.getEngines()).find((e) => String(e?.name || "").toLowerCase().includes("google")));
            if (engine) {
              if (typeof Services.search.setDefault === "function") {
                const reason = Services.search.CHANGE_REASON?.USER_SEARCH_ACTION;
                if (reason !== undefined) await Services.search.setDefault(engine, reason);
                else await Services.search.setDefault(engine);
              } else if ("defaultEngine" in Services.search) {
                Services.search.defaultEngine = engine;
              }
            }
          } catch (_) {}
        };
        applyGoogleDefault();
      }
    } catch (_) {}

    const doc = document;
    const BTN_ID = "codex-vpn-toolbar-button";
    const PANEL_ID = "codex-vpn-panel";

    // 画像と同じ並び順を維持:
    // [ダウンロード] [⊗ VPN] [拡張機能] [アカウント] [広告ブロッカー] [≡]
    const placeInScreenshotOrder = (btn) => {
      const target =
        doc.getElementById("nav-bar-customization-target") ||
        doc.getElementById("PanelUI-menu-button")?.parentNode ||
        doc.getElementById("nav-bar");
      if (!target) return false;

      const moveBefore = (node, ref) => {
        if (!node || !ref || !ref.parentNode || node === ref) return;
        if (node.parentNode !== ref.parentNode || node.nextElementSibling !== ref) {
          ref.parentNode.insertBefore(node, ref);
        }
      };

      const downloadsBtn = doc.getElementById("downloads-button");
      if (downloadsBtn) {
        downloadsBtn.removeAttribute("hidden");
        if (downloadsBtn.style.display === "none") downloadsBtn.style.display = "";
      }

      const menuBtn = doc.getElementById("PanelUI-menu-button");
      const extBtn = doc.getElementById("unified-extensions-button");
      const fxaBtn = doc.getElementById("fxa-toolbar-menu-button");
      const adBtn = doc.getElementById("codex-adblock-toolbar-button");

      const bar = (menuBtn && menuBtn.parentNode) || target;

      // 拡張機能ボタンのすぐ左に VPN ボタンを配置（ダウンロードのすぐ右）
      if (extBtn && extBtn.parentNode === bar) {
        if (downloadsBtn && downloadsBtn.parentNode === bar) {
          if (btn.previousElementSibling !== downloadsBtn || btn.nextElementSibling !== extBtn) {
            moveBefore(downloadsBtn, extBtn);
            moveBefore(btn, extBtn);
          }
        } else {
          moveBefore(btn, extBtn);
        }
      } else if (fxaBtn && fxaBtn.parentNode === bar) {
        if (downloadsBtn && downloadsBtn.parentNode === bar) moveBefore(downloadsBtn, fxaBtn);
        moveBefore(btn, fxaBtn);
      } else if (menuBtn && menuBtn.parentNode === bar) {
        if (downloadsBtn && downloadsBtn.parentNode === bar) moveBefore(downloadsBtn, menuBtn);
        moveBefore(btn, menuBtn);
      } else if (btn.parentNode !== bar) {
        bar.appendChild(btn);
      }

      // アカウントボタンは拡張機能の右、広告ブロッカーは三本線のすぐ左に整える
      if (menuBtn && menuBtn.parentNode === bar) {
        if (adBtn && adBtn.parentNode === bar) {
          moveBefore(adBtn, menuBtn);
          if (fxaBtn && fxaBtn.parentNode === bar) moveBefore(fxaBtn, adBtn);
        } else if (fxaBtn && fxaBtn.parentNode === bar) {
          moveBefore(fxaBtn, menuBtn);
        }
      }
      return true;
    };

    const existing = doc.getElementById(BTN_ID);
    if (existing) {
      placeInScreenshotOrder(existing);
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
    button.setAttribute("aria-label", "VPN");
    button.setAttribute("tooltiptext", "VPN: オフ");
    button.setAttribute("data-vpn-on", "false");
    button.setAttribute("removable", "false");
    button.setAttribute("context", "");

    // スタイルシートを一度だけ注入（画像と同じ × アイコン＋VPN ラベルのピル型ボタン）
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
        "  height: 32px !important;",
        "  padding: 0 11px 0 8px !important;",
        "  margin: 0 4px 0 2px !important;",
        "  border-radius: 9999px !important;",
        "  border: none !important;",
        "  background-color: #54545c !important;",
        "  color: #fbfbfe !important;",
        "  box-shadow: none !important;",
        "  cursor: pointer !important;",
        "  list-style-image: none !important;",
        "  transition: background-color 140ms ease !important;",
        "}",
        "#" + BTN_ID + ":hover {",
        "  background-color: #62626c !important;",
        "}",
        "#" + BTN_ID + '[open="true"],',
        "#" + BTN_ID + ":active {",
        "  background-color: #6c6c77 !important;",
        "}",
        "#" + BTN_ID + '[data-vpn-on="true"] {',
        "  background-color: #2f5b4f !important;",
        "}",
        "#" + BTN_ID + '[data-vpn-on="true"]:hover {',
        "  background-color: #386c5e !important;",
        "}",
        "#" + BTN_ID + " > .toolbarbutton-icon,",
        "#" + BTN_ID + " > .toolbarbutton-text,",
        "#" + BTN_ID + " > .toolbarbutton-badge-stack {",
        "  display: none !important;",
        "}",
        "#" + BTN_ID + " .codex-vpn-pill-inner {",
        "  display: inline-flex;",
        "  align-items: center;",
        "  gap: 5px;",
        "  pointer-events: none;",
        "}",
        "#" + BTN_ID + " .codex-vpn-label {",
        "  font: 700 13px/1 system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;",
        "  letter-spacing: 0.02em;",
        "  color: #ffffff;",
        "  white-space: nowrap;",
        "}",
        "#" + BTN_ID + " .codex-vpn-glyph-cut {",
        "  stroke: #54545c;",
        "  transition: stroke 140ms ease;",
        "}",
        "#" + BTN_ID + ":hover .codex-vpn-glyph-cut {",
        "  stroke: #62626c;",
        "}",
        "#" + BTN_ID + '[open="true"] .codex-vpn-glyph-cut {',
        "  stroke: #6c6c77;",
        "}",
        "#" + BTN_ID + '[data-vpn-on="true"] .codex-vpn-glyph-cut {',
        "  stroke: #2f5b4f;",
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

    const svgNS = "http://www.w3.org/2000/svg";
    const pillInner = doc.createElementNS(ns, "span");
    pillInner.setAttribute("class", "codex-vpn-pill-inner");

    const statusIcon = doc.createElementNS(svgNS, "svg");
    statusIcon.setAttribute("viewBox", "0 0 20 20");
    statusIcon.setAttribute("width", "16");
    statusIcon.setAttribute("height", "16");
    statusIcon.setAttribute("aria-hidden", "true");
    statusIcon.style.cssText = "display:block;flex-shrink:0;";

    const circleBg = doc.createElementNS(svgNS, "circle");
    circleBg.setAttribute("cx", "10");
    circleBg.setAttribute("cy", "10");
    circleBg.setAttribute("r", "8.5");
    circleBg.setAttribute("fill", "#f4f4f8");

    const markPath = doc.createElementNS(svgNS, "path");
    markPath.setAttribute("class", "codex-vpn-glyph-cut");
    markPath.setAttribute("d", "M7.2 7.2L12.8 12.8M12.8 7.2L7.2 12.8");
    markPath.setAttribute("fill", "none");
    markPath.setAttribute("stroke-width", "2.1");
    markPath.setAttribute("stroke-linecap", "round");
    markPath.setAttribute("stroke-linejoin", "round");

    statusIcon.appendChild(circleBg);
    statusIcon.appendChild(markPath);

    const vpnText = doc.createElementNS(ns, "span");
    vpnText.setAttribute("class", "codex-vpn-label");
    vpnText.textContent = "VPN";

    pillInner.appendChild(statusIcon);
    pillInner.appendChild(vpnText);
    button.appendChild(pillInner);

    let vpnConnected = false;
    const syncVpnButtonState = () => {
      button.setAttribute("data-vpn-on", vpnConnected ? "true" : "false");
      button.setAttribute("tooltiptext", vpnConnected ? "VPN: オン" : "VPN: オフ");
      circleBg.setAttribute("fill", vpnConnected ? "#86efac" : "#f4f4f8");
      markPath.setAttribute(
        "d",
        vpnConnected
          ? "M6.5 10.3L8.9 12.7L13.7 7.7"
          : "M7.2 7.2L12.8 12.8M12.8 7.2L7.2 12.8"
      );
    };

    placeInScreenshotOrder(button);

    // 他のスクリプトや起動処理で順番が変わっても画像と同じ並び順を維持
    try {
      const obs = new MutationObserver(() => {
        const current = doc.getElementById(BTN_ID);
        if (current) placeInScreenshotOrder(current);
      });
      const navBar = doc.getElementById("nav-bar");
      if (navBar) obs.observe(navBar, { childList: true, subtree: true });
    } catch (_) {}

    // VPN パネル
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

    let syncProtectStatus = () => {};
    let card;

    if (${re(e.vpnIconStyle)} === "beta") {
      card = make(
        "div",
        "width:324px;box-sizing:border-box;background:#000000;color:#fbfbfe;border:1px solid #2c2c35;border-radius:16px;padding:18px 24px 22px;font:13.5px/1.5 system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;display:flex;flex-direction:column;box-shadow:0 16px 40px rgba(0,0,0,0.65);"
      );

      // 中央揃えヘッダー（VPN + BETA枠）
      const header = make("div", "display:flex;align-items:center;justify-content:center;gap:6px;margin:0 0 18px 0;");
      header.appendChild(make("span", "font-size:15px;font-weight:700;letter-spacing:0.02em;color:#ffffff;", ${re(e.vpnHeading)}));
      header.appendChild(make("span", "font-size:11px;font-weight:500;line-height:1;color:#e4e4ec;border:1px solid #8f8f9e;border-radius:9999px;padding:3px 7px;", "BETA"));
      card.appendChild(header);

      // ランディング画面
      const landingView = make("div", "display:flex;flex-direction:column;align-items:stretch;");

      // グラデーションの盾＋チェックマーク
      const heroWrap = make("div", "display:flex;justify-content:center;margin:2px 0 20px 0;");
      const heroSvg = doc.createElementNS(svgNS, "svg");
      heroSvg.setAttribute("viewBox", "0 0 120 120");
      heroSvg.setAttribute("width", "108");
      heroSvg.setAttribute("height", "108");
      heroSvg.setAttribute("aria-hidden", "true");
      heroSvg.style.cssText = "display:block;overflow:visible;";

      const defs = doc.createElementNS(svgNS, "defs");
      const shieldGrad = doc.createElementNS(svgNS, "linearGradient");
      shieldGrad.setAttribute("id", "codex-vpn-shield-grad");
      shieldGrad.setAttribute("x1", "18%");
      shieldGrad.setAttribute("y1", "8%");
      shieldGrad.setAttribute("x2", "85%");
      shieldGrad.setAttribute("y2", "92%");
      [
        ["0%", "#ff4ff8"],
        ["38%", "#9c4dff"],
        ["100%", "#4421df"],
      ].forEach(([offset, color]) => {
        const stop = doc.createElementNS(svgNS, "stop");
        stop.setAttribute("offset", offset);
        stop.setAttribute("stop-color", color);
        shieldGrad.appendChild(stop);
      });

      const shieldShade = doc.createElementNS(svgNS, "linearGradient");
      shieldShade.setAttribute("id", "codex-vpn-shield-shade");
      shieldShade.setAttribute("x1", "0%");
      shieldShade.setAttribute("y1", "0%");
      shieldShade.setAttribute("x2", "100%");
      shieldShade.setAttribute("y2", "100%");
      [
        ["0%", "rgba(255,255,255,0.22)"],
        ["50%", "rgba(255,255,255,0)"],
        ["100%", "rgba(18,8,70,0.28)"],
      ].forEach(([offset, color]) => {
        const stop = doc.createElementNS(svgNS, "stop");
        stop.setAttribute("offset", offset);
        stop.setAttribute("stop-color", color);
        shieldShade.appendChild(stop);
      });

      const checkGrad = doc.createElementNS(svgNS, "linearGradient");
      checkGrad.setAttribute("id", "codex-vpn-check-grad");
      checkGrad.setAttribute("x1", "0%");
      checkGrad.setAttribute("y1", "30%");
      checkGrad.setAttribute("x2", "100%");
      checkGrad.setAttribute("y2", "0%");
      [
        ["0%", "#ffe600"],
        ["55%", "#ff9c00"],
        ["100%", "#ff3b00"],
      ].forEach(([offset, color]) => {
        const stop = doc.createElementNS(svgNS, "stop");
        stop.setAttribute("offset", offset);
        stop.setAttribute("stop-color", color);
        checkGrad.appendChild(stop);
      });

      defs.appendChild(shieldGrad);
      defs.appendChild(shieldShade);
      defs.appendChild(checkGrad);
      heroSvg.appendChild(defs);

      const shieldBody = doc.createElementNS(svgNS, "path");
      shieldBody.setAttribute("d", "M60 12C48 21 35 24 22 25C20 56 26 86 60 107C94 86 100 56 98 25C85 24 72 21 60 12Z");
      shieldBody.setAttribute("fill", "url(#codex-vpn-shield-grad)");
      heroSvg.appendChild(shieldBody);

      const shieldHighlight = doc.createElementNS(svgNS, "path");
      shieldHighlight.setAttribute("d", "M60 12C48 21 35 24 22 25C20 56 26 86 60 107C94 86 100 56 98 25C85 24 72 21 60 12Z");
      shieldHighlight.setAttribute("fill", "url(#codex-vpn-shield-shade)");
      heroSvg.appendChild(shieldHighlight);

      const checkSweep = doc.createElementNS(svgNS, "path");
      checkSweep.setAttribute("d", "M35 51C42 57 48 63 53 71C66 49 81 32 103 18C90 36 74 58 60 88C51 74 42 63 35 51Z");
      checkSweep.setAttribute("fill", "url(#codex-vpn-check-grad)");
      heroSvg.appendChild(checkSweep);

      heroWrap.appendChild(heroSvg);
      landingView.appendChild(heroWrap);

      const title = make(
        "div",
        "font-size:20px;font-weight:700;line-height:1.38;color:#ffffff;margin:0 0 14px 0;text-align:left;",
        ${re(e.vpnTitle)}
      );
      landingView.appendChild(title);

      const makeFeatureRow = (pathD, contentBuilder) => {
        const row = make("div", "display:flex;align-items:flex-start;gap:10px;margin:0 0 12px 0;text-align:left;");
        const ic = doc.createElementNS(svgNS, "svg");
        ic.setAttribute("viewBox", "0 0 24 24");
        ic.setAttribute("width", "18");
        ic.setAttribute("height", "18");
        ic.style.cssText = "flex-shrink:0;margin-top:2px;color:#ffffff;";
        const p = doc.createElementNS(svgNS, "path");
        p.setAttribute("d", pathD);
        p.setAttribute("fill", "none");
        p.setAttribute("stroke", "#fbfbfe");
        p.setAttribute("stroke-width", "1.7");
        p.setAttribute("stroke-linecap", "round");
        p.setAttribute("stroke-linejoin", "round");
        ic.appendChild(p);
        row.appendChild(ic);
        const textWrap = make("div", "font-size:13px;line-height:1.5;color:#e4e4ec;");
        contentBuilder(textWrap);
        row.appendChild(textWrap);
        return row;
      };

      landingView.appendChild(
        makeFeatureRow(
          "M12 21C12 21 18.5 15.2 18.5 10A6.5 6.5 0 1 0 5.5 10C5.5 15.2 12 21 12 21ZM12 12.2A2.2 2.2 0 1 0 12 7.8A2.2 2.2 0 1 0 12 12.2Z",
          (el) => {
            el.appendChild(doc.createTextNode("Firefox で "));
            const link = make("a", "color:#00ddff;text-decoration:underline;cursor:pointer;", "あなたの現在位置を隠す");
            link.href = "https://www.mozilla.org/products/vpn/";
            link.target = "_blank";
            link.rel = "noreferrer";
            el.appendChild(link);
            el.appendChild(doc.createTextNode(" ことができます。"));
          }
        )
      );

      landingView.appendChild(
        makeFeatureRow(
          "M12 21A9 9 0 1 0 12 3A9 9 0 1 0 12 21ZM3.4 9H20.6M3.4 15H20.6M12 3C14.5 5.6 15.8 8.7 15.8 12C15.8 15.3 14.5 18.4 12 21C9.5 18.4 8.2 15.3 8.2 12C8.2 8.7 9.5 5.6 12 3Z",
          (el) => {
            el.textContent = ${re(e.vpnDescription)};
          }
        )
      );

      const ctaWrap = make("div", "display:flex;justify-content:center;margin:16px 0 14px 0;");
      const ctaBtn = make(
        "button",
        "width:214px;height:38px;border:0;border-radius:9999px;background:#0060df;color:#ffffff;font:600 14px/1 system-ui,-apple-system,sans-serif;cursor:pointer;transition:background-color 140ms ease;",
        "はじめる"
      );
      ctaBtn.addEventListener("mouseenter", () => { ctaBtn.style.background = "#1a74ec"; });
      ctaBtn.addEventListener("mouseleave", () => { ctaBtn.style.background = "#0060df"; });
      ctaWrap.appendChild(ctaBtn);
      landingView.appendChild(ctaWrap);

      const legal = make("div", "font-size:11px;line-height:1.5;color:#a0a0ad;text-align:center;");
      legal.appendChild(doc.createTextNode("続行すると、"));
      const tosLink = make("a", "color:#00ddff;text-decoration:underline;cursor:pointer;", "サービス利用規約");
      tosLink.href = "https://www.mozilla.org/about/legal/terms/services/";
      tosLink.target = "_blank";
      tosLink.rel = "noreferrer";
      legal.appendChild(tosLink);
      legal.appendChild(doc.createTextNode(" および "));
      const privLink = make("a", "color:#00ddff;text-decoration:underline;cursor:pointer;", "プライバシー通知");
      privLink.href = "https://www.mozilla.org/privacy/mozilla-vpn/";
      privLink.target = "_blank";
      privLink.rel = "noreferrer";
      legal.appendChild(privLink);
      legal.appendChild(doc.createTextNode(" に同意したものとみなされます。"));
      landingView.appendChild(legal);

      // 「はじめる」押下時の設定・ステータス画面
      const statusView = make("div", "display:none;flex-direction:column;gap:14px;text-align:left;");
      statusView.appendChild(make("div", "font-size:16px;font-weight:700;color:#ffffff;", "VPNサーバーの設定が必要です"));
      statusView.appendChild(make("div", "font-size:13px;line-height:1.55;color:#d6d6e0;", "このアプリにはVPN接続先がまだ設定されていません。接続先を設定すると、ここから接続状態を確認できます。"));

      const statusProtectBox = make("div", "border-top:1px solid #2c2c35;padding-top:12px;display:flex;flex-direction:column;gap:6px;");
      const statusProtectTitle = make("div", "font-size:13px;font-weight:700;color:#fbfbfe;", "広告・トラッカー保護: 有効");
      const statusProtectDesc = make("div", "font-size:12px;line-height:1.55;color:#a8a8b8;", "Firefoxの強化型トラッキング防止を「厳格」に設定しました。既知の追跡コンテンツや一部の広告をブロックします。");
      statusProtectBox.appendChild(statusProtectTitle);
      statusProtectBox.appendChild(statusProtectDesc);
      statusView.appendChild(statusProtectBox);

      const backBtn = make(
        "button",
        "align-self:flex-start;border:1px solid #4f4f5c;border-radius:9999px;background:transparent;color:#e4e4ec;padding:6px 14px;font:600 12px/1 system-ui,sans-serif;cursor:pointer;",
        "戻る"
      );
      statusView.appendChild(backBtn);

      ctaBtn.addEventListener("click", () => {
        syncProtectStatus();
        landingView.style.display = "none";
        statusView.style.display = "flex";
      });
      backBtn.addEventListener("click", () => {
        statusView.style.display = "none";
        landingView.style.display = "flex";
      });

      syncProtectStatus = () => {
        const enabled = getBool("extensions.codexAdblock.enabled", ${e.adblockEnabled?`true`:`false`});
        statusProtectTitle.textContent = enabled
          ? "広告・トラッカー保護: 有効"
          : "広告・トラッカー保護: 一時停止";
        statusProtectDesc.textContent = enabled
          ? "Firefoxの強化型トラッキング防止を「厳格」に設定しました。既知の追跡コンテンツや一部の広告をブロックします。"
          : "広告ブロッカーが一時停止されています。ツールバーの盾アイコンから再度有効化できます。";
      };

      card.appendChild(landingView);
      card.appendChild(statusView);
    } else {
      card = make(
        "div",
        "width:316px;min-height:418px;box-sizing:border-box;background:#383842;color:#fbfbfe;border:1px solid #52525e;border-radius:10px;padding:28px 34px 32px;font:14px/1.5 system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;display:flex;flex-direction:column;align-items:flex-start;text-align:left;box-shadow:0 12px 30px rgba(0,0,0,0.48);"
      );

      const heading = make(
        "div",
        "font-size:16px;font-weight:700;letter-spacing:0.015em;line-height:1.3;color:#fbfbfe;margin:0 0 22px 0;",
        ${re(e.vpnHeading)}
      );
      card.appendChild(heading);

${t}

      const title = make(
        "div",
        "font-size:17px;font-weight:700;line-height:1.42;color:#fbfbfe;margin:0 0 14px 0;",
        ${re(e.vpnTitle)}
      );
      card.appendChild(title);

      const body = make(
        "div",
        "font-size:13.5px;font-weight:400;line-height:1.58;color:#e4e4ec;margin:0 0 42px 0;",
        ${re(e.vpnDescription)}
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

      syncProtectStatus = () => {
        const enabled = getBool("extensions.codexAdblock.enabled", ${e.adblockEnabled?`true`:`false`});
        protectTitle.textContent = enabled
          ? "広告・トラッカー保護: 有効"
          : "広告・トラッカー保護: 一時停止";
        protect.textContent = enabled
          ? "Firefoxの強化型トラッキング防止を「厳格」に設定しました。既知の追跡コンテンツや一部の広告をブロックします。"
          : "広告ブロッカーが一時停止されています。ツールバーの盾アイコンから再度有効化できます。";
      };
    }

    syncVpnButtonState();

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
