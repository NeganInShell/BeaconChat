// WebSocket connection with cookie authentication and reconnect.

import { el } from "./constants.js";
import { state, toast, wsUrl } from "./state.js";

let inboundHandler = () => {};
let unauthorizedHandler = () => {};

export function setInboundHandler(fn) { inboundHandler = fn; }
export function setUnauthorizedHandler(fn) { unauthorizedHandler = fn; }

export function send(obj) {
  if (state.ws && state.ws.readyState === WebSocket.OPEN) state.ws.send(JSON.stringify(obj));
}

export function enterApp() {
  el.login.classList.add("hidden");
  el.app.classList.remove("hidden");
  el.msgInput.focus();
}

export function connect() {
  state.closedByUser = false;
  toast("در حال اتصال...");
  const ws = new WebSocket(wsUrl());
  state.ws = ws;
  ws.onmessage = (e) => { try { inboundHandler(JSON.parse(e.data)); } catch {} };
  ws.onclose = (e) => {
    if (state.closedByUser) return;
    if (e.code === 1008 || e.code === 401) { unauthorizedHandler("نشست منقضی شد، دوباره وارد شو"); return; }
    toast("اتصال قطع شد — وصل شدن مجدد...");
    el.sendBtn.disabled = el.msgInput.disabled = true;
    clearTimeout(state.reconnect);
    state.reconnect = setTimeout(connect, 2000);
  };
}

export function disconnect() {
  state.closedByUser = true;
  clearTimeout(state.reconnect);
  if (state.ws) { try { state.ws.close(); } catch {} }
}
