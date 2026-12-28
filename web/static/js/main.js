// Client bootstrap.

import { setInboundHandler, setUnauthorizedHandler, disconnect } from "./connection.js";
import { clearRuntime } from "./state.js";
import { handle } from "./inbound.js";
import { initAuth, restoreSession, showAuth } from "./auth.js";
import { initEvents } from "./events.js";

setInboundHandler(handle);
setUnauthorizedHandler((msg) => { disconnect(); clearRuntime(); showAuth(msg); });
initEvents();
initAuth();
restoreSession();
