// Message bubble construction, reactions, reply/edit/delete controls.

import { el, REACTIONS } from "./constants.js";
import { state, esc, initials, fmtSize, timeOf, persianDate, displayName, msgPreview, scrollDown, toast, renderAvatar } from "./state.js";
import { send } from "./connection.js";
import { openLight } from "./lightbox.js";
import { setReply } from "./composer.js";
import { openForward } from "./modals.js";
import { decryptFileBlob, decryptPayload } from "./crypto.js";

const safeColor = (c, fallback = "#7c5cff") =>
  (typeof c === "string" && /^#[0-9a-f]{3,8}$/i.test(c)) ? c : fallback;

function safeUploadUrl(url) {
  return typeof url === "string" && url.startsWith("/uploads/") ? url : "";
}

async function resolveMediaUrl(media) {
  if (media?.enc && media.url) {
    const blob = await decryptFileBlob(media.url, media.enc);
    return URL.createObjectURL(blob);
  }
  return safeUploadUrl(media?.url);
}

function buildMedia(media) {
  const wrap = document.createElement("div");
  if (media.kind === "sticker") {
    const a = document.createElement("div"); a.className = "sticker-media";
    a.textContent = media.emoji || "😀";
    wrap.appendChild(a);
    return wrap;
  }
  if (media.kind === "location") {
    const card = document.createElement("div"); card.className = "location-card";
    const ic = document.createElement("div"); ic.className = "location-ic"; ic.textContent = "📍";
    const meta = document.createElement("div"); meta.className = "location-meta";
    const coords = document.createElement("div"); coords.className = "location-coords";
    coords.textContent = `${Number(media.lat).toFixed(5)}، ${Number(media.lng).toFixed(5)}`;
    meta.appendChild(coords);
    if (media.name) {
      const nm = document.createElement("div"); nm.className = "location-name";
      nm.textContent = media.name; meta.appendChild(nm);
    }
    const cp = document.createElement("button"); cp.className = "location-copy";
    cp.textContent = "کپی آدرس";
    cp.onclick = () => {
      const text = `${media.lat}, ${media.lng}`;
      navigator.clipboard?.writeText(text).then(() => toast("آدرس کپی شد")).catch(() => toast("کپی نشد"));
    };
    card.append(ic, meta, cp);
    wrap.appendChild(card);
    return wrap;
  }

  if (media.enc) {
    const shell = document.createElement("div"); shell.className = "media";
    const status = document.createElement("div"); status.className = "file-card";
    status.innerHTML = `<div class="file-ic">🔒</div><div class="file-meta"><div class="file-name">${esc(media.name || "فایل رمزگذاری‌شده")}</div><div class="file-size">${fmtSize(media.size || 0)}</div></div>`;
    wrap.appendChild(status);
    resolveMediaUrl(media).then((url) => {
      status.remove();
      if (media.kind === "image") {
        shell.className = "media";
        const img = document.createElement("img"); img.src = url; img.loading = "lazy";
        img.onclick = () => openLight({ ...media, url }, "image");
        shell.innerHTML = ""; shell.appendChild(img); wrap.appendChild(shell);
      } else if (media.kind === "video") {
        shell.className = "media";
        const v = document.createElement("video"); v.src = url; v.controls = true; v.preload = "metadata";
        shell.innerHTML = ""; shell.appendChild(v); wrap.appendChild(shell);
      } else if (media.kind === "audio") {
        shell.className = "media audio";
        const au = document.createElement("audio"); au.src = url; au.controls = true;
        shell.innerHTML = ""; shell.appendChild(au); wrap.appendChild(shell);
      } else {
        const a = document.createElement("a"); a.className = "file-card"; a.href = url;
        a.download = media.name || "file";
        a.innerHTML = `<div class="file-ic">📄</div><div class="file-meta"><div class="file-name">${esc(media.name || "فایل")}</div><div class="file-size">${fmtSize(media.size || 0)}</div></div>`;
        wrap.appendChild(a);
      }
    }).catch(() => {
      status.innerHTML = `<div class="file-ic">⚠️</div><div class="file-meta"><div class="file-name">${esc(media.name || "فایل")}</div><div class="file-size">رمزگشایی ناموفق بود</div></div>`;
    });
    return wrap;
  }

  const plainUrl = safeUploadUrl(media.url);
  if (media.kind === "image") {
    const a = document.createElement("div"); a.className = "media";
    const img = document.createElement("img"); img.src = plainUrl; img.loading = "lazy";
    img.onclick = () => openLight(media, "image"); a.appendChild(img); wrap.appendChild(a);
  } else if (media.kind === "video") {
    const a = document.createElement("div"); a.className = "media";
    const v = document.createElement("video"); v.src = plainUrl; v.controls = true; v.preload = "metadata";
    a.appendChild(v); wrap.appendChild(a);
  } else if (media.kind === "audio") {
    const a = document.createElement("div"); a.className = "media audio";
    const au = document.createElement("audio"); au.src = plainUrl; au.controls = true; a.appendChild(au); wrap.appendChild(a);
  } else {
    const a = document.createElement("a"); a.className = "file-card"; a.href = plainUrl;
    a.target = "_blank"; a.download = media.name || "file";
    a.innerHTML = `<div class="file-ic">📄</div><div class="file-meta"><div class="file-name">${esc(media.name || "فایل")}</div><div class="file-size">${fmtSize(media.size || 0)}</div></div>`;
    wrap.appendChild(a);
  }
  return wrap;
}

function buildPoll(m) {
  const poll = m.poll;
  const box = document.createElement("div"); box.className = "poll";
  const q = document.createElement("div"); q.className = "poll-question";
  q.textContent = poll.question || "نظرسنجی";
  box.appendChild(q);
  const total = poll.total || 0;
  poll.options.forEach((opt, idx) => {
    const count = poll.counts?.[idx] || 0;
    const pct = total ? Math.round((count / total) * 100) : 0;
    const row = document.createElement("button");
    row.className = "poll-option" + (poll.my_vote === idx ? " my" : "");
    const fill = document.createElement("span"); fill.className = "poll-fill";
    fill.style.width = pct + "%";
    const label = document.createElement("span"); label.className = "poll-label";
    label.textContent = opt;
    const meta = document.createElement("span"); meta.className = "poll-meta";
    meta.textContent = total ? `${count} رأی · ${pct}%` : "رأی نداده است";
    row.append(fill, label, meta);
    if (poll.my_vote === idx) {
      const check = document.createElement("span"); check.className = "poll-check";
      check.textContent = "✓";
      row.appendChild(check);
    }
    row.onclick = () => send({ type: "poll-vote", chat_id: m.chat_id, id: m.id, option: idx });
    box.appendChild(row);
  });
  const hint = document.createElement("div"); hint.className = "poll-hint";
  hint.textContent = total ? `${total} رأی` : "هنوز کسی رأی نداده است";
  box.appendChild(hint);
  return box;
}

function buildReply(m) {
  const ref = (state.messages[m.chat_id] || []).find((x) => x.id === m.reply_to);
  const box = document.createElement("div"); box.className = "reply-quote";
  box.textContent = "↩️ " + displayName(ref?.sender) + ": " + (msgPreview(ref) || "پیام");
  box.onclick = () => el.messages.querySelector(`[data-id="${m.reply_to}"]`)?.scrollIntoView({ block: "center" });
  return box;
}

function buildReactions(m) {
  const row = document.createElement("div"); row.className = "reactions";
  Object.entries(m.reactions || {}).forEach(([emoji, users]) => {
    if (!users.length) return;
    const chip = document.createElement("button"); chip.className = "react-chip";
    if (users.includes(state.me?.id)) chip.classList.add("mine");
    chip.textContent = emoji + " " + users.length;
    chip.title = users.map(displayName).join("، ");
    chip.onclick = () => send({ type: "react", chat_id: m.chat_id, id: m.id, emoji });
    row.appendChild(chip);
  });
  return row;
}

function addActions(bubble, m, mine, canDeleteAll) {
  const act = document.createElement("div"); act.className = "msg-actions";
  const add = (label, title, fn) => {
    const b = document.createElement("button"); b.textContent = label; b.title = title;
    b.onclick = (e) => { e.stopPropagation(); fn(); }; act.appendChild(b);
  };
  add("↩", "پاسخ", () => setReply(m));
  add("☺", "واکنش", () => {
    const picker = document.createElement("div"); picker.className = "react-picker";
    REACTIONS.forEach((em) => {
      const b = document.createElement("button"); b.textContent = em;
      b.onclick = (e) => { e.stopPropagation(); send({ type: "react", chat_id: m.chat_id, id: m.id, emoji: em }); picker.remove(); };
      picker.appendChild(b);
    });
    bubble.appendChild(picker);
  });
  if (mine) add("✎", "ویرایش", () => startEdit(bubble, m));
  add("↪", "فوروارد", () => openForward(m));
  const chat = state.chats[m.chat_id];
  const pinAllowed = chat && chat.type !== "saved" && (chat.type === "dm" || chat.type === "global" || chat.role === "owner" || chat.role === "admin");
  if (pinAllowed) {
    const isPinned = state.pinned[m.chat_id]?.id === m.id;
    add(isPinned ? "📌" : "📌", isPinned ? "برداشتن پین" : "پین کردن پیام", () => {
      if (isPinned) send({ type: "message-unpin", chat_id: m.chat_id });
      else send({ type: "message-pin", chat_id: m.chat_id, id: m.id });
    });
  }
  add("🔖", state.saved.has(m.id) ? "خارج کردن از ذخیره" : "ذخیره کردن", () => {
    if (state.saved.has(m.id)) { state.saved.delete(m.id); send({ type: "unsave", chat_id: m.chat_id, id: m.id }); }
    else { state.saved.add(m.id); send({ type: "save", chat_id: m.chat_id, id: m.id }); }
  });
  add("🗑", "حذف", () => showDeleteMenu(bubble, m, mine, canDeleteAll));
  bubble.appendChild(act);
}

function showDeleteMenu(bubble, m, mine, canDeleteAll) {
  const menu = document.createElement("div"); menu.className = "delete-menu";
  const mk = (label, scope, fn) => {
    const b = document.createElement("button"); b.textContent = label;
    b.onclick = (e) => { e.stopPropagation(); fn(); menu.remove(); }; menu.appendChild(b);
  };
  if (mine && canDeleteAll) mk("حذف برای همه", "all", () => send({ type: "delete", chat_id: m.chat_id, id: m.id, scope: "all" }));
  mk(mine ? "حذف فقط برای من" : "حذف برای من", "me", () => send({ type: "delete", chat_id: m.chat_id, id: m.id, scope: "me" }));
  bubble.appendChild(menu);
}

function startEdit(bubble, m) {
  if (m.encrypted) { toast("پیام رمزنگاری‌شده را نمی‌توان ویرایش کرد"); return; }
  const ta = document.createElement("textarea"); ta.className = "edit-box"; ta.value = m.text || "";
  const save = document.createElement("button"); save.className = "btn-ghost"; save.textContent = "ذخیره";
  const cancel = document.createElement("button"); cancel.className = "btn-ghost"; cancel.textContent = "انصراف";
  const row = document.createElement("div"); row.className = "edit-row"; row.append(save, cancel);
  bubble.innerHTML = ""; bubble.append(ta, row); ta.focus();
  const done = () => { const t = ta.value.trim(); if (t && t !== m.text) send({ type: "edit", chat_id: m.chat_id, id: m.id, text: t }); };
  save.onclick = done; cancel.onclick = () => rebuildBubble(bubble, m);
  ta.onkeydown = (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); done(); } if (e.key === "Escape") rebuildBubble(bubble, m); };
}

