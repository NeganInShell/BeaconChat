// Profile, direct-message and group management modals.

import { el, COLORS, AVATARS } from "./constants.js";
import { state, esc, timeOf, toPersianNum, toast, renderAvatar } from "./state.js";
import { send } from "./connection.js";
import * as api from "./api.js";
import { uploadFile } from "./api.js";
import { openDM, openRoom } from "./render.js";
import { decryptPayload, encryptForChat } from "./crypto.js";

let groupMode = "create";

let profileAddMode = false;
let editingProfileId = null;
let deleteArmed = false;

function renderAvatarGrid() {
  el.avGrid.innerHTML = "";
  AVATARS.forEach((a) => {
    const b = document.createElement("button"); b.textContent = a;
    if (a === state.selAvatar) b.classList.add("sel");
    b.onclick = () => { state.selAvatar = a; [...el.avGrid.children].forEach((c) => c.classList.remove("sel")); b.classList.add("sel"); };
    el.avGrid.appendChild(b);
  });
}

function renderColorGrid() {
  el.colorGrid.innerHTML = "";
  COLORS.forEach((c) => {
    const b = document.createElement("button"); b.style.background = c;
    if (c === state.selColor) b.classList.add("sel");
    b.onclick = () => { state.selColor = c; [...el.colorGrid.children].forEach((x) => x.classList.remove("sel")); b.classList.add("sel"); };
    el.colorGrid.appendChild(b);
  });
}

function renderProfileList() {
  const list = el.profileList; list.innerHTML = "";
  const profiles = state.myProfiles || [];
  profiles.forEach((p) => {
    const li = document.createElement("li");
    li.className = "pick-item" + (p.id === state.activeProfileId ? " sel" : "");
    const av = document.createElement("div"); av.className = "pi-avatar";
    renderAvatar(av, p);
    const meta = document.createElement("span"); meta.className = "pi-name";
    meta.textContent = p.display_name || "؟";
    const check = document.createElement("span"); check.className = "pi-check";
    check.textContent = p.id === state.activeProfileId ? "فعال" : "✎";
    li.append(av, meta, check);
    li.onclick = () => openEditProfile(p.id);
    list.appendChild(li);
  });
  el.profAddBtn.disabled = profiles.length >= 10;
}

export function renderPhotoPreview() {
  const url = state.selPhotoUrl || "";
  renderAvatar(el.photoPreview, url ? { photo_url: url } : { avatar: state.selAvatar }, "📷");
}

export function uploadProfilePhoto() { el.photoInput.click(); }

export async function onPhotoInputChange(e) {
  const file = e.target.files && e.target.files[0];
  e.target.value = "";
  if (!file) return;
  if (!file.type.startsWith("image/")) { toast("فقط تصویر مجاز است"); return; }
  try {
    const data = await uploadFile(file);
    if (data && data.url) {
      state.selPhotoUrl = data.url;
      renderPhotoPreview();
      // Persist immediately for existing profiles so refresh doesn't lose it.
      if (!profileAddMode && editingProfileId) {
        send({ type: "profile-update", profile_id: editingProfileId, photo_url: state.selPhotoUrl });
        toast("عکس پروفایل ذخیره شد ✅");
      } else {
        toast("عکس آپلود شد؛ دکمه ذخیره را بزنید");
      }
    } else {
      toast("آپلود عکس نشد");
    }
  } catch (err) {
    toast(err.message || "آپلود عکس نشد");
  }
}

export function clearProfilePhoto() {
  if (!state.selPhotoUrl) { toast("عکسی برای حذف نیست"); return; }
  state.selPhotoUrl = "";
  renderPhotoPreview();
  if (!profileAddMode && editingProfileId) {
    send({ type: "profile-update", profile_id: editingProfileId, photo_url: "" });
    toast("عکس پروفایل حذف شد");
  }
}

