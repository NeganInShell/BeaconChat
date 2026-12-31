// DOM event bindings and scroll controls.

import { el } from "./constants.js";
import { state, isNearBottom, scrollDown } from "./state.js";
import { send } from "./connection.js";
import { sendMessage, uploadFiles, sendTyping, clearReply, recordVoice, stopRecording } from "./composer.js";
import { toast } from "./state.js";
import { openRoom, showPage, closeChatView } from "./render.js";
import { openSettingsModal } from "./settings.js";
import { onGlobalSearchInput, hideGlobalSearchResults } from "./modals.js";
import { doLogout, doLogoutAll } from "./auth.js";
import { requestNotify, setNotifyMuted, loadNotifyPref } from "./notifications.js";
import { toggleTheme } from "./theme.js";
import { getLang, setLang, t } from "./i18n.js";
import { getPWAStatus, installPWA } from "./pwa.js";
import {
  openProfile, saveProfile, openProfileAdd, openEditProfile, backToProfileList,
  switchProfile, deleteProfile, openDMModal, submitDM,
  renderPhotoPreview, uploadProfilePhoto, onPhotoInputChange, clearProfilePhoto,
  openGroupAdd, addGroupMemberInput, submitGroup,
  openSearchModal, submitSearch, openForward, submitForward,
  openPasswordModal, savePassword,
  openChannelModal, channelCreateStart, channelCreateSubmit, channelCreateCancel,
  openMembersModal, openPollModal, addPollOption, submitPoll, openStickerModal,
  closeStoryViewer, openStoryAddModal, submitStory,
} from "./modals.js";
import { initCallBindings } from "./call.js";

async function sendLocation() {
  if (!state.active || !state.chats[state.active]) return;
  if (!navigator.geolocation) { toast("موقعیت در این مرورگر پشتیبانی نمی‌شود"); return; }
  el.locationBtn.disabled = true;
  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      el.locationBtn.disabled = false;
      const chat = state.chats[state.active];
      const media = { kind: "location", lat: pos.coords.latitude, lng: pos.coords.longitude };
      const isPrivate = chat && (chat.type === "dm" || chat.type === "group");
      if (isPrivate) {
        const { encryptForChat } = await import("./crypto.js");
        const env = await encryptForChat(chat, { text: "", media });
        if (!env) { toast("ارسال موقعیت نشد: رمزنگاری ممکن نیست"); return; }
        send({ type: "message", chat_id: state.active, encrypted: env });
        return;
      }
      send({ type: "message", chat_id: state.active, text: "", media });
    },
    (err) => {
      el.locationBtn.disabled = false;
      toast(err.code === 1 ? "دسترسی به موقعیت رد شد" : "موقعیت دریافت نشد");
    },
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
  );
}