function rebuildBubble(bubble, m) {
  const node = buildMessageNode(m);
  bubble.closest(".msg")?.replaceWith(node);
}

export function buildDateSeparator(epoch) {
  const d = document.createElement("div"); d.className = "date-sep";
  d.textContent = persianDate(epoch);
  return d;
}

export function buildMessageNode(m) {
  const chat = state.chats[m.chat_id];
  const mine = m.sender === state.me?.id;
  const p = state.profiles[m.sender] || {};
  const wrap = document.createElement("div");
  wrap.className = "msg " + (mine ? "me" : "other");
  wrap.dataset.id = m.id;
  const av = document.createElement("div"); av.className = "msg-avatar";
  av.style.background = safeColor(m.color, "#888") + "22";
  renderAvatar(av, m, initials(m.sender));
  const col = document.createElement("div");
  const bubble = document.createElement("div"); bubble.className = "bubble";
  if (state.pinned[m.chat_id]?.id === m.id) bubble.classList.add("pinned");

  if (!mine && chat?.type !== "dm") {
    const nm = document.createElement("div"); nm.className = "msg-name";
    nm.style.color = safeColor(m.color, "#fff"); nm.textContent = m.sender_name || displayName(m.sender);
    bubble.appendChild(nm);
  }
  if (m.reply_to) bubble.appendChild(buildReply(m));
  if (m.encrypted) {
    const slot = document.createElement("div"); slot.className = "msg-text encrypted-slot";
    slot.textContent = "🔒 در حال رمزگشایی...";
    bubble.appendChild(slot);
    decryptPayload(m.encrypted).then((payload) => {
      if (!payload) { slot.textContent = "🔒 پیام رمزنگاری‌شده — کلیدی نداری"; return; }
      m.decrypted = payload;
      slot.remove();
      if (payload.text) {
        const body = document.createElement("div"); body.className = "msg-text";
        body.innerHTML = esc(payload.text).replace(/\n/g, "<br>"); bubble.insertBefore(body, tm);
      }
      if (payload.media) bubble.insertBefore(buildMedia(payload.media), tm);
      if (payload.poll && !payload.text) {
        const poll = document.createElement("div"); poll.className = "poll";
        const q = document.createElement("div"); q.className = "poll-question"; q.textContent = payload.poll.question || "نظرسنجی";
        poll.appendChild(q);
        (payload.poll.options || []).forEach((opt, idx) => {
          const row = document.createElement("div"); row.className = "poll-option";
          const label = document.createElement("span"); label.className = "poll-label"; label.textContent = `${idx + 1}. ${opt}`;
          row.appendChild(label); poll.appendChild(row);
        });
        const hint = document.createElement("div"); hint.className = "poll-hint"; hint.textContent = "نظرسنجی رمزنگاری‌شده";
        poll.appendChild(hint);
        bubble.insertBefore(poll, tm);
      }
      const chat = state.chats[m.chat_id];
      if (chat) {
        chat.preview = msgPreview(m);
        const li = document.querySelector(`.conv-item[data-id="${m.chat_id}"]`);
        if (li) { const prev = li.querySelector(".c-prev"); if (prev) prev.textContent = chat.preview; }
      }
    });
  } else {
    if (m.text) {
      const body = document.createElement("div"); body.className = "msg-text";
      body.innerHTML = esc(m.text).replace(/\n/g, "<br>"); bubble.appendChild(body);
    }
    if (m.media && m.media.kind !== "poll") bubble.appendChild(buildMedia(m.media));
  }
  if (m.poll) bubble.appendChild(buildPoll(m));
  if (m.forward_from) { const fw = document.createElement("div"); fw.className = "msg-edited"; fw.textContent = "↪️ فورواردی"; bubble.appendChild(fw); }

  const tm = document.createElement("div"); tm.className = "msg-time";
  const ticks = mine ? ((state.readMarks[m.chat_id] || 0) >= m.created_at ? " ✓✓" : " ✓") : "";
  tm.textContent = timeOf(m.created_at) + (m.edited_at ? " (ویرایش‌شده)" : "") + ticks;
  bubble.appendChild(tm);
  if (m.reactions && Object.keys(m.reactions).length) bubble.appendChild(buildReactions(m));

  const canDeleteAll = mine || chat?.role === "owner" || chat?.role === "admin";
  if (!m.deleted) addActions(bubble, m, mine, canDeleteAll);
  col.appendChild(bubble); wrap.append(av, col);
  return wrap;
}

export function updateMessageNode(m) {
  const old = el.messages.querySelector(`[data-id="${m.id}"]`);
  if (!old) return;
  const fresh = buildMessageNode(m);
  old.replaceWith(fresh);
  scrollDown();
}

export function removeMessageNode(id) {
  el.messages.querySelector(`[data-id="${id}"]`)?.remove();
}

export function addSystemNode(text) {
  const d = document.createElement("div"); d.className = "sys"; d.textContent = text;
  el.messages.appendChild(d); scrollDown();
}
