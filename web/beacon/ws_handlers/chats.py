"""Direct message, group membership and chat flag handlers."""

from ..db import chats as db_chat
from ..db import users as db_users
from ..delivery import push_chat_lists, send_obj, send_to_chat, send_to_user


def _profiles():
    return db_users.all_profiles()


def _push_members(chat_id, *extra):
    profiles = _profiles()
    ids = set(db_chat.chat_member_ids(chat_id)) | set(extra)
    return push_chat_lists(ids, profiles)


async def handle_dm_open(ws, user, msg):
    profiles = _profiles()
    target = db_users.user_by_username(msg.get("with"))
    if not target:
        raise ValueError("کاربری با این نام کاربری پیدا نشد")
    db_chat.open_dm(user["id"], target["id"], profiles)
    await push_chat_lists([user["id"], target["id"]], profiles)


async def handle_group_create(ws, user, msg):
    profiles = _profiles()
    names = msg.get("members") or []
    if not isinstance(names, list):
        raise TypeError("لیست اعضا نامعتبر است")
    ids = []
    for n in names[:50]:
        u = db_users.user_by_username(n) if isinstance(n, str) else None
        if u:
            ids.append(u["id"])
    cid = db_chat.create_group(user["id"], msg.get("name"), ids, profiles)
    await send_to_chat(cid, {"type": "system", "chat_id": cid,
                             "text": f"گروه «{(msg.get('name') or 'گروه').strip()[:40]}» ساخته شد 🎉"})
    await _push_members(cid)


async def handle_group_add(ws, user, msg):
    profiles = _profiles()
    target = db_users.user_by_username(msg.get("username"))
    if not target:
        raise ValueError("کاربری با این نام کاربری پیدا نشد")
    name = db_chat.add_member(msg.get("chat_id"), user["id"], target["id"], profiles)
    await send_to_chat(msg.get("chat_id"), {"type": "system", "chat_id": msg.get("chat_id"),
                                            "text": f"{name} به گروه اضافه شد ➕"})
    await _push_members(msg.get("chat_id"), target["id"])


async def handle_group_remove(ws, user, msg):
    target = db_users.user_by_username(msg.get("username"))
    if not target:
        raise ValueError("کاربری پیدا نشد")
    removed = db_chat.leave_or_remove(msg.get("chat_id"), user["id"], target["id"])
    if removed:
        await send_to_chat(msg.get("chat_id"), {"type": "system", "chat_id": msg.get("chat_id"),
                                                "text": "یک عضو از گروه حذف شد"})
        await _push_members(msg.get("chat_id"), target["id"])


async def handle_group_leave(ws, user, msg):
    removed = db_chat.leave_or_remove(msg.get("chat_id"), user["id"])
    if removed:
        await send_to_chat(msg.get("chat_id"), {"type": "system", "chat_id": msg.get("chat_id"),
                                                "text": f"{user['display_name']} گروه رو ترک کرد 👋"})
        await _push_members(msg.get("chat_id"), user["id"])


async def handle_block(ws, user, msg):
    target = db_users.user_by_username(msg.get("username"))
    if not target:
        raise ValueError("کاربری پیدا نشد")
    if target["id"] == user["id"]:
        raise ValueError("نمی‌توانی خودت را بلو کنی")
    db_chat.block_user(user["id"], target["id"])
    await send_obj(ws, {"type": "blocked", "user_id": target["id"], "blocked": True})
    await send_to_user(target["id"], {"type": "blocked", "user_id": user["id"], "blocked": True})


async def handle_unblock(ws, user, msg):
    target = db_users.user_by_username(msg.get("username"))
    if not target:
        raise ValueError("کاربری پیدا نشد")
    db_chat.unblock_user(user["id"], target["id"])
    await send_obj(ws, {"type": "blocked", "user_id": target["id"], "blocked": False})
    await send_to_user(target["id"], {"type": "blocked", "user_id": user["id"], "blocked": False})




async def handle_group_grant_admin(ws, user, msg):
    profiles = _profiles()
    target = db_users.user_by_username(msg.get("username"))
    if not target:
        raise ValueError("کاربری پیدا نشد")
    cid = msg.get("chat_id")
    changed = db_chat.set_group_admin(cid, user["id"], target["id"], True)
    if not changed:
        return
    await send_to_chat(cid, {"type": "system", "chat_id": cid,
                             "text": f"🛡️ {profiles[target['id']]['display_name']} به‌عنوان ادمین اضافه شد"})
    await _push_members(cid)


async def handle_group_revoke_admin(ws, user, msg):
    profiles = _profiles()
    target = db_users.user_by_username(msg.get("username"))
    if not target:
        raise ValueError("کاربری پیدا نشد")
    cid = msg.get("chat_id")
    changed = db_chat.set_group_admin(cid, user["id"], target["id"], False)
    if not changed:
        return
    await send_to_chat(cid, {"type": "system", "chat_id": cid,
                             "text": f"🛡️ {profiles[target['id']]['display_name']} از ادمین‌ها حذف شد"})
    await _push_members(cid)


async def handle_group_members(ws, user, msg):
    cid = msg.get("chat_id")
    profiles = _profiles()
    result = db_chat.group_members(cid, profiles)
    await send_obj(ws, {"type": "group_members", "chat_id": cid, "members": result})


async def handle_chat_flags(ws, user, msg):
    chat_id = msg.get("chat_id")
    muted_until = msg.get("muted_until")
    if muted_until is not None:
        try:
            muted_until = float(muted_until)
        except (TypeError, ValueError):
            muted_until = None
    db_chat.set_flags(chat_id, user["id"], pinned=msg.get("pinned"), muted=msg.get("muted"), muted_until=muted_until)
    await push_chat_lists([user["id"]], _profiles())
