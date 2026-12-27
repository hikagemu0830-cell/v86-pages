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

    const doc = document;
    if (doc.getElementById("codex-vpn-toolbar-button")) return "installed";
    const bar = doc.getElementById("nav-bar-customization-target") || doc.getElementById("nav-bar");
    if (!bar) return "toolbar-not-ready";

    const button = doc.createXULElement("toolbarbutton");
    button.id = "codex-vpn-toolbar-button";
    button.setAttribute("class", "toolbarbutton-1 chromeclass-toolbar-additional");
    button.setAttribute("label", "VPN");
    button.setAttribute("tooltiptext", "VPN（ベータ）");
    button.setAttribute("removable", "true");
    button.style.setProperty("border-radius", "18px", "important");
    button.style.setProperty("padding-inline", "12px", "important");
    button.style.setProperty("background-color", "#3b3b3b", "important");
    bar.appendChild(button);

    const panel = doc.createXULElement("panel");
    panel.id = "codex-vpn-panel";
    panel.setAttribute("type", "arrow");
    panel.setAttribute("flip", "slide");
    panel.style.setProperty("width", "338px", "important");
    panel.style.setProperty("max-width", "calc(100vw - 24px)", "important");
    panel.style.setProperty("border", "1px solid #444", "important");
    panel.style.setProperty("border-radius", "24px", "important");
    panel.style.setProperty("background", "#050505", "important");
    panel.style.setProperty("color", "#fff", "important");

    const box = doc.createXULElement("vbox");
    box.setAttribute("align", "stretch");
    box.style.setProperty("padding", "16px 20px 18px", "important");
    box.style.setProperty("gap", "10px", "important");
    box.style.setProperty("font-family", "system-ui, sans-serif", "important");
    const heading = doc.createXULElement("label");
    heading.setAttribute("value", "VPN  BETA");
    heading.style.setProperty("font-size", "16px", "important");
    heading.style.setProperty("font-weight", "700", "important");
    heading.style.setProperty("text-align", "center", "important");
    box.appendChild(heading);

    const shield = doc.createXULElement("label");
    shield.setAttribute("value", "🛡️");
    shield.style.setProperty("font-size", "72px", "important");
    shield.style.setProperty("text-align", "center", "important");
    shield.style.setProperty("padding", "12px 0 4px", "important");
    box.appendChild(shield);

    const title = doc.createXULElement("label");
    title.setAttribute("value", "VPNサーバーの設定が必要です");
    title.style.setProperty("font-size", "18px", "important");
    title.style.setProperty("font-weight", "700", "important");
    title.style.setProperty("white-space", "normal", "important");
    box.appendChild(title);

    const desc = doc.createXULElement("label");
    desc.setAttribute("value", "このアプリにはVPN接続先がまだ設定されていません。接続先を設定すると、ここから接続状態を確認できます。");
    desc.style.setProperty("font-size", "14px", "important");
    desc.style.setProperty("white-space", "normal", "important");
    desc.style.setProperty("line-height", "1.45", "important");
    box.appendChild(desc);

    const divider = doc.createXULElement("separator");
    box.appendChild(divider);
    const protection = doc.createXULElement("label");
    protection.setAttribute("value", "広告・トラッカー保護: 有効");
    protection.style.setProperty("font-size", "14px", "important");
    protection.style.setProperty("font-weight", "600", "important");
    box.appendChild(protection);
    const detail = doc.createXULElement("label");
    detail.setAttribute("value", "Firefoxの強化型トラッキング防止を「厳格」に設定しました。既知の追跡コンテンツや一部の広告をブロックします。");
    detail.style.setProperty("font-size", "12px", "important");
    detail.style.setProperty("white-space", "normal", "important");
    detail.style.setProperty("color", "#c9c9c9", "important");
    box.appendChild(detail);

    panel.appendChild(box);
    const popupSet = doc.getElementById("mainPopupSet");
    (popupSet || doc.documentElement).appendChild(panel);
    button.addEventListener("command", () => {
      if (panel.state === "open") panel.hidePopup();
      else panel.openPopup(button, "after_end", 0, 6, false, false);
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
