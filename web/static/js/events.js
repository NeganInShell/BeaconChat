// DOM event bindings and scroll controls.

import { el } from "./constants.js";
import { state, isNearBottom, scrollDown } from "./state.js";
import { send } from "./connection.js";
import { sendMessage, uploadFiles, sendTyping, clearReply, recordVoice, stopRecording } from "./composer.js";
import { openRoom } from "./render.js";
import { doLogout } from "./auth.js";
import { requestNotify } from "./notifications.js";
import {
  openProfile, saveProfile, openDMModal, submitDM,
  openGroupAdd, addGroupMemberInput, submitGroup,
  openSearchModal, submitSearch, openForward, submitForward,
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
  el.profileSave.onclick = saveProfile;
  el.profileCancel.onclick = () => el.profileModal.classList.add("hidden");
  el.logoutBtn.onclick = doLogout;
  el.notifyBtn.onclick = () => {
    state.notifyMuted = !state.notifyMuted;
    el.notifyBtn.textContent = state.notifyMuted ? "🔕" : "🔔";
    if (!state.notifyMuted) requestNotify();
  };

  el.addConv.onclick = openDMModal;
  el.dmStart.onclick = submitDM;
  el.dmUser.onkeydown = (e) => { if (e.key === "Enter") submitDM(); };
  el.dmCancel.onclick = () => el.dmModal.classList.add("hidden");

  el.groupSubmit.onclick = submitGroup;
  el.groupMember.onkeydown = (e) => { if (e.key === "Enter") addGroupMemberInput(); };
  el.groupCancel.onclick = () => el.groupModal.classList.add("hidden");
  el.addMember.onclick = () => openGroupAdd();
  el.leaveRoom.onclick = () => {
    const id = state.active;
    if (id !== "global") { send({ type: "group-leave", chat_id: id }); openRoom("global"); }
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
      el.searchModal, el.forwardModal].forEach((m) => m.classList.add("hidden"));
    if (e.key === "Escape" && !el.forwardModal.classList.contains("hidden")) state.forwardTarget = null;
  });
}
