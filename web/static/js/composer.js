// Message composer, reply bar, file uploads and typing signals.

import { el } from "./constants.js";
import { state, toast, msgPreview, displayName } from "./state.js";
import { send } from "./connection.js";
import { uploadFile } from "./api.js";
import { encryptFileForChat, encryptForChat } from "./crypto.js";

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

async function sendTextMessage(text, reply_to) {
  const chat = state.chats[state.active];
  const isPrivate = chat && (chat.type === "dm" || chat.type === "group");
  if (isPrivate) {
    const env = await encryptForChat(chat, { text });
    if (!env) {
      toast("ارسال نشد: رمزنگاری سرتاسری ممکن نیست (کلید اعضا آماده نیست)");
      return false;
    }
    send({ type: "message", chat_id: state.active, encrypted: env, reply_to: reply_to || null });
    return true;
  }
  send({ type: "message", chat_id: state.active, text, reply_to: reply_to || null });
  return true;
}

export async function sendMessage() {
  const text = el.msgInput.value.trim();
  if (!text || !state.active) return;
  const ok = await sendTextMessage(text, state.replyTo?.id || null);
  if (!ok) return;
  el.msgInput.value = "";
  clearReply();
  stopTyping();
}

function kindFromFile(file) {
  const t = (file.type || "").toLowerCase();
  if (t.startsWith("image/")) return "image";
  if (t.startsWith("video/")) return "video";
  if (t.startsWith("audio/")) return "audio";
  return "file";
}

export async function uploadFiles(files) {
  const room = state.active;
  if (!room) { toast("اول یک گفتگو را باز کن"); return; }
  const text = el.msgInput.value.trim();
  el.attachBtn.disabled = true;
  try {
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const chat = state.chats[room];
      const isPrivate = chat && (chat.type === "dm" || chat.type === "group");
      if (isPrivate) {
        const enc = await encryptFileForChat(chat, file);
        if (!enc) { toast("ارسال فایل نشد: کلید رمزنگاری اعضا آماده نیست"); continue; }
        const res = await uploadFile(new File([enc.blob], "encrypted.bin", { type: "application/octet-stream" }));
        const media = { kind: kindFromFile(file), url: res.url, name: file.name, size: file.size, mime: file.type || "application/octet-stream", enc: enc.meta };
        if (i === 0 && text) {
          const ok = await sendTextMessage(text, state.replyTo?.id || null);
          if (!ok) { toast("متن ارسال نشد (رمزنگاری)"); }
        }
        const env = await encryptForChat(chat, { text: "", media });
        if (!env) { toast("ارسال فایل نشد: رمزنگاری پیام ناموفق بود"); continue; }
        send({ type: "message", chat_id: room, encrypted: env, reply_to: state.replyTo?.id || null });
      } else {
        const res = await uploadFile(file);
        const media = { kind: res.kind, url: res.url, name: res.name, size: res.size };
        if (i === 0 && text) await sendTextMessage(text, state.replyTo?.id || null);
        send({ type: "message", chat_id: room, media, text: "" });
      }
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
    const file = new File([blob], "voice.webm", { type: "audio/webm" });
    el.voiceBtn.disabled = true;
    try {
      const chat = state.chats[state.active];
      const isPrivate = chat && (chat.type === "dm" || chat.type === "group");
      if (isPrivate) {
        const enc = await encryptFileForChat(chat, file);
        if (!enc) { toast("ارسال ویس نشد: کلید رمزنگاری اعضا آماده نیست"); return; }
        const res = await uploadFile(new File([enc.blob], "encrypted.bin", { type: "application/octet-stream" }));
        const media = { kind: "audio", url: res.url, name: file.name, size: file.size, mime: file.type || "audio/webm", enc: enc.meta };
        const env = await encryptForChat(chat, { text: "", media });
        if (!env) { toast("ارسال ویس نشد: رمزنگاری پیام ناموفق بود"); return; }
        send({ type: "message", chat_id: state.active, encrypted: env });
      } else {
        const res = await uploadFile(file);
        const media = { kind: res.kind, url: res.url, name: res.name, size: res.size };
        send({ type: "message", chat_id: state.active, media });
      }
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
