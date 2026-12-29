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
    profiles = _profiles()
    await asyncio.to_thread(db_stories.cleanup_expired)
    await asyncio.to_thread(db_stories.add_story, user["id"], text, media, profiles)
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