export function openProfile() {
  const me = state.me; if (!me) return;
  profileAddMode = false; editingProfileId = null; deleteArmed = false;
  renderProfileList();
  el.profTitle.textContent = "پروفایل من";
  el.profileEditView.classList.add("hidden");
  el.profileListView.classList.remove("hidden");
  el.profileModal.classList.remove("hidden");
}

export function openProfileAdd() {
  if ((state.myProfiles || []).length >= 10) { toast("حداکثر ۱۰ پروفایل مجاز است"); return; }
  profileAddMode = true; editingProfileId = null; deleteArmed = false;
  el.profTitle.textContent = "پروفایل جدید";
  el.profName.value = ""; el.bioInput.value = "";
  state.selAvatar = "🦊"; state.selColor = "#7c5cff"; state.selPhotoUrl = "";
  renderPhotoPreview();
  renderAvatarGrid(); renderColorGrid();
  el.profileSave.textContent = "افزودن پروفایل";
  el.profileSwitch.classList.add("hidden");
  el.profileDelete.classList.add("hidden");
  el.profileDelete.textContent = "حذف";
  el.profileListView.classList.add("hidden");
  el.profileEditView.classList.remove("hidden");
  el.profName.focus();
}

export function openEditProfile(profileId) {
  const p = (state.myProfiles || []).find((x) => x.id === profileId);
  if (!p) return;
  profileAddMode = false; editingProfileId = profileId; deleteArmed = false;
  el.profTitle.textContent = "ویرایش پروفایل";
  el.profName.value = p.display_name || ""; el.bioInput.value = p.bio || "";
  state.selAvatar = p.avatar; state.selColor = p.color; state.selPhotoUrl = p.photo_url || "";
  renderPhotoPreview();
  renderAvatarGrid(); renderColorGrid();
  el.profileSave.textContent = "ذخیره";
  el.profileSwitch.classList.toggle("hidden", p.id === state.activeProfileId);
  el.profileDelete.classList.toggle("hidden", (state.myProfiles || []).length <= 1);
  el.profileDelete.textContent = "حذف";
  el.profileListView.classList.add("hidden");
  el.profileEditView.classList.remove("hidden");
  el.profName.focus();
}

export function renderProfileListView() {
  renderProfileList();
}

export function backToProfileList() {
  renderProfileList();
  el.profileEditView.classList.add("hidden");
  el.profileListView.classList.remove("hidden");
}

export function saveProfile() {
  const name = el.profName.value.trim();
  if (!name) { toast("نام نمایش را وارد کن"); return; }
  const payload = { display_name: name, bio: el.bioInput.value, avatar: state.selAvatar, color: state.selColor, photo_url: state.selPhotoUrl };
  if (profileAddMode) {
    send({ type: "profile-add", ...payload });
  } else {
    send({ type: "profile-update", profile_id: editingProfileId, ...payload });
  }
  el.profileModal.classList.add("hidden");
}

export function switchProfile() {
  if (!editingProfileId || editingProfileId === state.activeProfileId) return;
  send({ type: "profile-switch", profile_id: editingProfileId });
  el.profileModal.classList.add("hidden");
}

export function deleteProfile() {
  if (!editingProfileId) return;
  if (!deleteArmed) {
    deleteArmed = true;
    el.profileDelete.textContent = "تأیید حذف؟";
    setTimeout(() => { deleteArmed = false; el.profileDelete.textContent = "حذف"; }, 3000);
    return;
  }
  deleteArmed = false;
  el.profileDelete.textContent = "حذف";
  send({ type: "profile-delete", profile_id: editingProfileId });
  el.profileModal.classList.add("hidden");
}

export function openDMModal() {
  el.dmUser.value = ""; el.dmModal.classList.remove("hidden"); el.dmUser.focus();
}

export function submitDM() {
  const name = el.dmUser.value.trim().toLowerCase();
  if (!name) return;
  openDM(name);
  el.dmModal.classList.add("hidden");
}

