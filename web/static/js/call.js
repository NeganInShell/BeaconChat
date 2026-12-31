// WebRTC voice/video calls over WS signaling (LAN-only, no STUN/TURN).
import { el } from "./constants.js";
import { state, toast, renderAvatar } from "./state.js";
import { send } from "./connection.js";

const KIND_LABEL = { audio: "تماس صوتی", video: "تماس تصویری" };

const call = {
  status: "idle",           // idle | outgoing | incoming | connected
  kind: "audio",
  targetId: null,
  targetName: "",
  peer: null,
  localStream: null,
  remoteStream: null,
  muted: false,
  pendingOffer: null,       // incoming offer waiting for accept
};

export function callActive() { return call.status !== "idle"; }
export function callTargetId() { return call.targetId; }

function _peerConfig() {
  return { iceServers: [] };
}

function _getMedia(kind) {
  return navigator.mediaDevices.getUserMedia({ audio: true, video: kind === "video" });
}

function _createPeer(targetId, onRemoteStream) {
  const pc = new RTCPeerConnection(_peerConfig());
  call.peer = pc;
  pc.ontrack = (ev) => {
    const stream = ev.streams?.[0] || new MediaStream([ev.track]);
    call.remoteStream = stream;
    const remoteVideo = el.callRemoteVideo;
    if (remoteVideo) {
      remoteVideo.srcObject = stream;
      if (call.kind === "video") remoteVideo.classList.remove("hidden");
    }
    if (onRemoteStream) onRemoteStream(stream);
  };
  pc.onicecandidate = (ev) => {
    if (ev.candidate && call.targetId) {
      send({ type: "call-ice", target: call.targetId, candidate: ev.candidate.toJSON() });
    }
  };
  pc.onconnectionstatechange = () => {
    if (pc.connectionState === "connected") setCallStatus("connected");
    else if (pc.connectionState === "failed" || pc.connectionState === "closed") endCall("disconnected");
  };
  return pc;
}

function _send(type, extra) {
  send({ type, target: call.targetId, ...extra });
}

function setCallStatus(status) {
  call.status = status;
  _renderCallOverlay();
}

function _renderCallOverlay() {
  const overlay = el.callOverlay;
  if (!overlay) return;
  if (call.status === "idle") { overlay.classList.add("hidden"); return; }
  overlay.classList.remove("hidden");
  const profile = call.targetId ? state.profiles[call.targetId] : null;
  const av = el.callAvatar;
  av.textContent = "";
  if (profile) renderAvatar(av, profile, "👤");
  else av.textContent = "👤";
  el.callName.textContent = call.targetName || profile?.display_name || "؟";
  el.callKind.textContent = KIND_LABEL[call.kind] || "تماس";
  const statusText = {
    outgoing: "در حال تماس...",
    incoming: "تماس جدید",
    connected: call.kind === "video" ? "تماس فعال" : "در حال تماس",
  }[call.status] || "";
  el.callStatus.textContent = statusText;
  const showAccept = call.status === "incoming";
  el.callAcceptBtn.classList.toggle("hidden", !showAccept);
  el.callDeclineBtn.classList.toggle("hidden", !showAccept);
  el.callEndBtn.classList.toggle("hidden", showAccept);
  el.callMuteBtn.classList.toggle("hidden", call.status !== "connected");
  el.callMuteBtn.textContent = call.muted ? "🔇" : "🔊";
  el.callLocalVideo.classList.toggle("hidden", call.kind !== "video" || !call.localStream);
}

async function _startPeer(kind, targetId) {
  call.targetId = targetId;
  call.kind = kind;
  call.targetName = state.profiles[targetId]?.display_name || "";
  const stream = await _getMedia(kind);
  call.localStream = stream;
  const pc = _createPeer(targetId, () => {});
  stream.getTracks().forEach((t) => pc.addTrack(t, stream));
  const localVideo = el.callLocalVideo;
  if (kind === "video" && localVideo) {
    localVideo.srcObject = stream;
    localVideo.classList.remove("hidden");
  }
  return pc;
}

export async function startCall(targetId, kind = "audio") {
  if (callActive()) { toast("در حال حاضر تماسی فعّال است"); return; }
  if (!targetId || !state.profiles[targetId]) return;
  call.status = "outgoing";
  call.kind = kind;
  call.targetId = targetId;
  call.targetName = state.profiles[targetId]?.display_name || "";
  _renderCallOverlay();
  let pc;
  try {
    pc = await _startPeer(kind, targetId);
  } catch (err) {
    const insecure = location.protocol !== "https:" && location.hostname !== "localhost" && location.hostname !== "127.0.0.1";
    const msg = insecure
      ? "مرورگر روی HTTP شبکه محلی دسترسی میکروفون/دوربین را می‌بندد. برای تماس: از localhost استفاده کن یا HTTPS/پرچم insecure-origin فعال کن."
      : (kind === "video" ? "دسترسی به دوربین/میکروفون رد شد" : "دسترسی به میکروفون رد شد");
    toast(msg);
    endCall();
    return;
  }
  try {
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    _send("call-offer", { kind, offer: { type: offer.type, sdp: offer.sdp } });
  } catch (err) {
    toast("ایجاد تماس ممکن نشد");
    endCall();
  }
}

