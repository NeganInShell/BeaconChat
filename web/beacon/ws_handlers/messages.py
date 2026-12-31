"""Message send/edit/delete/reaction/read/typing and paginated history."""

import asyncio

from ..db import messages as db_msg
from ..db import users as db_users
from ..db.chats import can_write, chat_member_ids, is_blocked, set_read
from ..delivery import push_chat_lists, send_obj, send_to_chat, send_to_user


def _profiles():
    return db_users.all_profiles()


def _require_write(user, chat_id):
    if not can_write(chat_id, user["id"]):
        raise ValueError("دسترسی به این گفتگو نداری")


def _check_dm_block(chat_id, sender_id):
    members = chat_member_ids(chat_id)
    if len(members) == 2:
        other = next((m for m in members if m != sender_id), None)
        if other and is_blocked(other, sender_id):
            raise ValueError("نمی‌توانی برای این کاربر پیام بفرستی")


def _clean_media(media):
    if not isinstance(media, dict):
        return None
    kind = media.get("kind")
    if kind == "sticker":
        emoji = str(media.get("emoji") or "").strip()
        if not emoji or len(emoji) > 8:
            raise ValueError("استیکر نامعتبر است")
        return {"kind": "sticker", "emoji": emoji, "name": "استیکر", "size": 0}
    if kind == "location":
        raw_lat = media.get("lat")
        raw_lng = media.get("lng")
        try:
            lat = float(raw_lat) if raw_lat is not None else None
            lng = float(raw_lng) if raw_lng is not None else None
        except (TypeError, ValueError):
            lat = None
            lng = None
        if lat is None or lng is None:
            raise ValueError("موقعیت نامعتبر است")
        if not (-90.0 <= lat <= 90.0 and -180.0 <= lng <= 180.0):
            raise ValueError("موقعیت نامعتبر است")
        name = str(media.get("name") or "").strip()[:120]
        return {"kind": "location", "lat": lat, "lng": lng, "name": name, "size": 0}
    url = str(media.get("url") or "")
    if not url.startswith("/uploads/") or ".." in url:
        raise ValueError("پیوست نامعتبر است")
    return {
        "kind": kind if kind in ("image", "video", "audio", "file") else "file",
        "url": url, "name": str(media.get("name") or "فایل")[:120],
        "size": int(media.get("size") or 0),
    }


async def handle_history(ws, user, msg):
    chat_id = msg.get("chat_id")
    if chat_id == "saved":
        items = db_msg.saved_messages(user["id"], _profiles())
        await send_obj(ws, {"type": "history", "chat_id": "saved", "messages": items,
                            "has_more": False, "next_before": None})
        return
    _require_write(user, chat_id)
    items, has_more, next_before = db_msg.history(
        chat_id, user["id"], _profiles(), before=msg.get("before"), limit=msg.get("limit"))
    await send_obj(ws, {"type": "history", "chat_id": chat_id, "messages": items,
                        "has_more": has_more, "next_before": next_before})


async def handle_search(ws, user, msg):
    chat_id = msg.get("chat_id")
    if chat_id == "global":
        items = db_msg.global_search(user["id"], msg.get("query"), msg.get("limit"), _profiles())
        await send_obj(ws, {"type": "search", "chat_id": "global", "messages": items})
        return
    if chat_id == "saved":
        items = db_msg.saved_search(user["id"], msg.get("query"), msg.get("limit"), _profiles())
        await send_obj(ws, {"type": "search", "chat_id": "saved", "messages": items})
        return
    _require_write(user, chat_id)
    items = db_msg.search_messages(chat_id, user["id"], msg.get("query"), msg.get("limit"), _profiles())
    await send_obj(ws, {"type": "search", "chat_id": chat_id, "messages": items})


async def handle_message_pin(ws, user, msg):
    chat_id = msg.get("chat_id")
    _require_write(user, chat_id)
    m = db_msg.pin_message(chat_id, msg.get("id"), user["id"], _profiles())
    await send_to_chat(chat_id, {"type": "pinned_message", "chat_id": chat_id, "message": m})