function renderSelectedMembers() {
  el.groupSelList.innerHTML = "";
  state.groupMembers.forEach((name) => {
    const li = document.createElement("li"); li.className = "pick-item";
    li.innerHTML = `<span class="pi-name">@${esc(name)}</span><span class="pi-check">✕</span>`;
    li.onclick = () => { state.groupMembers.delete(name); renderSelectedMembers(); };
    el.groupSelList.appendChild(li);
  });
}

export function openGroupModal() {
  groupMode = "create";
  state.groupMembers = new Set();
  el.groupTitle.textContent = "گروه جدید";
  el.groupNameWrap.classList.remove("hidden"); el.groupName.value = "";
  el.groupMember.placeholder = "نام کاربری عضو را وارد کن";
  el.groupSubmit.textContent = "ساختن گروه";
  renderSelectedMembers();
  el.groupModal.classList.remove("hidden");
}

export function openGroupAdd() {
  const r = state.chats[state.active]; if (!r || r.role !== "owner") return;
  groupMode = "add";
  state.groupMembers = new Set();
  el.groupTitle.textContent = "افزودن عضو";
  el.groupNameWrap.classList.add("hidden");
  el.groupMember.placeholder = "نام کاربری عضو جدید";
  el.groupSubmit.textContent = "افزودن";
  renderSelectedMembers();
  el.groupModal.classList.remove("hidden");
}

export function addGroupMemberInput() {
  const name = el.groupMember.value.trim().toLowerCase();
  if (!name) return;
  el.groupMember.value = "";
  if (groupMode === "add") {
    send({ type: "group-add", chat_id: state.active, username: name });
    el.groupModal.classList.add("hidden");
  } else if (!state.groupMembers.has(name)) {
    state.groupMembers.add(name);
    renderSelectedMembers();
  }
}

export function submitGroup() {
  if (groupMode === "add") { addGroupMemberInput(); return; }
  send({ type: "group-create", name: el.groupName.value.trim() || "گروه", members: [...state.groupMembers] });
  el.groupModal.classList.add("hidden");
}

// ---- password modal ----

export function openPasswordModal() {
  el.pwCurrent.value = ""; el.pwNew.value = ""; el.pwConfirm.value = "";
  el.passwordModal.classList.remove("hidden");
  el.pwCurrent.focus();
}

export async function savePassword() {
  const current = el.pwCurrent.value;
  const newPassword = el.pwNew.value;
  const confirm = el.pwConfirm.value;
  if (!current) { toast("رمز فعلی را وارد کن"); return; }
  if (newPassword.length < 8) { toast("رمز جدید باید حداقل ۸ کاراکتر باشد"); return; }
  if (newPassword !== confirm) { toast("تکرار رمز جدید با رمز جدید مطابقت ندارد"); return; }
  try {
    await api.changePassword(current, newPassword);
    el.passwordModal.classList.add("hidden");
    toast("رمز تغییر کرد ✅");
  } catch (err) {
    toast(err.message);
  }
}

// ---- search modal ----

export function openSearchModal() {
  el.searchInput.value = "";
  el.searchResults.innerHTML = "";
  el.searchModal.classList.remove("hidden");
  el.searchInput.focus();
}

export async function submitSearch() {
  const query = el.searchInput.value.trim();
  if (!query) return;
  el.searchResults.innerHTML = "";
  el.searchResults.innerHTML = '<li class="pick-item">جستجو در حال اجرا...</li>';
  send({ type: "search", chat_id: state.active, query, limit: 20 });
}

export function renderSearchResults(messages) {
  const list = el.searchResults;
  list.innerHTML = "";
  if (!messages.length) { list.innerHTML = '<li class="pick-item">چیزی پیدا نشد</li>'; return; }
  messages.forEach((m) => {
    const li = document.createElement("li"); li.className = "pick-item";
    const p = state.profiles[m.sender] || {};
    li.innerHTML = `<span class="pi-name">${esc(p.display_name || "؟")}: ${esc(m.text || (m.media ? "پیوست" : ""))}</span><span class="pi-check">${timeOf(m.created_at)}</span>`;
    li.onclick = () => {
      el.searchModal.classList.add("hidden");
      openRoom(m.chat_id);
      el.messages.querySelector(`[data-id="${m.id}"]`)?.scrollIntoView({ block: "center" });
    };
    list.appendChild(li);
  });
}

