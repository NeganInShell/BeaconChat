// Profile, direct-message and group management modals.

import { el, COLORS, AVATARS } from "./constants.js";
import { state, esc, timeOf, toast } from "./state.js";
import { send } from "./connection.js";
import { openDM, openRoom } from "./render.js";

let groupMode = "create";

export function openProfile() {
  const me = state.me; if (!me) return;
  state.selAvatar = me.avatar; state.selColor = me.color;
  el.profName.value = me.display_name || "";
  el.bioInput.value = me.bio || "";
  el.avGrid.innerHTML = "";
  AVATARS.forEach((a) => {
    const b = document.createElement("button"); b.textContent = a;
    if (a === state.selAvatar) b.classList.add("sel");
    b.onclick = () => { state.selAvatar = a; [...el.avGrid.children].forEach((c) => c.classList.remove("sel")); b.classList.add("sel"); };
    el.avGrid.appendChild(b);
  });
  el.colorGrid.innerHTML = "";
  COLORS.forEach((c) => {
    const b = document.createElement("button"); b.style.background = c;
    if (c === state.selColor) b.classList.add("sel");
    b.onclick = () => { state.selColor = c; [...el.colorGrid.children].forEach((x) => x.classList.remove("sel")); b.classList.add("sel"); };
    el.colorGrid.appendChild(b);
  });
  el.profileModal.classList.remove("hidden");
}

export function saveProfile() {
  send({ type: "profile-update", display_name: el.profName.value.trim(),
         bio: el.bioInput.value, avatar: state.selAvatar, color: state.selColor });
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
    li.innerHTML = `<span class="pi-name">${p.display_name || "؟"}: ${esc(m.text || (m.media ? "پیوست" : ""))}</span><span class="pi-check">${timeOf(m.created_at)}</span>`;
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

export function submitForward() {
  const target = state.forwardTarget;
  if (!target) { toast("گفتگو را انتخاب کن"); return; }
  send({ type: "message", chat_id: target,
         text: el.forwardText.value.trim() || "",
         forward_from: state.forwardMsg?.id || null });
  el.forwardModal.classList.add("hidden");
  state.forwardTarget = null;
}
