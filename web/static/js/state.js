// Client runtime state and shared helpers.

import { el } from "./constants.js";

export const state = {
  ws: null, me: null, profiles: {}, online: new Set(),
  chats: {}, active: "global",
  messages: {}, hasMore: {}, nextBefore: {}, loadingHistory: false,
  typing: {},                  // chat_id -> {user_id: expires_at}
  readMarks: {},               // chat_id -> latest read up_to timestamp
  replyTo: null,               // message object being replied to
  notifyMuted: false, audioCtx: null,
  reconnect: null, closedByUser: false,
  lastSentTyping: false, typingTimer: null,
  selAvatar: "🦊", selColor: "#7c5cff",
  groupMembers: new Set(),
  saved: new Set(),              // message ids saved by me
  recording: null,               // MediaRecorder while recording voice
  forwardMsg: null,              // message being forwarded
  forwardTarget: null,           // chat id chosen in forward modal
};

export const esc = (s) => (s || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const toPersianNum = (n) => String(n).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[d]);
export const initials = (n) => (n || "?").trim() ? (n || "?").trim()[0].toUpperCase() : "?";
export const fmtSize = (b) => b < 1024 ? b + " B" : b < 1048576 ? (b / 1024).toFixed(1) + " KB" : (b / 1048576).toFixed(1) + " MB";
export const timeOf = (epoch) => epoch ? new Date(epoch * 1000).toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit" }) : "";

let toastTimer = null;
export function toast(t) {
  el.toast.textContent = t; el.toast.classList.remove("hidden");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.toast.classList.add("hidden"), 2600);
}

export const isNearBottom = () => el.messages.scrollHeight - el.messages.scrollTop - el.messages.clientHeight < 90;
export const scrollDown = (force) => { if (force || isNearBottom()) el.messages.scrollTop = el.messages.scrollHeight; };
export function wsUrl() { return (location.protocol === "https:" ? "wss://" : "ws://") + location.hostname + ":8765"; }
export function clearRuntime() {
  state.ws = null; state.me = null; state.profiles = {}; state.online = new Set();
  state.chats = {}; state.messages = {}; state.hasMore = {}; state.nextBefore = {};
  state.typing = {}; state.readMarks = {}; state.replyTo = null; state.active = "global";
}
export const displayName = (id) => state.profiles[id]?.display_name || "کاربر";
export const msgPreview = (m) => m?.text || (m?.media ? (m.media.kind === "image" ? "🖼️ " : m.media.kind === "video" ? "🎬 " : m.media.kind === "audio" ? "🎵 " : "📎 ") + (m.media.name || "فایل") : "");
