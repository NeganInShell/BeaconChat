// Client bootstrap.

import { setInboundHandler, setUnauthorizedHandler, disconnect } from "./connection.js";
import { clearRuntime } from "./state.js";
import { handle } from "./inbound.js";
import { initAuth, restoreSession, showAuth } from "./auth.js";
import { initEvents } from "./events.js";
import { initTheme } from "./theme.js";
import { initSettingsUI } from "./settings.js";
import { initI18n } from "./i18n.js";
import { initPWA } from "./pwa.js";

initI18n();
initTheme();
setInboundHandler(handle);
setUnauthorizedHandler((msg) => { disconnect(); clearRuntime(); showAuth(msg); });
initEvents();
initSettingsUI();
initAuth();
initPWA();
restoreSession();
