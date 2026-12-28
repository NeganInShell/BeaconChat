// Dispatch and process inbound WebSocket events (protocol v2).

import { el } from "./constants.js";
import { state, toast, msgPreview } from "./state.js";
import { enterApp, send } from "./connection.js";
import { requestNotify, maybeNotify } from "./notifications.js";
import {
  renderMe, renderUsers, renderChats, renderHeader, renderMessages,
  renderTyping, appendMessage, appendHistory, openRoom,
} from "./render.js";
import { updateMessageNode, removeMessageNode, addSystemNode } from "./message_view.js";
import { renderSearchResults } from "./modals.js";

export function handle(m) {
  switch (m.type) {
    case "welcome": return onWelcome(m);
    case "chat_list": return onChatList(m.chats);
    case "history": return onHistory(m);
    case "message": return onMessage(m);
    case "edited": return onEdited(m);
    case "deleted": return onDeleted(m);
    case "reaction": return onReaction(m);
    case "read": return onRead(m);
    case "typing": return onTyping(m);
    case "search": return onSearch(m);
    case "saved": return onSaved(m);
    case "users": return onUsers(m.users);
    case "user_joined": return onUsers(m.users);
    case "user_left": return onUsers(m.users);
    case "profile": return onProfile(m.user);
    case "system": return onSystem(m);
    case "error": return toast(m.text || "خطا");
  }
}

function onWelcome(m) {
  state.me = m.you;
  state.profiles = m.profiles || {};
  state.online = new Set((m.users || []).map((u) => u.id));
  (m.chats || []).forEach((c) => { state.chats[c.id] = c; });
  if (!state.chats[state.active]) state.active = (m.chats?.[0]?.id) || "global";
  enterApp(); renderMe(); renderUsers(); renderChats();
  openRoom(state.active);
  toast("متصل شدی ⚡"); requestNotify();
  el.sendBtn.disabled = el.msgInput.disabled = false;
}

function onChatList(chats) {
  const incoming = new Set(chats.map((c) => c.id));
  chats.forEach((c) => { state.chats[c.id] = { ...c }; });
  Object.keys(state.chats).forEach((id) => {
    if (id !== "global" && !incoming.has(id)) delete state.chats[id];
  });
  if (!state.chats[state.active]) { state.active = "global"; openRoom("global"); }
  renderChats(); renderHeader();
}

function onHistory(m) {
  if (m.chat_id !== state.active) return;
  state.hasMore[m.chat_id] = !!m.has_more;
  state.nextBefore[m.chat_id] = m.next_before;
  if (!(state.messages[m.chat_id] || []).length) renderMessages();
  appendHistory(m.chat_id, m.messages || []);
  state.loadingHistory = false;
}

function onMessage(m) {
  appendMessage(m);
  maybeNotify(m, state.chats[m.chat_id]);
  const t = state.typing[m.chat_id];
  if (t && delete t[m.sender]) renderTyping();
  if (m.chat_id === state.active) send({ type: "read", chat_id: m.chat_id, up_to: m.created_at + 0.001 });
}

function findMsg(chat_id, id) {
  return (state.messages[chat_id] || []).find((x) => x.id === id);
}

function onEdited(m) {
  const msg = findMsg(m.chat_id, m.id);
  if (!msg) return;
  Object.assign(msg, { text: m.text, edited_at: m.edited_at, media: m.media });
  if (m.chat_id === state.active) updateMessageNode(msg);
  if (state.chats[m.chat_id]) { state.chats[m.chat_id].preview = msgPreview(msg); renderChats(); }
}

function onDeleted(m) {
  const list = state.messages[m.chat_id];
  if (list) state.messages[m.chat_id] = list.filter((x) => x.id !== m.id);
  removeMessageNode(m.id);
  if (state.chats[m.chat_id]) {
    const last = (state.messages[m.chat_id] || []).at(-1);
    state.chats[m.chat_id].preview = msgPreview(last);
    renderChats();
  }
}

function onReaction(m) {
  const msg = findMsg(m.chat_id, m.id);
  if (!msg) return;
  msg.reactions = m.reactions;
  if (m.chat_id === state.active) updateMessageNode(msg);
}

function onRead(m) {
  if (m.user_id === state.me?.id) return;
  state.readMarks[m.chat_id] = Math.max(state.readMarks[m.chat_id] || 0, m.up_to || 0);
  if (m.chat_id === state.active) renderMessages();
}

function onTyping(m) {
  const map = state.typing[m.chat_id] || (state.typing[m.chat_id] = {});
  if (m.isTyping) map[m.user_id] = Date.now();
  else delete map[m.user_id];
  renderTyping();
}

function onSearch(m) {
  renderSearchResults(m.messages || []);
}

function onSaved(m) {
  if (m.saved) state.saved.add(m.id); else state.saved.delete(m.id);
  if (m.chat_id === state.active) {
    const msg = (state.messages[m.chat_id] || []).find((x) => x.id === m.id);
    if (msg) updateMessageNode(msg);
  }
  renderChats();
}

function onUsers(users) {
  (users || []).forEach((u) => { state.profiles[u.id] = u; });
  state.online = new Set((users || []).map((u) => u.id));
  renderUsers(); renderHeader();
}

function onProfile(user) {
  if (!user) return;
  state.profiles[user.id] = user;
  if (user.id === state.me?.id) { state.me = user; renderMe(); }
  renderUsers(); renderChats(); renderHeader();
  if (state.messages[state.active]) renderMessages();
}

function onSystem(m) {
  if (m.chat_id === state.active) addSystemNode(m.text);
}