// ---- forward modal ----

export function openForward(m) {
  state.forwardMsg = m;
  const chats = Object.values(state.chats).filter((c) => c.id !== state.active);
  if (!chats.length) { toast("گفتگویی برای فوروارد نیست"); return; }
  el.forwardChatList.innerHTML = "";
  chats.forEach((c) => {
    const li = document.createElement("li"); li.className = "pick-item";
    let label = c.name || "پارتی چت";
    if (c.type === "dm") {
      const o = state.profiles[c.other];
      label = o ? o.display_name : "گفتگو";
    }
    li.innerHTML = `<span class="pi-name">${esc(label)}</span><span class="pi-check">↪</span>`;
    li.onclick = () => {
      state.forwardTarget = c.id;
      [...el.forwardChatList.children].forEach((x) => x.classList.remove("sel"));
      li.classList.add("sel");
    };
    el.forwardChatList.appendChild(li);
  });
  el.forwardText.value = "";
  el.forwardModal.classList.remove("hidden");
}

export async function submitForward() {
  const target = state.forwardTarget;
  if (!target) { toast("گفتگو را انتخاب کن"); return; }
  const fwd = state.forwardMsg;
  const caption = el.forwardText.value.trim();
  const forward_from = fwd?.id || null;
  const chat = state.chats[target];
  const isPrivate = chat && (chat.type === "dm" || chat.type === "group");
  let payload = { text: caption || fwd?.text || "" , media: fwd?.media || null };
  if (fwd?.encrypted) {
    const dec = await decryptPayload(fwd.encrypted);
    if (!dec) { toast("نمی‌توانی پیام رمزنگاری‌شده را رمزگشایی کنی"); return; }
    payload = { text: caption || dec.text || "", media: dec.media || null, poll: dec.poll || null };
  }
  if (isPrivate) {
    const env = await encryptForChat(chat, payload);
    if (!env) { toast("فوروارد نشد: رمزنگاری ممکن نیست"); return; }
    send({ type: "message", chat_id: target, encrypted: env, forward_from });
    el.forwardModal.classList.add("hidden");
    state.forwardTarget = null;
    return;
  }
  send({ type: "message", chat_id: target, text: payload.text || "", media: payload.media || undefined, forward_from });
  el.forwardModal.classList.add("hidden");
  state.forwardTarget = null;
}

// ---- channel modal ----

let channelCreateMode = false;

export function openChannelModal() {
  channelCreateMode = false;
  el.channelTitle.textContent = "کانال‌ها";
  el.channelNameWrap.classList.add("hidden");
  el.channelSubmit.classList.add("hidden");
  el.channelCreateBtn.classList.remove("hidden");
  renderChannelList();
  send({ type: "channel-list" });
  el.channelModal.classList.remove("hidden");
}

export function renderChannelList() {
  const list = el.channelList; list.innerHTML = "";
  const channels = state.channels || [];
  if (!channels.length) {
    list.innerHTML = '<li class="pick-item">هنوز کانالی ساخته نشده</li>';
    return;
  }
  channels.forEach((c) => {
    const li = document.createElement("li"); li.className = "pick-item";
    const meta = document.createElement("div"); meta.className = "pi-name";
    meta.innerHTML = `<span>📢 ${esc(c.name)}</span><span class="pi-sub">${toPersianNum(c.followers)} دنبال‌کننده</span>`;
    const btn = document.createElement("button"); btn.className = "channel-item-btn";
    btn.textContent = c.subscribed ? "ترک" : "دنبال کردن";
    btn.onclick = (e) => { e.stopPropagation(); toggleChannel(c); };
    li.append(meta, btn);
    li.onclick = () => { if (c.subscribed) { el.channelModal.classList.add("hidden"); openRoom(c.id); } };
    list.appendChild(li);
  });
}