async def handle_message_unpin(ws, user, msg):
    chat_id = msg.get("chat_id")
    _require_write(user, chat_id)
    db_msg.unpin_message(chat_id, user["id"])
    await send_to_chat(chat_id, {"type": "pinned_message", "chat_id": chat_id, "message": None})


async def handle_pinned_get(ws, user, msg):
    chat_id = msg.get("chat_id")
    _require_write(user, chat_id)
    m = db_msg.pinned_message(chat_id, user["id"], _profiles())
    await send_obj(ws, {"type": "pinned_message", "chat_id": chat_id, "message": m})


async def handle_save(ws, user, msg):
    chat_id = msg.get("chat_id")
    _require_write(user, chat_id)
    db_msg.save_message(user["id"], msg.get("id"))
    await send_obj(ws, {"type": "saved", "chat_id": chat_id, "id": msg.get("id"), "saved": True})
    await push_chat_lists([user["id"]], _profiles())


async def handle_unsave(ws, user, msg):
    chat_id = msg.get("chat_id")
    _require_write(user, chat_id)
    db_msg.unsave_message(user["id"], msg.get("id"))
    await send_obj(ws, {"type": "saved", "chat_id": chat_id, "id": msg.get("id"), "saved": False})
    await push_chat_lists([user["id"]], _profiles())


async def handle_poll(ws, user, msg):
    chat_id = msg.get("chat_id")
    _require_write(user, chat_id)
    _check_dm_block(chat_id, user["id"])
    from ..db.chats import get_chat
    chat = get_chat(chat_id)
    if chat and chat.get("type") in ("dm", "group"):
        raise ValueError("نظرسنجی در چت خصوصی باید به‌صورت رمزنگاری‌شده ارسال شود")
    m = db_msg.add_poll(chat_id, user["id"], msg.get("question"), msg.get("options"), _profiles())
    await send_to_chat(chat_id, {"type": "message", **m})
    await push_chat_lists(chat_member_ids(chat_id), _profiles())


async def handle_poll_vote(ws, user, msg):
    chat_id = msg.get("chat_id")
    _require_write(user, chat_id)
    db_msg.vote_poll(chat_id, msg.get("id"), user["id"], msg.get("option"), _profiles())
    members = await asyncio.to_thread(chat_member_ids, chat_id)
    profiles = _profiles()
    row = db_msg.get_message(msg.get("id"))
    for uid in members:
        m = db_msg.row_to_message(row, profiles, user_id=uid)
        await send_to_user(uid, {"type": "poll", "message": m})


def _clean_encrypted(envelope):
    """Validate the self-contained E2EE envelope format.

    Shape: {v:1, nonce, sender_pub, body, k:[{u, wn, wk}, ...]}
    - nonce: base64 AES-GCM nonce for the body
    - sender_pub: base64 P-256 uncompressed point (65 bytes) of the sender
    - body: base64 AES-GCM ciphertext of the JSON payload (text/media)
    - k: per-recipient {u, wn, wk}: u = recipient user id, wn = base64 wrap nonce,
      wk = base64 AES-GCM wrapped group key
    """
    if envelope is None:
        return None
    if not isinstance(envelope, dict):
        raise TypeError("بارگیری رمزنگاری‌شده نامعتبر است")
    if envelope.get("v") != 1:
        raise ValueError("بارگیری رمزنگاری‌شده نامعتبر است")
    for f in ("nonce", "sender_pub", "body"):
        v = envelope.get(f)
        if not isinstance(v, str) or not v or len(v) > 65536:
            raise ValueError("بارگیری رمزنگاری‌شده نامعتبر است")
    keys = envelope.get("k")
    if not isinstance(keys, list) or not (1 <= len(keys) <= 50):
        raise ValueError("بارگیری رمزنگاری‌شده نامعتبر است")
    for entry in keys:
        if not isinstance(entry, dict):
            raise TypeError("بارگیری رمزنگاری‌شده نامعتبر است")
        if not isinstance(entry.get("u"), str) or not entry["u"] or len(entry["u"]) > 64:
            raise ValueError("بارگیری رمزنگاری‌شده نامعتبر است")
        for f in ("wn", "wk"):
            v = entry.get(f)
            if not isinstance(v, str) or not v or len(v) > 512:
                raise ValueError("بارگیری رمزنگاری‌شده نامعتبر است")
    return {"v": 1, "nonce": envelope["nonce"], "sender_pub": envelope["sender_pub"],
            "body": envelope["body"], "k": keys}


