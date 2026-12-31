// Client runtime state and shared helpers.

import { el } from "./constants.js";
import { gregorianToJalali, JALALI_MONTHS, toPersianNum as jalaliNum } from "./jalali.js";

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
  selAvatar: "🦊", selColor: "#7c5cff", selPhotoUrl: "",
  myProfiles: [], activeProfileId: null, stories: [],
  groupMembers: new Set(),
  channels: [],              // channel discovery list
  groupMembersCache: {},     // chat_id -> member list
  saved: new Set(),              // message ids saved by me
  blocked: new Set(),            // user ids blocked by or blocking me
  recording: null,               // MediaRecorder while recording voice
  forwardMsg: null,              // message being forwarded
  forwardTarget: null,           // chat id chosen in forward modal
  pinned: {},                   // chat_id -> pinned message object (or null)
  pendingHighlight: null,       // message id to scroll to after history loads
};

export const esc = (s) => (s || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const toPersianNum = (n) => String(n).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[d]);
export const initials = (n) => (n || "?").trim() ? (n || "?").trim()[0].toUpperCase() : "?";
export const fmtSize = (b) => b < 1024 ? b + " B" : b < 1048576 ? (b / 1024).toFixed(1) + " KB" : (b / 1048576).toFixed(1) + " MB";
export const timeOf = (epoch) => epoch ? new Date(epoch * 1000).toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit" }) : "";
export const persianDate = (epoch) => {
  if (!epoch) return "";
  const d = new Date(epoch * 1000);
  const j = gregorianToJalali(d.getFullYear(), d.getMonth() + 1, d.getDate());
  return `${jalaliNum(j.d)} ${JALALI_MONTHS[j.m - 1]} ${jalaliNum(j.y)}`;
};
export const persianDateKey = (epoch) => {
  if (!epoch) return "";
  const d = new Date(epoch * 1000);
  const j = gregorianToJalali(d.getFullYear(), d.getMonth() + 1, d.getDate());
  return `${j.y}-${j.m}-${j.d}`;
};

let toastTimer = null;
export function toast(t) {
  el.toast.textContent = t; el.toast.classList.remove("hidden");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.toast.classList.add("hidden"), 2600);
}

export const isNearBottom = () => el.messages.scrollHeight - el.messages.scrollTop - el.messages.clientHeight < 90;
export const scrollDown = (force) => { if (force || isNearBottom()) el.messages.scrollTop = el.messages.scrollHeight; };
export function wsUrl() {
  const isHttps = location.protocol === "https:";
  const proto = isHttps ? "wss://" : "ws://";
  const port = isHttps ? "8766" : "8765";
  return proto + location.hostname + ":" + port;
}
export function clearRuntime() {
  state.ws = null; state.me = null; state.profiles = {}; state.online = new Set();
  state.chats = {}; state.messages = {}; state.hasMore = {}; state.nextBefore = {};
  state.typing = {}; state.readMarks = {}; state.replyTo = null; state.active = "global";
  state.blocked = new Set(); state.saved = new Set(); state.forwardMsg = null; state.forwardTarget = null; state.pinned = {};
  state.pendingHighlight = null;
  state.myProfiles = []; state.activeProfileId = null; state.channels = []; state.groupMembersCache = {};
  state.selPhotoUrl = ""; state.stories = [];
}
export const displayName = (id) => state.profiles[id]?.display_name || "کاربر";
export const lastSeenLabel = (ts) => {
  if (!ts) return "آفلاین";
  const diff = Math.max(0, Math.floor(Date.now() / 1000 - ts));
  if (diff < 60) return "چند لحظه پیش";
  if (diff < 3600) return toPersianNum(Math.floor(diff / 60)) + " دقیقه پیش";
  if (diff < 86400) return toPersianNum(Math.floor(diff / 3600)) + " ساعت پیش";
  return persianDate(ts);
};
function mediaPreview(media) {
  if (!media) return "";
  if (media.kind === "poll") return "📊 " + (media.question || "نظرسنجی");
  if (media.kind === "sticker") return "🎭 " + (media.emoji || "استیکر");
  if (media.kind === "location") return "📍 موقعیت";
  const icon = media.kind === "image" ? "🖼️ " : media.kind === "video" ? "🎬 " : media.kind === "audio" ? "🎵 " : "📎 ";
  return icon + (media.name || "فایل");
}

export const msgPreview = (m) => {
  if (!m) return "";
  if (m.decrypted) {
    if (m.decrypted.text) return m.decrypted.text;
    if (m.decrypted.media) return mediaPreview(m.decrypted.media);
    return "";
  }
  if (m.encrypted) return "🔒 پیام رمزنگاری‌شده";
  return m.text || (m.media ? mediaPreview(m.media) : "");
};

export function renderAvatar(node, person, fallback = "👤") {
  const url = person?.photo_url || "";
  node.textContent = "";
  if (url && /^\/uploads\/[^\/]+$/.test(url)) {
    const img = document.createElement("img");
    img.src = url; img.alt = ""; img.loading = "lazy";
    img.style.width = "100%"; img.style.height = "100%"; img.style.objectFit = "cover"; img.style.borderRadius = "50%"; img.style.display = "block";
    node.appendChild(img);
    return;
  }
  node.textContent = (person?.avatar || fallback);
}