export function toggleChannel(c) {
  send({ type: c.subscribed ? "channel-unsubscribe" : "channel-subscribe", chat_id: c.id });
}

export function channelCreateStart() {
  channelCreateMode = true;
  el.channelTitle.textContent = "ساخت کانال";
  el.channelNameWrap.classList.remove("hidden");
  el.channelName.value = "";
  el.channelSubmit.classList.remove("hidden");
  el.channelCreateBtn.classList.add("hidden");
  renderChannelList();
  el.channelName.focus();
}

export function channelCreateSubmit() {
  const name = el.channelName.value.trim();
  if (!name) { toast("نام کانال را وارد کن"); return; }
  send({ type: "channel-create", name });
  el.channelModal.classList.add("hidden");
}

export function channelCreateCancel() {
  channelCreateMode = false;
  el.channelNameWrap.classList.add("hidden");
  el.channelSubmit.classList.add("hidden");
  el.channelCreateBtn.classList.remove("hidden");
  el.channelTitle.textContent = "کانال‌ها";
  renderChannelList();
  el.channelName.value = "";
}

// ---- group members modal ----

export function openMembersModal() {
  const r = state.chats[state.active];
  if (!r || r.type !== "group") return;
  renderGroupMembers(state.groupMembersCache[state.active] || []);
  el.membersModal.classList.remove("hidden");
  send({ type: "group-members", chat_id: state.active });
}

export function renderGroupMembers(members) {
  const list = el.membersList; list.innerHTML = "";
  const r = state.chats[state.active];
  const myRole = r?.role;
  if (!members.length) { list.innerHTML = '<li class="pick-item">هنوز عضوی نیست</li>'; return; }
  members.forEach((m) => {
    const li = document.createElement("li"); li.className = "pick-item";
    const av = document.createElement("div"); av.className = "c-avatar";
    av.style.background = (m.color || "#7c5cff") + "22";
    renderAvatar(av, m);
    const meta = document.createElement("div"); meta.className = "pi-name";
    const nm = document.createElement("span"); nm.textContent = m.display_name || "؟";
    const sub = document.createElement("span"); sub.className = "pi-sub";
    const roleLabel = m.role === "owner" ? "مالک" : m.role === "admin" ? "ادمین" : "عضو";
    sub.textContent = `@${m.username || "؟"} · ${roleLabel}`;
    meta.append(nm, sub);
    li.append(av, meta);
    if (myRole === "owner" && m.role !== "owner" && m.user_id !== state.me?.id) {
      const btn = document.createElement("button"); btn.className = "channel-item-btn";
      btn.textContent = m.role === "admin" ? "حذف ادمین" : "ادمین کن";
      btn.title = m.role === "admin" ? "حذف ادمین" : "افزودن به ادمین‌ها";
      btn.onclick = (e) => { e.stopPropagation(); toggleMemberAdmin(m); };
      li.appendChild(btn);
    }
    list.appendChild(li);
  });
}

function toggleMemberAdmin(m) {
  const makeAdmin = m.role !== "admin";
  send({ type: makeAdmin ? "group-grant-admin" : "group-revoke-admin", chat_id: state.active, username: m.username });
  // Refresh the member list after the change propagates.
  send({ type: "group-members", chat_id: state.active });
}

// ---- global search (across all chats) ----

export function onGlobalSearchInput(raw) {
  const query = (raw || "").trim();
  if (!query) { hideGlobalSearchResults(); return; }
  send({ type: "search", chat_id: "global", query, limit: 20 });
}

export function hideGlobalSearchResults() {
  el.globalSearchResults.classList.add("hidden");
  el.globalSearchResults.innerHTML = "";
}