async def handle_message(ws, user, msg):
    chat_id = msg.get("chat_id")
    _require_write(user, chat_id)
    _check_dm_block(chat_id, user["id"])
    encrypted = _clean_encrypted(msg.get("encrypted"))
    # Enforce E2EE for private chats.
    from ..db.chats import get_chat
    chat = get_chat(chat_id)
    is_private = bool(chat and chat.get("type") in ("dm", "group"))
    if is_private and encrypted is None:
        raise ValueError("پیام‌های خصوصی باید رمزنگاری سرتاسری شوند")
    text = msg.get("text")
    media = msg.get("media")
    if is_private:
        # No plaintext content on server for private chats.
        text = ""
        media = None
    m = db_msg.add_message(chat_id, user["id"], text, _clean_media(media),
                           msg.get("reply_to"), msg.get("forward_from"), _profiles(),
                           encrypted=encrypted)
    await send_to_chat(chat_id, {"type": "message", **m})
    await push_chat_lists(chat_member_ids(chat_id), _profiles())


async def handle_edit(ws, user, msg):
    chat_id = msg.get("chat_id")
    _require_write(user, chat_id)
    m = db_msg.edit_message(chat_id, msg.get("id"), user["id"], msg.get("text"), _profiles())
    if m:
        await send_to_chat(chat_id, {"type": "edited", **m})


async def handle_delete(ws, user, msg):
    chat_id = msg.get("chat_id")
    _require_write(user, chat_id)
    scope = "me" if msg.get("scope") == "me" else "all"
    event = db_msg.delete_message(chat_id, msg.get("id"), user["id"], scope)
    if scope == "me":
        await send_obj(ws, {"type": "deleted", **event})
    else:
        await send_to_chat(chat_id, {"type": "deleted", **event})
        if db_msg.get_pinned_id(chat_id) == msg.get("id"):
            db_msg.clear_pin(chat_id)
            await send_to_chat(chat_id, {"type": "pinned_message", "chat_id": chat_id, "message": None})
    await push_chat_lists([user["id"]], _profiles())


async def handle_react(ws, user, msg):
    chat_id = msg.get("chat_id")
    _require_write(user, chat_id)
    event = db_msg.toggle_reaction(chat_id, msg.get("id"), user["id"], msg.get("emoji"), _profiles())
    await send_to_chat(chat_id, {"type": "reaction", **event})


async def handle_read(ws, user, msg):
    chat_id = msg.get("chat_id")
    _require_write(user, chat_id)
    import time as _time
    up_to = float(msg.get("up_to") or 0)
    up_to = min(max(up_to, 0.0), _time.time())
    set_read(chat_id, user["id"], up_to)
    await send_to_chat(chat_id, {"type": "read", "chat_id": chat_id,
                                 "user_id": user["id"], "up_to": up_to}, exclude_user=user["id"])
    await push_chat_lists([user["id"]], _profiles())


async def handle_typing(ws, user, msg):
    chat_id = msg.get("chat_id")
    _require_write(user, chat_id)
    await send_to_chat(chat_id, {"type": "typing", "chat_id": chat_id,
                                 "user_id": user["id"], "isTyping": bool(msg.get("isTyping"))},
                       exclude_user=user["id"])
