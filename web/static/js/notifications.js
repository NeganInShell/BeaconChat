// Browser notifications and notification sound.

import { state, displayName } from "./state.js";
import { openRoom } from "./render.js";

export function requestNotify() {
  try { if ("Notification" in window && Notification.permission === "default") Notification.requestPermission(); } catch {}
}

export function playBeep() {
  if (state.notifyMuted) return;
  try {
    state.audioCtx = state.audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const c = state.audioCtx, o = c.createOscillator(), g = c.createGain();
    o.type = "sine"; o.frequency.value = 680;
    g.gain.setValueAtTime(0.0001, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.15, c.currentTime + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.25);
    o.connect(g); g.connect(c.destination); o.start(); o.stop(c.currentTime + 0.26);
  } catch {}
}

export function maybeNotify(m, chat) {
  if (m.sender === state.me?.id || m.deleted) return;
  if (document.visibilityState === "visible" && m.chat_id === state.active) return;
  if (chat?.muted || state.notifyMuted) return;
  const title = chat?.type === "dm" ? displayName(m.sender) : (chat?.name || "Beacon") + " • " + displayName(m.sender);
  const body = m.text || (m.media ? "📎 رسانه" : "");
  try {
    if ("Notification" in window && Notification.permission === "granted" && body) {
      const n = new Notification(title, { body });
      n.onclick = () => { window.focus(); openRoom(m.chat_id); };
    }
  } catch {}
  playBeep();
}