export function renderGlobalResults(messages) {
  const box = el.globalSearchResults;
  box.innerHTML = "";
  if (!messages.length) {
    box.innerHTML = '<div class="gsr-item">چیزی پیدا نشد</div>';
    box.classList.remove("hidden");
    return;
  }
  messages.forEach((m) => {
    const chat = state.chats[m.chat_id];
    const chatName = chat ? (chat.type === "dm" ? (state.profiles[chat.other]?.display_name || "گفتگو") : (chat.name || "پارتی چت")) : "گفتگو";
    const li = document.createElement("div"); li.className = "gsr-item";
    const chatEl = document.createElement("div"); chatEl.className = "gsr-chat";
    chatEl.textContent = chatName;
    const textEl = document.createElement("div"); textEl.className = "gsr-text";
    textEl.textContent = (m.text || (m.media ? "📎 پیوست" : "")).slice(0, 90);
    const timeEl = document.createElement("div"); timeEl.className = "gsr-time";
    timeEl.textContent = timeOf(m.created_at);
    li.append(chatEl, textEl, timeEl);
    li.onclick = () => {
      hideGlobalSearchResults();
      el.globalSearch.value = "";
      state.pendingHighlight = m.id;
      openRoom(m.chat_id);
    };
    box.appendChild(li);
  });
  box.classList.remove("hidden");
}

// ---- poll modal ----
function makeOptionRow() {
  const row = document.createElement("div"); row.className = "poll-option-row";
  const input = document.createElement("input");
  input.className = "poll-option-input";
  input.maxLength = 150;
  input.autocomplete = "off";
  const rm = document.createElement("button");
  rm.className = "poll-option-remove";
  rm.textContent = "✕";
  rm.title = "حذف گزینه";
  rm.onclick = () => row.remove();
  row.append(input, rm);
  return row;
}

export function openPollModal() {
  if (!state.active || !state.chats[state.active]) return;
  el.pollQuestion.value = "";
  el.pollOptions.innerHTML = "";
  el.pollOptions.append(makeOptionRow(), makeOptionRow());
  el.pollOptions.querySelectorAll(".poll-option-input").forEach((i, idx) => { i.placeholder = `گزینه ${idx + 1}`; });
  el.pollOptions.querySelectorAll(".poll-option-remove").forEach((b) => b.remove());
  el.pollModal.classList.remove("hidden");
  el.pollQuestion.focus();
}

export function addPollOption() {
  if (el.pollOptions.children.length >= 10) { toast("حداکثر ۱۰ گزینه"); return; }
  el.pollOptions.appendChild(makeOptionRow());
  const last = el.pollOptions.querySelectorAll(".poll-option-input").item(-1);
  last?.focus();
}

export async function submitPoll() {
  const question = el.pollQuestion.value.trim();
  const options = [...el.pollOptions.querySelectorAll(".poll-option-input")].map((i) => i.value.trim()).filter(Boolean);
  if (!question) { toast("سوال نظرسنجی را بنویسید"); return; }
  if (options.length < 2) { toast("حداقل دو گزینه لازم است"); return; }
  const chat = state.chats[state.active];
  const isPrivate = chat && (chat.type === "dm" || chat.type === "group");
  if (isPrivate) {
    const text = `📊 نظرسنجی: ${question}\n` + options.map((o, i) => `${i + 1}. ${o}`).join("\n");
    const env = await encryptForChat(chat, { text, poll: { question, options } });
    if (!env) { toast("ارسال نظرسنجی نشد: رمزنگاری ممکن نیست"); return; }
    send({ type: "message", chat_id: state.active, encrypted: env });
    el.pollModal.classList.add("hidden");
    return;
  }
  send({ type: "poll", chat_id: state.active, question, options });
  el.pollModal.classList.add("hidden");
}

// ---- sticker modal ----
export const STICKERS = ["😀","😂","😍","🥰","😎","🤔","😴","😡","🥳","😢","😭","👍","👎","🙏","👏","🔥","❤️","💔","⭐","🎉","🎈","🌹","☕","🍕","🍔","🚀","💡","👀","🤝","✌️"];

