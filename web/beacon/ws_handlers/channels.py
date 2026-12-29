"""Channel create/subscribe/unsubscribe/list handlers."""

from ..db import chats as db_chat
from ..db import users as db_users
from ..delivery import push_chat_lists, send_obj, send_to_chat


def _profiles():
    return db_users.all_profiles()


async def _send_channel_list(ws, user):
    result = db_chat.list_channels(user["id"])
    await send_obj(ws, {"type": "channel_list", "channels": result})


async def handle_channel_create(ws, user, msg):
    name = (msg.get("name") or "").strip()[:40]
    if not name:
        raise ValueError("نام کانال نمی‌تواند خالی باشد")
    profiles = _profiles()
    cid = db_chat.create_channel(user["id"], name, profiles)
    await send_to_chat(cid, {"type": "system", "chat_id": cid,
                             "text": f"📢 کانال «{name}» ساخته شد"})
    await push_chat_lists([user["id"]], profiles)
    await _send_channel_list(ws, user)


async def handle_channel_subscribe(ws, user, msg):
    cid = msg.get("chat_id")
    profiles = _profiles()
    ok = db_chat.subscribe_channel(cid, user["id"])
    if ok:
        await push_chat_lists([user["id"]], profiles)
    await _send_channel_list(ws, user)


async def handle_channel_unsubscribe(ws, user, msg):
    cid = msg.get("chat_id")
    profiles = _profiles()
    members = set(db_chat.chat_member_ids(cid)) if cid else set()
    result = db_chat.unsubscribe_channel(cid, user["id"])
    if result["deleted_channel"]:
        # Owner left: the whole channel is deleted; everyone must refresh.
        await push_chat_lists(members, profiles)
    elif result["removed"]:
        await push_chat_lists([user["id"]], profiles)
    await _send_channel_list(ws, user)


async def handle_channel_list(ws, user, msg):
    await _send_channel_list(ws, user)