export function handleCallOffer(msg) {
  if (callActive()) { send({ type: "call-cancel", target: msg.from }); return; }
  call.status = "incoming";
  call.kind = msg.kind === "video" ? "video" : "audio";
  call.targetId = msg.from;
  call.targetName = state.profiles[msg.from]?.display_name || "";
  call.pendingOffer = msg.offer;
  _renderCallOverlay();
  if (navigator.mediaDevices?.getUserMedia) {
    // Pre-warm mic/camera later on accept; here we only show UI.
  }
}

export async function acceptCall() {
  if (call.status !== "incoming" || !call.pendingOffer) return;
  const kind = call.kind;
  const targetId = call.targetId;
  let pc;
  try {
    pc = await _startPeer(kind, targetId);
  } catch (err) {
    const insecure = location.protocol !== "https:" && location.hostname !== "localhost" && location.hostname !== "127.0.0.1";
    const msg = insecure
      ? "مرورگر روی HTTP شبکه محلی دسترسی میکروفون/دوربین را می‌بندد. برای تماس: از localhost استفاده کن یا HTTPS/پرچم insecure-origin فعال کن."
      : (kind === "video" ? "دسترسی به دوربین/میکروفون رد شد" : "دسترسی به میکروفون رد شد");
    toast(msg);
    send({ type: "call-cancel", target: targetId });
    endCall();
    return;
  }
  try {
    await pc.setRemoteDescription(call.pendingOffer);
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    send({ type: "call-answer", target: targetId, answer: { type: answer.type, sdp: answer.sdp } });
    call.pendingOffer = null;
    setCallStatus("connected");
  } catch (err) {
    toast("پذیرفتن تماس ممکن نشد");
    send({ type: "call-cancel", target: targetId });
    endCall();
  }
}

export function declineCall() {
  if (call.status !== "incoming") return;
  send({ type: "call-cancel", target: call.targetId });
  endCall();
}

export async function handleCallAnswer(msg) {
  if (call.status !== "outgoing" || !call.peer) return;
  try {
    await call.peer.setRemoteDescription(msg.answer);
  } catch { endCall("failed"); }
}

export async function handleCallIce(msg) {
  if (!call.peer || call.status === "idle") return;
  if (msg.candidate === null) return;
  try {
    await call.peer.addIceCandidate(msg.candidate);
  } catch { /* ignore stale candidates */ }
}

export function handleCallEnd(msg) {
  if (msg.from !== call.targetId && call.targetId !== msg.from) return;
  endCall("ended");
}

export function handleCallCancel(msg) {
  if (msg.from !== call.targetId && call.targetId !== msg.from) return;
  endCall("cancelled");
}

export function endCall(reason) {
  if (call.status === "idle") return;
  const wasActive = call.status !== "idle";
  if (call.peer) {
    try { call.peer.close(); } catch {}
    call.peer = null;
  }
  if (call.localStream) {
    call.localStream.getTracks().forEach((t) => t.stop());
    call.localStream = null;
  }
  if (call.remoteStream) {
    call.remoteStream.getTracks().forEach((t) => t.stop());
    call.remoteStream = null;
  }
  call.muted = false;
  call.pendingOffer = null;
  const localVideo = el.callLocalVideo;
  if (localVideo) { localVideo.srcObject = null; localVideo.classList.add("hidden"); }
  const remoteVideo = el.callRemoteVideo;
  if (remoteVideo) { remoteVideo.srcObject = null; remoteVideo.classList.add("hidden"); }
  call.status = "idle";
  call.targetId = null;
  call.targetName = "";
  _renderCallOverlay();
  if (wasActive && reason === "failed") toast("اتصال تماس ناموفق بود");
  else if (wasActive && reason === "disconnected") toast("اتصال تماس قطع شد");
  else if (wasActive && reason === "ended") toast("تماس پایان یافت");
}

export function toggleMute() {
  if (call.status !== "connected" || !call.localStream) return;
  const audioTrack = call.localStream.getAudioTracks()[0];
  if (!audioTrack) return;
  call.muted = !call.muted;
  audioTrack.enabled = !call.muted;
  _renderCallOverlay();
}

export function sendIce(candidate) {
  if (!call.peer || call.status === "idle" || !call.targetId) return;
  send({ type: "call-ice", target: call.targetId, candidate });
}

export function onUserLeft(userId) {
  if (callActive() && call.targetId === userId) endCall("ended");
}

export function initCallBindings() {
  if (el.callAcceptBtn) el.callAcceptBtn.onclick = acceptCall;
  if (el.callDeclineBtn) el.callDeclineBtn.onclick = declineCall;
  if (el.callEndBtn) el.callEndBtn.onclick = () => {
    if (call.status === "incoming") { declineCall(); return; }
    send({ type: "call-end", target: call.targetId });
    endCall("ended");
  };
  if (el.callMuteBtn) el.callMuteBtn.onclick = toggleMute;
  if (el.callOverlay) el.callOverlay.onclick = (e) => { if (e.target === el.callOverlay && call.status === "connected") { /* no-op */ } };
}