export function initEvents() {
  initCallBindings();
  el.sendBtn.onclick = sendMessage;
  el.msgInput.onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); sendMessage(); } };
  el.msgInput.oninput = sendTyping;
  el.attachBtn.onclick = () => el.fileInput.click();
  el.pollBtn.onclick = openPollModal;
  el.pollAddOption.onclick = addPollOption;
  el.pollSubmit.onclick = submitPoll;
  el.pollCancel.onclick = () => el.pollModal.classList.add("hidden");
  el.pollQuestion.onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); el.pollAddOption.click(); } };
  el.stickerBtn.onclick = openStickerModal;
  el.locationBtn.onclick = sendLocation;
  el.stickerCancel.onclick = () => el.stickerModal.classList.add("hidden");
  el.storyClose.onclick = closeStoryViewer;
  el.storyViewer.onclick = (e) => { if (e.target === el.storyViewer) closeStoryViewer(); };
  el.storySubmit.onclick = submitStory;
  el.storyCancel.onclick = () => el.storyAddModal.classList.add("hidden");
  el.fileInput.onchange = (e) => { if (e.target.files.length) uploadFiles(e.target.files); e.target.value = ""; };
  el.replyCancel.onclick = clearReply;
  el.voiceBtn.onclick = () => { if (state.recording) stopRecording(); else recordVoice(); };
  el.searchBtn.onclick = openSearchModal;
  el.searchSubmit.onclick = submitSearch;
  el.searchInput.onkeydown = (e) => { if (e.key === "Enter") submitSearch(); };
  el.searchCancel.onclick = () => el.searchModal.classList.add("hidden");

  let globalSearchTimer = null;
  el.globalSearch.addEventListener("input", () => {
    clearTimeout(globalSearchTimer);
    globalSearchTimer = setTimeout(() => onGlobalSearchInput(el.globalSearch.value), 320);
  });
  el.globalSearch.addEventListener("keydown", (e) => { if (e.key === "Escape") hideGlobalSearchResults(); });
  el.globalSearch.addEventListener("focus", () => { if (el.globalSearchResults.children.length) el.globalSearchResults.classList.remove("hidden"); });
  el.forwardSend.onclick = submitForward;
  el.forwardCancel.onclick = () => { el.forwardModal.classList.add("hidden"); state.forwardTarget = null; };
  el.pinnedUnpin.onclick = () => send({ type: "message-unpin", chat_id: state.active });
  el.pinBtn.onclick = () => {
    const r = state.chats[state.active]; if (!r) return;
    send({ type: "chat-flags", chat_id: state.active, pinned: !r.pinned });
  };
  el.muteBtn.onclick = () => {
    const r = state.chats[state.active]; if (!r) return;
    if (r.muted) { send({ type: "chat-flags", chat_id: state.active, muted: false, muted_until: 0 }); return; }
    const choice = window.prompt("بی‌صدا کردن: 1=۱ ساعت، 8=۸ ساعت، f=برای همیشه، خالی=لغو", "1");
    if (!choice) return;
    const v = choice.trim().toLowerCase();
    let mutedUntil = 0;
    if (v === "1") mutedUntil = (Date.now() / 1000) + 60*60;
    else if (v === "8") mutedUntil = (Date.now() / 1000) + 8*60*60;
    else if (v === "f" || v === "forever" || v === "همیشه") mutedUntil = 0;
    else { toast("گزینه نامعتبر"); return; }
    send({ type: "chat-flags", chat_id: state.active, muted: true, muted_until: mutedUntil });
    toast(mutedUntil === 0 ? "چت برای همیشه بی‌صدا شد" : "چت موقتاً بی‌صدا شد");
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
  loadNotifyPref();
  el.notifyBtn.textContent = state.notifyMuted ? "🔕" : "🔔";
  el.notifyBtn.onclick = () => {
    setNotifyMuted(!state.notifyMuted);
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
      closeChatView();
      showPage("chats");
    }
  };

  if (el.openSide) el.openSide.onclick = () => el.app.classList.add("show-sidebar");
  if (el.closeSide) el.closeSide.onclick = () => el.app.classList.remove("show-sidebar");
  if (el.backToChats) el.backToChats.onclick = () => { closeChatView(); showPage("chats"); };
  if (el.globalSearchBtn) el.globalSearchBtn.onclick = () => { showPage("chats"); el.globalSearch?.focus(); };
  if (el.editProfileMini) el.editProfileMini.onclick = () => showPage("settings");
  if (el.openAppearanceBtn) el.openAppearanceBtn.onclick = () => openSettingsModal();
  if (el.openBlockedBtn) el.openBlockedBtn.onclick = () => {
    showPage("settings");
    document.getElementById("blockedUsersBlock")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const refreshPWA = () => {
    if (!el.pwaStatusText) return;
    const st = getPWAStatus();
    el.pwaStatusText.textContent = t(st.key);
    if (el.pwaInstallBtn) {
      el.pwaInstallBtn.style.display = st.canInstall ? "inline-flex" : "none";
      el.pwaInstallBtn.onclick = () => installPWA();
    }
  };
  if (el.langSelect) {
    el.langSelect.value = getLang();
    el.langSelect.onchange = () => { setLang(el.langSelect.value); refreshPWA(); };
  }
  window.addEventListener("beacon:lang", refreshPWA);
  window.addEventListener("beacon:pwa", refreshPWA);
  refreshPWA();
  document.querySelectorAll(".nav-item[data-nav]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const nav = btn.dataset.nav;
      showPage(nav);
    });
  });
  el.lbClose.onclick = () => el.lightbox.classList.add("hidden");
  el.lightbox.onclick = (e) => { if (e.target === el.lightbox) el.lightbox.classList.add("hidden"); };
  el.messages.onscroll = () => {
    el.scrollBtn.classList.toggle("hidden", isNearBottom());
    if (el.messages.scrollTop < 40 && state.hasMore[state.active] && !state.loadingHistory) el.loadOlder.click();
  };
  el.scrollBtn.onclick = () => scrollDown(true);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") [el.profileModal, el.dmModal, el.groupModal, el.lightbox,
      el.searchModal, el.forwardModal, el.passwordModal, el.channelModal, el.membersModal,
      el.pollModal, el.stickerModal, el.storyAddModal, el.settingsModal].forEach((m) => m && m.classList.add("hidden"));
    if (e.key === "Escape") el.storyViewer.classList.add("hidden");
    if (e.key === "Escape" && !el.forwardModal.classList.contains("hidden")) state.forwardTarget = null;
  });
}
