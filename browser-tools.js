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
    button.setAttribute("showlabel", "true");
    button.setAttribute("tooltiptext", "VPN（ベータ）");
    button.setAttribute("removable", "true");
    button.style.setProperty("border-radius", "18px", "important");
    button.style.setProperty("padding-inline", "12px", "important");
    button.style.setProperty("min-width", "64px", "important");
    button.style.setProperty("background-color", "#3b3b3b", "important");
    button.style.setProperty("color", "#ffffff", "important");
    bar.appendChild(button);

    const panel = doc.createXULElement("panel");
    panel.id = "codex-vpn-panel";
    panel.setAttribute("type", "arrow");
    panel.setAttribute("flip", "slide");
    panel.style.setProperty("padding", "0", "important");
    panel.style.setProperty("border", "0", "important");
    panel.style.setProperty("background", "transparent", "important");
    panel.style.setProperty("box-shadow", "0 8px 28px rgba(0,0,0,.55)", "important");
