// Client bootstrap.

import { setInboundHandler, setUnauthorizedHandler, disconnect } from "./connection.js";
import { clearRuntime } from "./state.js";
import { handle } from "./inbound.js";
import { initAuth, restoreSession, showAuth } from "./auth.js";
import { initEvents } from "./events.js";
import { initTheme } from "./theme.js";
import { initSettingsUI } from "./settings.js";

initTheme();
setInboundHandler(handle);
setUnauthorizedHandler((msg) => { disconnect(); clearRuntime(); showAuth(msg); });
initEvents();
initSettingsUI();
initAuth();
restoreSession();

// PWA: register service worker (offline shell).
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  });
}
