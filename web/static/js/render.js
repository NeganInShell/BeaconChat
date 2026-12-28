// Rendering of profile, chat list, header, message history and typing indicator.

import { el } from "./constants.js";
import { state, esc, toPersianNum, initials, scrollDown, displayName, msgPreview } from "./state.js";
import { send } from "./connection.js";
import { buildMessageNode, addSystemNode } from "./message_view.js";

export function renderMe() {
  const me = state.me;
  if (!me) return;
  el.meAvatar.textContent = me.avatar;
  el.meName.textContent = me.display_name;
  el.meBio.textContent = me.bio || "@" + me.username;
}

export function renderUsers() {
  const list = el.userList; list.innerHTML = "";
  const ids = [...state.online].filter((id) => id !== state.me?.id);
  el.onlineCount.textContent = toPersianNum(ids.length + 1);
  ids.forEach((id) => {
    const u = state.profiles[id] || { avatar: "👤", color: "#7c5cff", display_name: "؟" };
    const li = document.createElement("li"); li.className = "user-item";
    li.innerHTML = `<div class="u-avatar" style="background:${u.color}22">${u.avatar || initials(u.display_name)}</div><span class="u-name">${esc(u.display_name)}</span><span class="live-dot"></span>`;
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
    let av = "💬", label = r.name || "پارتی چت";
    if (r.type === "dm") {
      const o = state.profiles[r.other];
      av = o ? o.avatar : "👤"; label = o ? o.display_name : "گفتگو";
    } else if (r.type === "group") av = "👥";
    else if (r.type === "saved") av = "💾";
    const badge = r.unread ? `<span class="c-badge">${toPersianNum(r.unread)}</span>` : "";
    const pin = r.pinned ? "📌 " : "";
    li.innerHTML = `<div class="c-avatar">${av}</div><div class="c-meta"><div class="c-name">${pin}${esc(label)}</div><div class="c-prev">${esc(r.preview || "")}</div></div>${badge}`;
    li.onclick = () => openRoom(r.id);
    list.appendChild(li);
  });
}

export function renderHeader() {
  const r = state.chats[state.active]; if (!r) return;
  let emoji = "💬", title = r.name || "پارتی چت", sub = "";
  if (r.type === "dm") {
    const o = state.profiles[r.other];
    emoji = o ? o.avatar : "👤"; title = o ? o.display_name : "گفتگو";
    sub = state.online.has(r.other) ? (o?.bio || "آنلاین") : "آفلاین";
  } else if (r.type === "group") {
    emoji = "👥"; sub = toPersianNum(r.members.length) + " عضو";
  } else if (r.type === "saved") {
    emoji = "💾"; sub = "پیام‌های ذخیره‌شده";
  } else sub = toPersianNum(state.online.size) + " آنلاین";
  el.roomEmoji.textContent = emoji; el.roomTitle.textContent = title; el.roomSub.textContent = sub;
  el.addMember.classList.toggle("hidden", r.type !== "group" || r.role !== "owner");
  el.leaveRoom.classList.toggle("hidden", r.type === "global");
  const isChat = r.type !== "global" && r.type !== "saved";
  el.pinBtn.classList.toggle("hidden", !isChat);
  el.muteBtn.classList.toggle("hidden", !isChat);
  el.pinBtn.classList.toggle("active", r.pinned);
  el.muteBtn.textContent = r.muted ? "🔇" : "🔊";
}

export function renderMessages() {
  const box = el.messages; box.innerHTML = "";
  const items = state.messages[state.active] || [];
  items.forEach((m) => box.appendChild(buildMessageNode(m)));
  el.loadOlder.classList.toggle("hidden", !state.hasMore[state.active]);
  scrollDown(true);
}

export function appendMessage(m) {
  const list = state.messages[m.chat_id] || (state.messages[m.chat_id] = []);
  if (!list.some((x) => x.id === m.id)) list.push(m);
  if (m.chat_id === state.active) {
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
    fresh.forEach((m) => el.messages.prepend(buildMessageNode(m)));
    list.unshift(...fresh);
    el.messages.scrollTop = el.messages.scrollHeight - oldHeight;
    el.loadOlder.classList.toggle("hidden", !state.hasMore[chat_id]);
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

export function openRoom(id) {
  if (!state.chats[id]) return;
  state.active = id;
  state.replyTo = null;
  el.replyBar.classList.add("hidden");
  el.app.classList.remove("show-sidebar");
  if (!state.messages[id]) {
    state.messages[id] = [];
    send({ type: "history", chat_id: id, limit: 50 });
  }
  renderHeader(); renderMessages(); renderChats(); renderTyping();
  markActiveRead();
  el.msgInput.focus();
}

export function openDM(username) {
  if (!username || username === state.me?.username) return;
  send({ type: "dm-open", with: username });
}

export { addSystemNode };
