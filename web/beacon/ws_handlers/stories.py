"""Story create/list/delete/view handlers."""

import asyncio

from ..db import stories as db_stories
from ..db import users as db_users
from ..delivery import broadcast_all, send_obj


def _profiles():
    return db_users.all_profiles()


async def _push_stories():
    profiles = _profiles()
    stories = await asyncio.to_thread(db_stories.active_stories, profiles)
    await broadcast_all({"type": "stories", "stories": stories})


async def handle_story_create(ws, user, msg):
    text = msg.get("text")
    media = msg.get("media")
    encrypted = msg.get("encrypted")
    profiles = _profiles()
    await asyncio.to_thread(db_stories.cleanup_expired)
    await asyncio.to_thread(db_stories.add_story, user["id"], text, media, profiles, encrypted)
    await _push_stories()


async def handle_stories_list(ws, user, msg):
    profiles = _profiles()
    await asyncio.to_thread(db_stories.cleanup_expired)
    stories = await asyncio.to_thread(db_stories.active_stories, profiles)
    await send_obj(ws, {"type": "stories", "stories": stories})


async def handle_story_view(ws, user, msg):
    sid = msg.get("id")
    profiles = _profiles()
    story = await asyncio.to_thread(db_stories.get_story, sid, profiles)
    if not story:
        raise ValueError("استوری معتبر نیست یا منقضی شده")
    await send_obj(ws, {"type": "story-view", "story": story})


async def handle_story_delete(ws, user, msg):
    sid = msg.get("id")
    await asyncio.to_thread(db_stories.delete_story, sid, user["id"])
    await _push_stories()


async def handle_story_reply(ws, user, msg):
    sid = msg.get("id")
    encrypted = msg.get("encrypted")
    profiles = _profiles()
    story = await asyncio.to_thread(db_stories.get_story, sid, profiles)
    if not story:
        raise ValueError("استوری معتبر نیست یا منقضی شده")
    owner_id = story["user_id"]
    if owner_id == user["id"]:
        raise ValueError("نمی‌توانی به استوری خودت پاسخ بدهی")
    if not isinstance(encrypted, dict):
        raise TypeError("پاسخ استوری باید رمزنگاری‌شده باشد")
    from ..db import chats as db_chats
    from ..db import messages as db_msg
    from ..delivery import push_chat_lists, send_to_chat

    cid = await asyncio.to_thread(db_chats.open_dm, user["id"], owner_id, profiles)
    saved = await asyncio.to_thread(db_msg.add_message, cid, user["id"], "", None, None, encrypted, profiles)
    await send_to_chat(cid, {"type": "message", "chat_id": cid, "message": saved})
    member_ids = [user["id"], owner_id]
    await push_chat_lists(member_ids, profiles)
    await send_obj(ws, {"type": "story-reply-ok", "chat_id": cid})
