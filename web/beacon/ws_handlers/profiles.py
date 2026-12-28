"""Persisted profile updates broadcast to all users."""

from ..db import users as db_users
from ..delivery import broadcast_all, push_chat_lists


async def handle_profile_update(ws, user, msg):
    updated = db_users.update_profile(user["id"], msg)
    await broadcast_all({"type": "profile", "user": updated})
    await push_chat_lists([user["id"]], db_users.all_profiles())