export function openStickerModal() {
  if (!state.active || !state.chats[state.active]) return;
  const grid = el.stickerGrid;
  grid.innerHTML = "";
  STICKERS.forEach((emoji) => {
    const b = document.createElement("button");
    b.className = "sticker-btn";
    b.textContent = emoji;
    b.title = emoji;
    b.onclick = async () => {
      const chat = state.chats[state.active];
      const isPrivate = chat && (chat.type === "dm" || chat.type === "group");
      const media = { kind: "sticker", emoji };
      if (isPrivate) {
        const env = await encryptForChat(chat, { text: "", media });
        if (!env) { toast("ارسال استیکر نشد: رمزنگاری ممکن نیست"); return; }
        send({ type: "message", chat_id: state.active, encrypted: env });
      } else {
        send({ type: "message", chat_id: state.active, text: "", media });
      }
      el.stickerModal.classList.add("hidden");
    };
    grid.appendChild(b);
  });
  el.stickerModal.classList.remove("hidden");
}

// ---- stories ----
function remainingTimeLabel(expiresAt) {
  const diff = Math.max(0, Math.floor(expiresAt - Date.now() / 1000));
  const h = Math.floor(diff / 3600), m = Math.floor((diff % 3600) / 60);
  if (h > 0) return `${toPersianNum(h)} ساعت ${toPersianNum(m)} دقیقه باقی`;
  return `${toPersianNum(m)} دقیقه باقی`;
}

export async function openStoryViewer(story) {
  if (!story) return;
  renderAvatar(el.storyAvatar, story, "👤");
  el.storyName.textContent = story.user_id === state.me?.id ? "شما" : story.display_name;
  el.storyTime.textContent = remainingTimeLabel(story.expires_at);
  el.storyBody.innerHTML = "";
  let content = { text: story.text || "", media: story.media || null };
  if (story.encrypted) {
    const loading = document.createElement("div"); loading.className = "story-text"; loading.textContent = "🔒 در حال رمزگشایی...";
    el.storyBody.appendChild(loading);
    try {
      const { decryptPayload, decryptFileBlob } = await import("./crypto.js");
      const payload = await decryptPayload(story.encrypted);
      if (!payload) { loading.textContent = "🔒 این استوری برای شما قابل خواندن نیست"; content = null; }
      else { content = { text: payload.text || "", media: payload.media || null }; loading.remove(); }
    } catch {
      el.storyBody.innerHTML = '<div class="story-text">رمزگشایی استوری ناموفق بود</div>';
      content = null;
    }
  }
  if (content) {
    if (content.media && content.media.kind === "image") {
      const img = document.createElement("img");
      img.alt = content.media.name || "story";
      img.className = "story-image";
      if (content.media.enc) {
        try {
          const { decryptFileBlob } = await import("./crypto.js");
          const blob = await decryptFileBlob(content.media.url, content.media.enc);
          img.src = URL.createObjectURL(blob);
        } catch { img.alt = "رمزگشایی تصویر ناموفق بود"; }
      } else {
        img.src = content.media.url || "";
      }
      el.storyBody.appendChild(img);
      if (content.text) {
        const t = document.createElement("div"); t.className = "story-text"; t.textContent = content.text;
        el.storyBody.appendChild(t);
      }
    } else {
      const t = document.createElement("div"); t.className = "story-text"; t.textContent = content.text || "";
      el.storyBody.appendChild(t);
    }
  }
  el.storyFooter.innerHTML = "";
  if (story.user_id === state.me?.id) {
    const del = document.createElement("button");
    del.className = "btn-ghost story-delete";
    del.textContent = "حذف استوری";
    del.onclick = () => { send({ type: "story-delete", id: story.id }); el.storyViewer.classList.add("hidden"); };
    el.storyFooter.appendChild(del);
  } else {
    const wrap = document.createElement("div");
    wrap.className = "story-reply-wrap";
    const input = document.createElement("input");
    input.className = "story-reply-input";
    input.placeholder = "پاسخ به استوری...";
    input.maxLength = 500;
    const btn = document.createElement("button");
    btn.className = "btn-primary story-reply-btn";
    btn.textContent = "ارسال";
    const submit = async () => {
      const text = input.value.trim();
      if (!text) { toast("متن پاسخ را بنویسید"); return; }
      const owner = state.profiles[story.user_id];
      if (!owner?.public_key) { toast("پاسخ رمزنگاری‌شده ممکن نیست: کلید کاربر آماده نیست"); return; }
      const { encryptPayload } = await import("./crypto.js");
      const env = await encryptPayload({ text: `↩️ پاسخ به استوری: ${text}` }, [
        { id: story.user_id, public_key: owner.public_key },
        { id: state.me?.id, public_key: (await (await import("./crypto.js")).ensureKey()).pub },
      ]);
      if (!env) { toast("رمزنگاری پاسخ ناموفق بود"); return; }
      send({ type: "story-reply", id: story.id, encrypted: env });
      input.value = "";
      toast("پاسخ ارسال شد");
    };
    btn.onclick = submit;
    input.onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); submit(); } };
    wrap.append(input, btn);
    el.storyFooter.appendChild(wrap);
  }
  el.storyViewer.classList.remove("hidden");
}

