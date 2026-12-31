// Dispatch and process inbound WebSocket events (protocol v2).

import { el } from "./constants.js";

import { state, toast, msgPreview } from "./state.js";
import { enterApp, send } from "./connection.js";
import { requestNotify, maybeNotify } from "./notifications.js";
import {
  renderMe, renderUsers, renderChats, renderHeader, renderMessages,
  renderPinned, renderTyping, appendMessage, appendHistory, openRoom, renderStories, showPage, renderBlockedUsers,
} from "./render.js";
import { openStoryViewer } from "./modals.js";
import { handleCallOffer, handleCallAnswer, handleCallIce, handleCallEnd, handleCallCancel, onUserLeft as onCallTargetLeft } from "./call.js";
import { uploadPublicKey } from "./crypto.js";
import { updateMessageNode, removeMessageNode, addSystemNode } from "./message_view.js";
import { renderSearchResults, renderGlobalResults, renderProfileListView, renderChannelList, renderGroupMembers } from "./modals.js";

export function handle(m) {
  switch (m.type) {
    case "welcome": return onWelcome(m);
    case "chat_list": return onChatList(m.chats);
    case "history": return onHistory(m);
    case "message": return onMessage(m);
    case "edited": return onEdited(m);
    case "deleted": return onDeleted(m);
    case "reaction": return onReaction(m);
    case "poll": return onPoll(m);
    case "read": return onRead(m);
    case "typing": return onTyping(m);
    case "search": return onSearch(m);
    case "saved": return onSaved(m);
    case "users": return onUsers(m.users);
    case "user_joined": return onUsers(m.users);
    case "user_left": return onUserLeft(m);
    case "pinned_message": return onPinnedMessage(m);
    case "profile": return onProfile(m.user);
    case "my_profiles": return onMyProfiles(m);
    case "channel_list": return onChannelList(m);
    case "group_members": return onGroupMembers(m);
    case "blocked": return onBlocked(m);
    case "stories": return onStories(m);
    case "call-offer": return handleCallOffer(m);
    case "call-answer": return handleCallAnswer(m);
    case "call-ice": return handleCallIce(m);
    case "call-end": return handleCallEnd(m);
    case "call-cancel": return handleCallCancel(m);
    case "story-view": return onStoryView(m);
    case "story-reply-ok": {
      el.storyViewer?.classList.add("hidden");
      if (m.chat_id) openRoom(m.chat_id);
      return;
    }
    case "system": return onSystem(m);
    case "error": return toast(m.text || "خطا");
  }
}

function onStories(m) {
  state.stories = m.stories || [];
  renderStories();
}

function onStoryView(m) {
  openStoryViewer(m.story);
}

function onWelcome(m) {
  state.me = m.you;
  state.myProfiles = m.my_profiles || [];
  state.activeProfileId = m.active_profile_id || m.you?.active_profile_id || null;
  state.blocked = new Set(m.blocked || []);
  state.profiles = m.profiles || {};
  state.online = new Set((m.users || []).map((u) => u.id));
  (m.chats || []).forEach((c) => { state.chats[c.id] = c; });
  if (!state.chats[state.active]) state.active = (m.chats?.[0]?.id) || "global";
  enterApp(); renderMe(); renderUsers(); renderChats();
  if (!state.chats[state.active]) state.active = "global";
  renderHeader(); renderBlockedUsers();
  showPage("chats");
  toast("متصل شدی ⚡"); requestNotify();
  el.sendBtn.disabled = el.msgInput.disabled = false;
  send({ type: "stories-list" });
  uploadPublicKey();
}

function onChatList(chats) {
  const incoming = new Set(chats.map((c) => c.id));
  chats.forEach((c) => { state.chats[c.id] = { ...c }; });
  Object.keys(state.chats).forEach((id) => {
    if (id !== "global" && !incoming.has(id)) delete state.chats[id];
  });
  if (!state.chats[state.active]) state.active = "global";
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

function onPoll(m) {
  const msg = m.message;
  if (!msg) return;
  const existing = findMsg(msg.chat_id, msg.id);
  if (existing) Object.assign(existing, msg);
  else {
    const list = state.messages[msg.chat_id] || (state.messages[msg.chat_id] = []);
    list.push(msg);
  }
  if (msg.chat_id === state.active) updateMessageNode(msg);
  if (state.chats[msg.chat_id]) {
    state.chats[msg.chat_id].preview = msgPreview(msg);
    renderChats();
  }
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
  if (m.chat_id === "global") renderGlobalResults(m.messages || []);
  else renderSearchResults(m.messages || []);
}

function onSaved(m) {
  if (m.saved) state.saved.add(m.id); else state.saved.delete(m.id);
  if (m.chat_id === state.active) {
    const msg = (state.messages[m.chat_id] || []).find((x) => x.id === m.id);
    if (msg) updateMessageNode(msg);
  }
  renderChats();
}

function onPinnedMessage(m) {
  state.pinned[m.chat_id] = m.message || null;
  if (m.chat_id === state.active) {
    renderPinned();
    const box = el.messages;
    box.querySelectorAll(".bubble.pinned").forEach((b) => b.classList.remove("pinned"));
    const pinned = state.pinned[m.chat_id];
    if (pinned) {
      box.querySelector(`[data-id="${pinned.id}"] .bubble`)?.classList.add("pinned");
    }
  }
}

function onUserLeft(m) {
  if (m.user && m.user.id) state.profiles[m.user.id] = m.user;
  onCallTargetLeft(m.user_id);
  (m.users || []).forEach((u) => { state.profiles[u.id] = u; });
  state.online = new Set((m.users || []).map((u) => u.id));
  renderUsers(); renderHeader();
}

function onUsers(users) {
  (users || []).forEach((u) => { state.profiles[u.id] = u; });
  state.online = new Set((users || []).map((u) => u.id));
  renderUsers(); renderHeader();
}

function onMyProfiles(m) {
  state.myProfiles = m.profiles || [];
  state.activeProfileId = m.active_profile_id || null;
  // Refresh the open profile modal if it is showing the list view.
  if (!el.profileModal.classList.contains("hidden") && el.profileEditView.classList.contains("hidden")) {
    renderProfileListView();
  }
}

function onChannelList(m) {
  state.channels = m.channels || [];
  // Refresh the open channel modal if it is showing the list view.
  if (!el.channelModal.classList.contains("hidden") && el.channelNameWrap.classList.contains("hidden")) {
    renderChannelList();
  }
}

function onProfile(user) {
  if (!user) return;
  state.profiles[user.id] = user;
  if (user.id === state.me?.id) {
    state.me = user;
    state.activeProfileId = user.active_profile_id || state.activeProfileId;
    renderMe();
  }
  renderUsers(); renderChats(); renderHeader();
  if (state.messages[state.active]) renderMessages();
}

function onGroupMembers(m) {
  state.groupMembersCache[m.chat_id] = m.members || [];
  if (m.chat_id === state.active && !el.membersModal.classList.contains("hidden")) {
    renderGroupMembers(state.groupMembersCache[m.chat_id]);
  }
}

function onBlocked(m) {
  if (m.blocked) state.blocked.add(m.user_id);
  else state.blocked.delete(m.user_id);
  renderHeader(); renderBlockedUsers();
}

function onSystem(m) {
  if (m.chat_id === state.active) addSystemNode(m.text);
}
