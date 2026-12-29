// DOM event bindings and scroll controls.

import { el } from "./constants.js";
import { state, isNearBottom, scrollDown } from "./state.js";
import { send } from "./connection.js";
import { sendMessage, uploadFiles, sendTyping, clearReply, recordVoice, stopRecording } from "./composer.js";
import { openRoom } from "./render.js";
import { doLogout, doLogoutAll } from "./auth.js";
import { requestNotify } from "./notifications.js";
import { toggleTheme } from "./theme.js";
import {
  openProfile, saveProfile, openProfileAdd, openEditProfile, backToProfileList,
  switchProfile, deleteProfile, openDMModal, submitDM,
  renderPhotoPreview, uploadProfilePhoto, onPhotoInputChange, clearProfilePhoto,
  openGroupAdd, addGroupMemberInput, submitGroup,
  openSearchModal, submitSearch, openForward, submitForward,
  openPasswordModal, savePassword,
  openChannelModal, channelCreateStart, channelCreateSubmit, channelCreateCancel,
  openMembersModal,
} from "./modals.js";

export function initEvents() {
  el.sendBtn.onclick = sendMessage;
  el.msgInput.onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); sendMessage(); } };
  el.msgInput.oninput = sendTyping;
  el.attachBtn.onclick = () => el.fileInput.click();
  el.fileInput.onchange = (e) => { if (e.target.files.length) uploadFiles(e.target.files); e.target.value = ""; };
  el.replyCancel.onclick = clearReply;
  el.voiceBtn.onclick = () => { if (state.recording) stopRecording(); else recordVoice(); };
  el.searchBtn.onclick = openSearchModal;
  el.searchSubmit.onclick = submitSearch;
  el.searchInput.onkeydown = (e) => { if (e.key === "Enter") submitSearch(); };
  el.searchCancel.onclick = () => el.searchModal.classList.add("hidden");
  el.forwardSend.onclick = submitForward;
  el.forwardCancel.onclick = () => { el.forwardModal.classList.add("hidden"); state.forwardTarget = null; };
  el.pinnedUnpin.onclick = () => send({ type: "message-unpin", chat_id: state.active });
  el.pinBtn.onclick = () => {
    const r = state.chats[state.active]; if (!r) return;
    send({ type: "chat-flags", chat_id: state.active, pinned: !r.pinned });
  };
  el.muteBtn.onclick = () => {
    const r = state.chats[state.active]; if (!r) return;
    send({ type: "chat-flags", chat_id: state.active, muted: !r.muted });
  };

  el.loadOlder.onclick = () => {
    const before = state.nextBefore[state.active];
    if (!before || state.loadingHistory) return;
    state.loadingHistory = true;
    send({ type: "history", chat_id: state.active, before, limit: 50 });
  };

  el.editProfile.onclick = openProfile;
  el.profAddBtn.onclick = openProfileAdd;
  el.profileSave.onclick = saveProfile;
  el.photoBtn.onclick = uploadProfilePhoto;
  el.photoInput.onchange = onPhotoInputChange;
  el.photoClear.onclick = clearProfilePhoto;
  el.profileSwitch.onclick = switchProfile;
  el.profileDelete.onclick = deleteProfile;
  el.profBack.onclick = backToProfileList;
  el.profileCancel.onclick = () => el.profileModal.classList.add("hidden");
  el.themeBtn.onclick = toggleTheme;
  el.logoutBtn.onclick = doLogout;
  el.logoutAllBtn.onclick = doLogoutAll;
  el.passwordBtn.onclick = openPasswordModal;
  el.pwSave.onclick = savePassword;
  el.pwCancel.onclick = () => el.passwordModal.classList.add("hidden");
  el.blockBtn.onclick = () => {
    const r = state.chats[state.active];
    if (!r || r.type !== "dm") return;
    const u = state.profiles[r.other];
    if (!u || !u.username) return;
    const blocked = state.blocked.has(r.other);
    send({ type: blocked ? "unblock" : "block", username: u.username });
  };
  el.notifyBtn.onclick = () => {
    state.notifyMuted = !state.notifyMuted;
    el.notifyBtn.textContent = state.notifyMuted ? "🔕" : "🔔";
    if (!state.notifyMuted) requestNotify();
  };

  el.channelBtn.onclick = openChannelModal;
  el.addConv.onclick = openDMModal;
  el.channelCreateBtn.onclick = channelCreateStart;
  el.channelSubmit.onclick = channelCreateSubmit;
  el.channelCancel.onclick = () => { el.channelModal.classList.add("hidden"); channelCreateCancel(); };
  el.channelName.onkeydown = (e) => { if (e.key === "Enter") channelCreateSubmit(); };
  el.dmStart.onclick = submitDM;
  el.dmUser.onkeydown = (e) => { if (e.key === "Enter") submitDM(); };
  el.dmCancel.onclick = () => el.dmModal.classList.add("hidden");

  el.groupSubmit.onclick = submitGroup;
  el.groupMember.onkeydown = (e) => { if (e.key === "Enter") addGroupMemberInput(); };
  el.groupCancel.onclick = () => el.groupModal.classList.add("hidden");
  el.addMember.onclick = () => openGroupAdd();
  el.membersBtn.onclick = openMembersModal;
  el.membersCancel.onclick = () => el.membersModal.classList.add("hidden");
  el.leaveRoom.onclick = () => {
    const id = state.active;
    const r = state.chats[id];
    if (id !== "global" && r) {
      if (r.type === "channel") send({ type: "channel-unsubscribe", chat_id: id });
      else send({ type: "group-leave", chat_id: id });
      openRoom("global");
    }
  };

  el.openSide.onclick = () => el.app.classList.add("show-sidebar");
  el.closeSide.onclick = () => el.app.classList.remove("show-sidebar");
  el.lbClose.onclick = () => el.lightbox.classList.add("hidden");
  el.lightbox.onclick = (e) => { if (e.target === el.lightbox) el.lightbox.classList.add("hidden"); };
  el.messages.onscroll = () => {
    el.scrollBtn.classList.toggle("hidden", isNearBottom());
    if (el.messages.scrollTop < 40 && state.hasMore[state.active] && !state.loadingHistory) el.loadOlder.click();
  };
  el.scrollBtn.onclick = () => scrollDown(true);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") [el.profileModal, el.dmModal, el.groupModal, el.lightbox,
      el.searchModal, el.forwardModal, el.passwordModal, el.channelModal, el.membersModal].forEach((m) => m.classList.add("hidden"));
    if (e.key === "Escape" && !el.forwardModal.classList.contains("hidden")) state.forwardTarget = null;
  });
}
