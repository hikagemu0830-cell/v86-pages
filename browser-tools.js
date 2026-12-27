(() => {
  if (window.__browserToolsInstallerStarted) return;
  window.__browserToolsInstallerStarted = true;

  const customNewTabUrl = new URL("./newtab.html", window.location.href).href;
  const chromeScriptTemplate = String.raw`(() => {
    const setBool = (name, value) => {
      try { Services.prefs.setBoolPref(name, value); } catch (_) {}
    };
    const getBool = (name, fallback) => {
      try { return Services.prefs.getBoolPref(name); } catch (_) { return fallback; }
    };

    try {
      const adblockEnabled = getBool("extensions.codexAdblock.enabled", true);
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
      setBool("browser.newtabpage.enabled", true);
      setBool("browser.newtabpage.activity-stream.enabled", true);
      setBool("browser.newtabpage.activity-stream.showSearch", true);
      setBool("browser.newtabpage.activity-stream.feeds.topsites", true);
      setBool("browser.newtabpage.activity-stream.feeds.section.topSites", true);
      Services.prefs.setStringPref("browser.startup.homepage", __CUSTOM_NEW_TAB_URL__);
    } catch (_) {}

    // SearchService 側でも Google をデフォルトに設定（非同期・起動をブロックしない）
    try {
      setTimeout(() => {
        if (typeof Services.search === "undefined" || !Services.search) return;
        Promise.resolve()
          .then(async () => {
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
          })
          .catch(() => {});
      }, 2000);
    } catch (_) {}

    const doc = document;
    const BTN_ID = "codex-vpn-toolbar-button";
    const PANEL_ID = "codex-vpn-panel";

    // Firefox のツールバーボタンは #nav-bar-customization-target が正しい親コンテナ
    // （#PanelUI-menu-button の親 #PanelUI-button に入れると非表示・崩れの原因になる）
    const bar = doc.getElementById("nav-bar-customization-target") || doc.getElementById("nav-bar");
    if (!bar) return "toolbar-not-ready";

    const VPN_ICON_OFF =
      "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 20'%3E%3Ccircle cx='10' cy='10' r='8.5' fill='%23f4f4f8'/%3E%3Cpath d='M7 7l6 6M13 7l-6 6' stroke='%2354545c' stroke-width='2.1' stroke-linecap='round'/%3E%3C/svg%3E";
    const VPN_ICON_ON =
      "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 20'%3E%3Ccircle cx='10' cy='10' r='8.5' fill='%2386efac'/%3E%3Cpath d='M6.3 10.3l2.4 2.4 5-5' fill='none' stroke='%232f5b4f' stroke-width='2.1' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E";

    // 同じコンテナ内（bar）だけで安全に並び替える
    // [ダウンロード] [⊗ VPN] [拡張機能] [アカウント] [広告ブロッカー] | [≡]
    const arrangeToolbar = (btn) => {
      const downloadsBtn = doc.getElementById("downloads-button");
      if (downloadsBtn) {
        downloadsBtn.removeAttribute("hidden");
        try { downloadsBtn.style.removeProperty("display"); } catch (_) {}
      }

      const extBtn = doc.getElementById("unified-extensions-button");
      const fxaBtn = doc.getElementById("fxa-toolbar-menu-button");
      const adBtn = doc.getElementById("codex-adblock-toolbar-button");

      const moveBefore = (node, ref) => {
        if (!node || !ref || node === ref) return;
        if (node.parentNode !== bar || ref.parentNode !== bar) return;
        if (node.nextElementSibling !== ref) {
          bar.insertBefore(node, ref);
        }
      };

      if (extBtn && extBtn.parentNode === bar) {
        if (downloadsBtn && downloadsBtn.parentNode === bar) {
          moveBefore(downloadsBtn, extBtn);
        }
        moveBefore(btn, extBtn);
      } else if (fxaBtn && fxaBtn.parentNode === bar) {
        if (downloadsBtn && downloadsBtn.parentNode === bar) {
          moveBefore(downloadsBtn, fxaBtn);
        }
        moveBefore(btn, fxaBtn);
      } else if (btn.parentNode !== bar) {
        bar.appendChild(btn);
      }

      if (adBtn && adBtn.parentNode === bar) {
        bar.appendChild(adBtn);
      }
      return true;
    };

    // 既存ボタンが誤ったコンテナに入っている場合は作り直す
    const existing = doc.getElementById(BTN_ID);
    if (existing) {
      if (existing.parentNode !== bar) {
        existing.remove();
      } else {
        arrangeToolbar(existing);
        try { openTrustedLinkIn(__CUSTOM_NEW_TAB_URL__, "current"); } catch (_) {}
        return "installed";
      }
    }

    const ns = "http://www.w3.org/1999/xhtml";
    const svgNS = "http://www.w3.org/2000/svg";

    // Native XUL toolbarbutton-1 hides .toolbarbutton-text inside #nav-bar by default,
    // so gently unhide only the label when showlabel="true" without touching native icon slots.
    try {
      const STYLE_ID = "codex-toolbar-buttons-style";
      let styleNode = doc.getElementById(STYLE_ID);
      if (!styleNode) {
        styleNode = doc.createElementNS(ns, "style");
        styleNode.id = STYLE_ID;
        (doc.head || doc.documentElement).appendChild(styleNode);
      }
      styleNode.textContent =
        "#codex-vpn-toolbar-button{flex-direction:row!important;align-items:center!important;-moz-box-orient:horizontal!important;-moz-box-align:center!important;}" +
        "#codex-vpn-toolbar-button > .toolbarbutton-icon{width:16px!important;height:16px!important;padding:0!important;margin:0!important;display:inline-flex!important;}" +
        "#codex-vpn-toolbar-button > .toolbarbutton-text{display:inline-flex!important;margin:0 0 0 5px!important;padding:0!important;color:#ffffff!important;font-weight:700!important;font-size:12px!important;line-height:1!important;}" +
        "#codex-adblock-toolbar-button{flex-direction:row!important;align-items:center!important;-moz-box-orient:horizontal!important;-moz-box-align:center!important;}" +
        "#codex-adblock-toolbar-button > .toolbarbutton-icon{width:18px!important;height:18px!important;padding:0!important;margin:0!important;display:inline-flex!important;}" +
        "#codex-adblock-toolbar-button[showlabel='true'] > .toolbarbutton-text{display:inline-flex!important;margin:0 0 0 4px!important;padding:0!important;font-size:11px!important;font-weight:700!important;}" +
        "#codex-adblock-toolbar-button[showlabel='false'] > .toolbarbutton-text{display:none!important;}";
    } catch (_) {}

    // Firefox XUL の標準属性（label / image / showlabel）で確実に描画する
    const button = doc.createXULElement("toolbarbutton");
    button.id = BTN_ID;
    button.setAttribute("class", "toolbarbutton-1 chromeclass-toolbar-additional");
    button.setAttribute("label", "VPN");
    button.setAttribute("image", VPN_ICON_OFF);
    button.setAttribute("showlabel", "true");
    button.setAttribute("aria-label", "VPN");
    button.setAttribute("tooltiptext", "VPN: オフ");
    button.setAttribute("data-vpn-on", "false");
    button.setAttribute("removable", "true");
    button.style.setProperty("display", "inline-flex", "important");
    button.style.setProperty("flex-direction", "row", "important");
    button.style.setProperty("align-items", "center", "important");
    button.style.setProperty("border-radius", "9999px", "important");
    button.style.setProperty("padding-inline", "10px", "important");
    button.style.setProperty("margin-inline", "3px", "important");
    button.style.setProperty("min-height", "28px", "important");
    button.style.setProperty("color", "#ffffff", "important");
    button.style.setProperty("background-color", "#54545c", "important");
    button.style.setProperty("font-weight", "700", "important");
    button.style.setProperty("cursor", "pointer", "important");
    bar.appendChild(button);

    let vpnConnected = false;
    const syncVpnButtonState = () => {
      button.setAttribute("data-vpn-on", vpnConnected ? "true" : "false");
      button.setAttribute("image", vpnConnected ? VPN_ICON_ON : VPN_ICON_OFF);
      button.setAttribute("tooltiptext", vpnConnected ? "VPN: オン" : "VPN: オフ");
      button.style.setProperty("background-color", vpnConnected ? "#2f5b4f" : "#54545c", "important");
    };

    try { arrangeToolbar(button); } catch (_) {}

    // 起動後の並び替えに備えて数回だけ安全に再調整（無限ループを防ぐため observer は使わない）
    [1500, 4000, 8000].forEach((delay) => {
      setTimeout(() => {
        try {
          const cur = doc.getElementById(BTN_ID);
          if (cur) arrangeToolbar(cur);
        } catch (_) {}
      }, delay);
    });

    // VPN パネル
    const existingPanel = doc.getElementById(PANEL_ID);
    if (existingPanel) existingPanel.remove();

    const panel = doc.createXULElement("panel");
    panel.id = PANEL_ID;
    panel.setAttribute("type", "arrow");
    panel.setAttribute("flip", "slide");
    panel.style.setProperty("padding", "0", "important");
    panel.style.setProperty("border", "0", "important");
    panel.style.setProperty("background", "transparent", "important");
    panel.style.setProperty("box-shadow", "0 16px 40px rgba(0,0,0,0.65)", "important");

    const make = (tag, css, text) => {
      const node = doc.createElementNS(ns, tag);
      if (css) node.style.cssText = css;
      if (text !== undefined) node.textContent = text;
      return node;
    };

    let syncProtectStatus = () => {};
    let card;

    if ("beta" === "beta") {
      card = make(
        "div",
        "width:324px;box-sizing:border-box;background:#000000;color:#fbfbfe;border:1px solid #2c2c35;border-radius:16px;padding:18px 24px 22px;font:13.5px/1.5 system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;display:flex;flex-direction:column;box-shadow:0 16px 40px rgba(0,0,0,0.65);"
      );

      // 中央揃えヘッダー（VPN + BETA枠）
      const header = make("div", "display:flex;align-items:center;justify-content:center;gap:6px;margin:0 0 18px 0;");
      header.appendChild(make("span", "font-size:15px;font-weight:700;letter-spacing:0.02em;color:#ffffff;", "VPN"));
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
        "Firefox の組み込み VPN をお試しください"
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
            el.textContent = "いくつかの場所から選ぶか、最速の場所に Firefox が自動で接続します。";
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
      statusView.appendChild(make("div", "font-size:16px;font-weight:700;color:#ffffff;", "Firefox の組み込み VPN をお試しください"));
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
        const enabled = getBool("extensions.codexAdblock.enabled", true);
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
        "VPN"
      );
      card.appendChild(heading);

""

      const title = make(
        "div",
        "font-size:17px;font-weight:700;line-height:1.42;color:#fbfbfe;margin:0 0 14px 0;",
        "Firefox の組み込み VPN をお試しください"
      );
      card.appendChild(title);

      const body = make(
        "div",
        "font-size:13.5px;font-weight:400;line-height:1.58;color:#e4e4ec;margin:0 0 42px 0;",
        "いくつかの場所から選ぶか、最速の場所に Firefox が自動で接続します。"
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
        const enabled = getBool("extensions.codexAdblock.enabled", true);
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

    try { openTrustedLinkIn(__CUSTOM_NEW_TAB_URL__, "current"); } catch (_) {}
    return "installed";
  })()`;
  const chromeScript = chromeScriptTemplate.split("__CUSTOM_NEW_TAB_URL__").join(JSON.stringify(customNewTabUrl));
  window.__browserToolsChromeSource = chromeScript;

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
