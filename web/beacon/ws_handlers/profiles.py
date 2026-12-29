"""Profile mutations: update, add, switch, delete."""

from ..db import users as db_users
from ..delivery import broadcast_all, push_chat_lists, send_obj


async def _send_my_profiles(ws, user):
    result = db_users.list_profiles(user["id"])
    await send_obj(ws, {
        "type": "my_profiles",
        "profiles": result["profiles"],
        "active_profile_id": result["active_profile_id"],
    })


async def handle_profile_update(ws, user, msg):
    updated = db_users.update_profile(user["id"], msg, msg.get("profile_id"))
    await broadcast_all({"type": "profile", "user": updated})
    await push_chat_lists([user["id"]], db_users.all_profiles())
    await _send_my_profiles(ws, user)


async def handle_profile_add(ws, user, msg):
    result = db_users.add_profile(user["id"], msg)
    await send_obj(ws, {
        "type": "my_profiles",
        "profiles": result["profiles"],
        "active_profile_id": result["active_profile_id"],
    })


async def handle_profile_switch(ws, user, msg):
    updated = db_users.switch_profile(user["id"], msg.get("profile_id"))
    await broadcast_all({"type": "profile", "user": updated})
    await push_chat_lists([user["id"]], db_users.all_profiles())
    await _send_my_profiles(ws, user)


async def handle_profile_delete(ws, user, msg):
    updated = db_users.delete_profile(user["id"], msg.get("profile_id"))
    await broadcast_all({"type": "profile", "user": updated})
    await push_chat_lists([user["id"]], db_users.all_profiles())
    await _send_my_profiles(ws, user)
