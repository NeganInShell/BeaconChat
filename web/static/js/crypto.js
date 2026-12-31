// Client-side E2EE: P-256 ECDH key exchange + AES-256-GCM envelope encryption.
//
// The private key is stored in localStorage (base64 PKCS8) and never leaves the
// browser. The public key (base64 raw 65-byte uncompressed point) is uploaded to
// the server so other users can encrypt messages to us.
//
// Envelope format (self-contained, JSON):
//   { v: 1, nonce, sender_pub, body, k: [{ u, wn, wk }, ...] }
//   - nonce: base64 AES-GCM nonce for the body
//   - sender_pub: base64 raw P-256 public point of the sender
//   - body: base64 AES-GCM ciphertext of the JSON payload (text/media)
//   - k: per-recipient { u: recipient user id, wn: base64 wrap nonce, wk: base64 wrapped group key }

import { state, toast } from "./state.js";
import { send } from "./connection.js";

const PRIV_KEY = "beacon_e2ee_priv";
const PUB_KEY = "beacon_e2ee_pub";
const UID_KEY = "beacon_e2ee_uid";

function b64encode(buf) {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = "";
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s);
}

function b64decode(str) {
  const bin = atob(str);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function safeGet(key) { try { return localStorage.getItem(key); } catch { return null; } }
function safeSet(key, value) { try { localStorage.setItem(key, value); } catch {} }

export async function ensureKey() {
  const uid = state.me?.id || "";
  const privB64 = safeGet(PRIV_KEY);
  const pubB64 = safeGet(PUB_KEY);
  const storedUid = safeGet(UID_KEY);
  if (uid && privB64 && pubB64 && storedUid === uid) {
    try {
      const priv = await crypto.subtle.importKey(
        "pkcs8", b64decode(privB64), { name: "ECDH", namedCurve: "P-256" }, true, ["deriveKey"]);
      return { priv, pub: pubB64 };
    } catch { /* regenerate below */ }
  }
  const kp = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveKey"]);
  const pkcs8 = await crypto.subtle.exportKey("pkcs8", kp.privateKey);
  const raw = await crypto.subtle.exportKey("raw", kp.publicKey);
  safeSet(PRIV_KEY, b64encode(pkcs8));
  safeSet(PUB_KEY, b64encode(raw));
  safeSet(UID_KEY, uid);
  return { priv: kp.privateKey, pub: b64encode(raw) };
}

export async function uploadPublicKey() {
  try {
    const { pub } = await ensureKey();
    if (pub) send({ type: "set-public-key", public_key: pub });
  } catch { /* best effort */ }
}

export async function encryptPayload(payload, recipients) {
  if (!recipients || !recipients.length) throw new Error("no recipients");
  const { priv, pub } = await ensureKey();
  const groupKey = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt"]);
  const nonce = crypto.getRandomValues(new Uint8Array(12));
  const body = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: nonce }, groupKey, new TextEncoder().encode(JSON.stringify(payload)));
  const groupRaw = await crypto.subtle.exportKey("raw", groupKey);
  const k = [];
  for (const r of recipients) {
    const recipientPub = await crypto.subtle.importKey(
      "raw", b64decode(r.public_key), { name: "ECDH", namedCurve: "P-256" }, false, []);
    const wrapKey = await crypto.subtle.deriveKey(
      { name: "ECDH", public: recipientPub }, priv,
      { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
    const wn = crypto.getRandomValues(new Uint8Array(12));
    const wk = await crypto.subtle.encrypt({ name: "AES-GCM", iv: wn }, wrapKey, groupRaw);
    k.push({ u: r.id, wn: b64encode(wn), wk: b64encode(wk) });
  }
  return { v: 1, nonce: b64encode(nonce), sender_pub: pub, body: b64encode(body), k };
}

export async function decryptPayload(envelope) {
  if (!envelope || envelope.v !== 1) return null;
  const mine = state.me?.id;
  if (!mine) return null;
  const entry = (envelope.k || []).find((e) => e.u === mine);
  if (!entry) return null;
  try {
    const { priv } = await ensureKey();
    const senderPub = await crypto.subtle.importKey(
      "raw", b64decode(envelope.sender_pub), { name: "ECDH", namedCurve: "P-256" }, false, []);
    const wrapKey = await crypto.subtle.deriveKey(
      { name: "ECDH", public: senderPub }, priv,
      { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
    const groupRaw = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: b64decode(entry.wn) }, wrapKey, b64decode(entry.wk));
    const groupKey = await crypto.subtle.importKey("raw", groupRaw, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
    const plain = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: b64decode(envelope.nonce) }, groupKey, b64decode(envelope.body));
    return JSON.parse(new TextDecoder().decode(plain));
  } catch {
    return null;
  }
}

// Returns an encrypted envelope for a dm/group chat, or null when encryption
// is not possible (public chat, or missing keys) — caller falls back to plaintext.
export async function encryptForChat(chat, payload) {
  if (!chat || (chat.type !== "dm" && chat.type !== "group")) return null;
  const members = chat.members || [];
  const others = members.filter((id) => id !== state.me?.id);
  if (!others.length) return null;
  const missing = others.filter((id) => !state.profiles[id]?.public_key);
  if (missing.length) return null;
  const { pub } = await ensureKey();
  const recipients = members.map((id) => ({
    id,
    public_key: id === state.me?.id ? pub : state.profiles[id].public_key,
  }));
  return encryptPayload(payload, recipients);
}

export async function encryptFileForChat(chat, file) {
  if (!chat || (chat.type !== "dm" && chat.type !== "group")) return null;
  const fileKey = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
  const nonce = crypto.getRandomValues(new Uint8Array(12));
  const data = new Uint8Array(await file.arrayBuffer());
  const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, fileKey, data);
  const rawKey = await crypto.subtle.exportKey("raw", fileKey);
  return {
    blob: new Blob([cipher], { type: "application/octet-stream" }),
    meta: {
      enc: 1,
      alg: "A256GCM",
      nonce: b64encode(nonce),
      key: b64encode(rawKey),
      name: file.name || "file",
      size: file.size || data.byteLength,
      mime: file.type || "application/octet-stream",
    },
  };
}

export async function decryptFileBlob(url, meta) {
  const res = await fetch(url, { credentials: "same-origin" });
  if (!res.ok) throw new Error("دانلود فایل ناموفق بود");
  const cipher = await res.arrayBuffer();
  const key = await crypto.subtle.importKey("raw", b64decode(meta.key), { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64decode(meta.nonce) }, key, cipher);
  return new Blob([plain], { type: meta.mime || "application/octet-stream" });
}
