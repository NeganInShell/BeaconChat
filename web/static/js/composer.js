// Message composer, reply bar, file uploads and typing signals.

import { el } from "./constants.js";
import { state, toast, msgPreview, displayName } from "./state.js";
import { send } from "./connection.js";
import { uploadFile } from "./api.js";

export function setReply(m) {
  state.replyTo = m;
  el.replyText.textContent = "↩️ " + displayName(m.sender) + ": " + (msgPreview(m) || "پیام");
  el.replyBar.classList.remove("hidden");
  el.msgInput.focus();
}

export function clearReply() {
  state.replyTo = null;
  el.replyBar.classList.add("hidden");
}

export function sendMessage() {
  const text = el.msgInput.value.trim();
  if (!text || !state.active) return;
  send({ type: "message", chat_id: state.active, text, reply_to: state.replyTo?.id || null });
  el.msgInput.value = "";
  clearReply();
  stopTyping();
}

export async function uploadFiles(files) {
  const room = state.active;
  const text = el.msgInput.value.trim();
  el.attachBtn.disabled = true;
  try {
    for (let i = 0; i < files.length; i++) {
      const res = await uploadFile(files[i]);
      if (i === 0 && text) send({ type: "message", chat_id: room, text });
      send({ type: "message", chat_id: room,
             media: { kind: res.kind, url: res.url, name: res.name, size: res.size } });
    }
    el.msgInput.value = "";
    clearReply();
  } catch (err) {
    toast(err.message);
  } finally {
    el.attachBtn.disabled = false;
  }
}

export async function recordVoice() {
  if (state.recording || !state.active) return;
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch {
    toast("دسترسی به میکروفون نداری");
    return;
  }
  const recorder = new MediaRecorder(stream);
  const chunks = [];
  recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  recorder.onstop = async () => {
    stream.getTracks().forEach((t) => t.stop());
    state.recording = null;
    if (!chunks.length) return;
    const blob = new Blob(chunks, { type: "audio/webm" });
    el.voiceBtn.disabled = true;
    try {
      const res = await uploadFile(new File(blob, "voice.webm", { type: "audio/webm" }));
      send({ type: "message", chat_id: state.active,
             media: { kind: res.kind, url: res.url, name: res.name, size: res.size } });
    } catch (err) {
      toast(err.message);
    } finally {
      el.voiceBtn.disabled = false;
    }
  };
  state.recording = recorder;
  el.voiceBtn.classList.add("recording");
  recorder.start();
}

export function stopRecording() {
  if (state.recording) { state.recording.stop(); }
}

export function sendTyping() {
  if (!state.ws || state.ws.readyState !== WebSocket.OPEN) return;
  if (!state.lastSentTyping) { state.lastSentTyping = true; send({ type: "typing", chat_id: state.active, isTyping: true }); }
  clearTimeout(state.typingTimer);
  state.typingTimer = setTimeout(stopTyping, 1500);
}

export function stopTyping() {
  clearTimeout(state.typingTimer);
  if (state.lastSentTyping) {
    state.lastSentTyping = false;
    if (state.active) send({ type: "typing", chat_id: state.active, isTyping: false });
  }
}