export function closeStoryViewer() {
  el.storyViewer.classList.add("hidden");
}

export function openStoryAddModal() {
  el.storyText.value = "";
  el.storyFile.value = "";
  el.storyAddModal.classList.remove("hidden");
  el.storyText.focus();
}

export async function submitStory() {
  const text = el.storyText.value.trim();
  const file = el.storyFile.files?.[0] || null;
  if (!text && !file) { toast("متن یا تصویر استوری را وارد کنید"); return; }
  el.storySubmit.disabled = true;
  try {
    const { ensureKey, encryptPayload, encryptFileForChat } = await import("./crypto.js");
    const { pub } = await ensureKey();
    const recipients = Object.values(state.profiles || {})
      .filter((p) => p && p.id && p.public_key)
      .map((p) => ({ id: p.id, public_key: p.public_key }));
    if (!recipients.some((r) => r.id === state.me?.id)) recipients.push({ id: state.me?.id, public_key: pub });
    if (recipients.length < 1) { toast("کلید رمزنگاری پیدا نشد"); return; }
    const missing = Object.values(state.profiles || {}).filter((p) => p && p.id && !p.public_key);
    if (missing.length) {
      toast("برخی کاربران کلید رمزنگاری ندارند؛ استوری برای همه قابل خواندن نخواهد بود");
    }
    let media = null;
    if (file) {
      const encFile = await (async () => {
        const fileKey = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt","decrypt"]);
        const nonce = crypto.getRandomValues(new Uint8Array(12));
        const data = new Uint8Array(await file.arrayBuffer());
        const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, fileKey, data);
        const rawKey = await crypto.subtle.exportKey("raw", fileKey);
        return { blob: new Blob([cipher], { type: "application/octet-stream" }), meta: { enc:1, alg:"A256GCM", nonce:btoa(String.fromCharCode(...nonce)), key:btoa(String.fromCharCode(...new Uint8Array(rawKey))), name:file.name, size:file.size, mime:file.type||"application/octet-stream" } };
      })();
      const res = await uploadFile(new File([encFile.blob], "encrypted.bin", { type: "application/octet-stream" }));
      media = { kind: "image", url: res.url, name: file.name, size: file.size, mime: file.type || "application/octet-stream", enc: encFile.meta };
    }
    const env = await encryptPayload({ text, media }, recipients);
    if (!env) { toast("رمزنگاری استوری ناموفق بود"); return; }
    send({ type: "story-create", encrypted: env });
    el.storyAddModal.classList.add("hidden");
  } catch (err) {
    toast(err.message || "خطا");
  } finally {
    el.storySubmit.disabled = false;
  }
}
