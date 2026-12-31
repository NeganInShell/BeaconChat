// Rendering of profile, chat list, header, message history and typing indicator.

import { el } from "./constants.js";
import { state, esc, toPersianNum, initials, scrollDown, displayName, msgPreview, persianDateKey, lastSeenLabel, renderAvatar, toast } from "./state.js";
import { t, getLang } from "./i18n.js";
import { send } from "./connection.js";
import { openStoryAddModal } from "./modals.js";
import { startCall } from "./call.js";
import { buildMessageNode, buildDateSeparator, addSystemNode } from "./message_view.js";

export function renderMe() {
  const me = state.me;
  if (!me) return;
  renderAvatar(el.meAvatar, me);
  el.meName.textContent = me.display_name;
  el.meBio.textContent = me.bio || "@" + me.username;
  if (el.settingsMeAvatar) renderAvatar(el.settingsMeAvatar, me);
  if (el.settingsMeName) el.settingsMeName.textContent = me.display_name;
  if (el.settingsMeBio) el.settingsMeBio.textContent = me.bio || "@" + me.username;
}

const safeColor = (c) => (typeof c === "string" && /^#[0-9a-f]{3,8}$/i.test(c) ? c : "#7c5cff");

export function renderUsers() {
  const list = el.userList; list.innerHTML = "";
  const allIds = Object.keys(state.profiles || {}).filter((id) => id !== state.me?.id);
  const onlineIds = allIds.filter((id) => state.online.has(id));
  const offlineIds = allIds.filter((id) => !state.online.has(id));
  const ids = [...onlineIds, ...offlineIds];
  el.onlineCount.textContent = toPersianNum(onlineIds.length + (state.me?.id ? 1 : 0));

  if (!ids.length) {
    const li = document.createElement("li");
    li.className = "pick-item";
    li.textContent = t("no_contacts");
    list.appendChild(li);
    return;
  }

  ids.forEach((id) => {
    const u = state.profiles[id] || { avatar: "👤", color: "#7c5cff", display_name: "؟" };
    const isOnline = state.online.has(id);
    const li = document.createElement("li"); li.className = "user-item";
    const av = document.createElement("div"); av.className = "u-avatar";
    av.style.background = safeColor(u.color) + "22";
    renderAvatar(av, u, initials(u.display_name));
    const meta = document.createElement("div"); meta.className = "c-meta";
    const name = document.createElement("div"); name.className = "u-name";
    name.textContent = u.display_name || "؟";
    const sub = document.createElement("div"); sub.className = "c-prev";
    sub.textContent = isOnline ? t("online") : ("آخرین حضور: " + lastSeenLabel(u.last_seen_at));
    meta.append(name, sub);
    const right = document.createElement("div"); right.style.display = "flex"; right.style.alignItems = "center"; right.style.gap = "6px";
    if (isOnline) {
      const dot = document.createElement("span"); dot.className = "live-dot";
      const callAudio = document.createElement("button"); callAudio.className = "u-call-btn";
      callAudio.textContent = "📞"; callAudio.title = "تماس صوتی";
      callAudio.onclick = (e) => { e.stopPropagation(); startCall(u.id, "audio"); };
      const callVideo = document.createElement("button"); callVideo.className = "u-call-btn";
      callVideo.textContent = "🎥"; callVideo.title = "تماس تصویری";
      callVideo.onclick = (e) => { e.stopPropagation(); startCall(u.id, "video"); };
      right.append(dot, callAudio, callVideo);
    } else {
      const off = document.createElement("span"); off.style.color = "var(--muted)"; off.style.fontSize = "12px"; off.textContent = "آفلاین";
      right.append(off);
    }
    li.append(av, meta, right);
    li.onclick = () => openDM(u.username);
    list.appendChild(li);
  });
}

export function renderChats() {
  const list = el.convList; list.innerHTML = "";
  const arr = Object.values(state.chats).sort((a, b) =>
    (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (b.last_at || 0) - (a.last_at || 0));
  arr.forEach((r) => {
    const li = document.createElement("li");
    li.className = "conv-item" + (r.id === state.active ? " active" : "");
    li.dataset.id = r.id;
    let av = "💬", label = r.name || "پارتی چت";
    if (r.type === "dm") {
      const o = state.profiles[r.other];
      av = o ? o.avatar : "👤";
      label = o ? o.display_name : "گفتگو";
    } else if (r.type === "group") av = "👥";
    else if (r.type === "channel") av = "📢";
    else if (r.type === "saved") { av = "💾"; label = "پیام‌های ذخیره‌شده"; }
    else if (r.type === "global") { label = "گفتگوی عمومی"; }
    const avEl = document.createElement("div"); avEl.className = "c-avatar";
    if (r.type === "dm" && state.profiles[r.other]?.photo_url) {
      renderAvatar(avEl, state.profiles[r.other], "👤");
    } else {
      avEl.textContent = av;
    }
    const meta = document.createElement("div"); meta.className = "c-meta";
    const name = document.createElement("div"); name.className = "c-name";
    name.textContent = (r.pinned ? "📌 " : "") + (label || "پارتی چت");
    const prev = document.createElement("div"); prev.className = "c-prev";
    prev.textContent = r.preview || "";
    meta.append(name, prev);
    li.append(avEl, meta);
    if (r.unread) {
      const badge = document.createElement("span"); badge.className = "c-badge";
      badge.textContent = toPersianNum(r.unread);
      li.appendChild(badge);
    }
    li.onclick = () => openRoom(r.id);
    list.appendChild(li);
  });
}

export function renderBlockedUsers() {
  if (!el.blockedUsersList) return;
  const list = el.blockedUsersList;
  list.innerHTML = "";
  const ids = [...state.blocked];
  if (!ids.length) {
    const li = document.createElement("li");
    li.className = "blocked-empty";
    li.textContent = t("no_blocked");
    list.appendChild(li);
    return;
  }
  ids.forEach((id) => {
    const u = state.profiles[id] || { display_name: "کاربر", username: "", avatar: "👤", color: "#7c5cff" };
    const li = document.createElement("li");
    li.className = "blocked-item";
    const av = document.createElement("div"); av.className = "u-avatar";
    renderAvatar(av, u, "👤");
    const meta = document.createElement("div"); meta.className = "blocked-meta";
    const name = document.createElement("div"); name.className = "blocked-name";
    name.textContent = u.display_name || u.username || "کاربر";
    const sub = document.createElement("div"); sub.className = "blocked-sub";
    sub.textContent = u.username ? "@" + u.username : "—";
    meta.append(name, sub);
    const btn = document.createElement("button");
    btn.className = "btn-ghost sm";
    btn.textContent = "رفع مسدودیت";
    btn.onclick = () => {
      if (!u.username) { toast("نام کاربری این کاربر در دسترس نیست"); return; }
      send({ type: "unblock", username: u.username });
    };
    li.append(av, meta, btn);
    list.appendChild(li);
  });
}

export function renderHeader() {
  const r = state.chats[state.active]; if (!r) return;
  let emoji = "💬", title = r.name || "پارتی چت", sub = "";
  let avatarPerson = null;
  if (r.type === "dm") {
    const o = state.profiles[r.other];
    emoji = o ? o.avatar : "👤"; title = o ? o.display_name : "گفتگو";
    avatarPerson = o || null;
    sub = state.online.has(r.other) ? (o?.bio || t("online")) : "آخرین حضور: " + lastSeenLabel(o?.last_seen_at);
  } else if (r.type === "group") {
    emoji = "👥"; sub = toPersianNum(r.members.length) + " عضو";
  } else if (r.type === "channel") {
    emoji = "📢"; sub = toPersianNum(r.members.length) + " دنبال‌کننده";
  } else if (r.type === "saved") {
    emoji = "💾"; sub = "پیام‌های ذخیره‌شده";
  } else sub = toPersianNum(state.online.size) + " " + t("online");
  if (avatarPerson && avatarPerson.photo_url) renderAvatar(el.roomEmoji, avatarPerson, emoji);
  else { el.roomEmoji.textContent = ""; el.roomEmoji.textContent = emoji; }
  el.roomTitle.textContent = title; el.roomSub.textContent = sub;
  el.addMember.classList.toggle("hidden", r.type !== "group" || r.role !== "owner");
  el.membersBtn.classList.toggle("hidden", r.type !== "group");
  el.leaveRoom.classList.toggle("hidden", r.type === "global");
  if (r.type === "channel") el.leaveRoom.title = "ترک کانال"; else el.leaveRoom.title = "خروج";
  const isChat = r.type !== "global" && r.type !== "saved";
  el.pinBtn.classList.toggle("hidden", !isChat);
  el.muteBtn.classList.toggle("hidden", !isChat);
  const mutedUntil = Number(r.muted_until || 0);
  const isMuted = !!r.muted && (!mutedUntil || (Date.now() / 1000) < mutedUntil);
  el.pinBtn.classList.toggle("active", r.pinned);
  el.muteBtn.textContent = isMuted ? "🔇" : "🔊";
  renderPinned();
  const isDm = r.type === "dm";
  el.blockBtn.classList.toggle("hidden", !isDm);
  if (isDm) {
    const blocked = state.blocked.has(r.other);
    el.blockBtn.textContent = blocked ? "↩️" : "🚫";
    el.blockBtn.title = blocked ? "رفع بلو" : "بلو";
  }
}

export function renderPinned() {
  const chat = state.chats[state.active];
  const pinned = state.pinned[state.active];
  if (!chat || chat.type === "saved" || !pinned) { el.pinnedBanner.classList.add("hidden"); return; }
  el.pinnedBanner.classList.remove("hidden");
  const sender = state.profiles[pinned.sender]?.display_name || pinned.sender_name || "؟";
  el.pinnedText.textContent = `${sender}: ${msgPreview(pinned) || "پیام"}`;
  const canUnpin = chat.type === "dm" || chat.type === "global" || chat.role === "owner" || chat.role === "admin";
  el.pinnedUnpin.classList.toggle("hidden", !canUnpin);
}

function highlightPending() {
  const id = state.pendingHighlight;
  if (!id) return;
  const node = el.messages.querySelector(`[data-id="${id}"]`);
  if (!node) return;
  state.pendingHighlight = null;
  node.scrollIntoView({ block: "center", behavior: "smooth" });
  node.classList.add("flash");
  setTimeout(() => node.classList.remove("flash"), 1600);
}

export function renderMessages() {
  const box = el.messages; box.innerHTML = "";
  const items = state.messages[state.active] || [];
  let prevKey = null;
  items.forEach((m) => {
    const k = persianDateKey(m.created_at);
    if (k && k !== prevKey) { box.appendChild(buildDateSeparator(m.created_at)); prevKey = k; }
    box.appendChild(buildMessageNode(m));
  });
  el.loadOlder.classList.toggle("hidden", !state.hasMore[state.active]);
  scrollDown(true);
  highlightPending();
}

export function appendMessage(m) {
  const list = state.messages[m.chat_id] || (state.messages[m.chat_id] = []);
  if (!list.some((x) => x.id === m.id)) list.push(m);
  if (m.chat_id === state.active) {
    const prev = list[list.length - 2];
    if (!prev || persianDateKey(prev.created_at) !== persianDateKey(m.created_at)) {
      el.messages.appendChild(buildDateSeparator(m.created_at));
    }
    el.messages.appendChild(buildMessageNode(m));
    scrollDown();
  } else if (state.chats[m.chat_id]) {
    state.chats[m.chat_id].unread = (state.chats[m.chat_id].unread || 0) + 1;
    renderChats();
  }
}

export function appendHistory(chat_id, messages) {
  const list = state.messages[chat_id] || (state.messages[chat_id] = []);
  const seen = new Set(list.map((m) => m.id));
  const fresh = messages.filter((m) => !seen.has(m.id));
  if (chat_id === state.active) {
    const oldHeight = el.messages.scrollHeight;
    const frag = document.createDocumentFragment();
    let prevKey = null;
    fresh.forEach((m) => {
      const k = persianDateKey(m.created_at);
      if (k && k !== prevKey) { frag.appendChild(buildDateSeparator(m.created_at)); prevKey = k; }
      frag.appendChild(buildMessageNode(m));
    });
    el.messages.insertBefore(frag, el.messages.firstChild);
    list.unshift(...fresh);
    el.messages.scrollTop = el.messages.scrollHeight - oldHeight;
    el.loadOlder.classList.toggle("hidden", !state.hasMore[chat_id]);
    highlightPending();
  } else list.unshift(...fresh);
}

export function renderTyping() {
  const map = state.typing[state.active];
  const names = Object.keys(map || {}).map(displayName);
  if (!names.length) { el.typing.classList.add("hidden"); return; }
  let label = names.length === 1 ? `${names[0]} در حال تایپ`
    : names.length === 2 ? `${names[0]} و ${names[1]} در حال تایپ`
    : toPersianNum(names.length) + " نفر در حال تایپ";
  el.typingText.textContent = label + "...";
  el.typing.classList.remove("hidden");
}

export function markActiveRead() {
  const r = state.chats[state.active];
  if (!r) return;
  r.unread = 0;
  if (state.active !== "saved") send({ type: "read", chat_id: state.active, up_to: Date.now() / 1000 });
  renderChats();
}

export function showPage(name) {
  const pages = { chats: el.pageChats, contacts: el.pageContacts, settings: el.pageSettings };
  Object.entries(pages).forEach(([k, node]) => node && node.classList.toggle("active", k === name));
  document.querySelectorAll(".nav-item[data-nav]").forEach((btn) => {
    const nav = btn.dataset.nav;
    btn.classList.toggle("active", nav === name);
  });
  if (el.chatView) el.chatView.classList.remove("active");
  el.app?.classList.remove("chat-open");
}

export function openChatView() {
  el.chatView?.classList.add("active");
  el.app?.classList.add("chat-open");
}

export function closeChatView() {
  el.chatView?.classList.remove("active");
  el.app?.classList.remove("chat-open");
}

export function openRoom(id) {
  if (!state.chats[id]) return;
  state.active = id;
  state.replyTo = null;
  el.replyBar.classList.add("hidden");
  el.app.classList.remove("show-sidebar");
  openChatView();
  if (!state.messages[id]) {
    state.messages[id] = [];
    send({ type: "history", chat_id: id, limit: 50 });
  }
  if (id !== "saved") send({ type: "pinned-get", chat_id: id });
  renderHeader(); renderMessages(); renderChats(); renderTyping();
  markActiveRead();
  el.msgInput.focus();
}

export function openDM(username) {
  if (!username || username === state.me?.username) return;
  send({ type: "dm-open", with: username });
}

export { addSystemNode };

export function renderStories() {
  const bar = el.storiesBar; bar.innerHTML = "";
  const add = document.createElement("button");
  add.className = "story-add";
  add.title = "استوری جدید";
  add.innerHTML = '<span class="story-add-av">＋</span><span class="story-name">استوری</span>';
  add.onclick = openStoryAddModal;
  bar.appendChild(add);
  state.stories.forEach((s) => {
    const item = document.createElement("button");
    item.className = "story-item" + (s.user_id === state.me?.id ? " mine" : "");
    const av = document.createElement("span"); av.className = "story-avatar-ring";
    if (s.photo_url && /^\/uploads\/[^\/]+$/.test(s.photo_url)) {
      const img = document.createElement("img"); img.src = s.photo_url; img.alt = ""; img.loading = "lazy";
      av.appendChild(img);
    } else {
      av.textContent = s.avatar || "👤";
    }
    const name = document.createElement("span"); name.className = "story-name";
    name.textContent = s.user_id === state.me?.id ? "شما" : s.display_name;
    item.append(av, name);
    item.onclick = () => send({ type: "story-view", id: s.id });
    bar.appendChild(item);
  });
}
