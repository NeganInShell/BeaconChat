"""WebSocket fan-out helpers with offloaded DB reads and stale-socket cleanup."""

import asyncio
import json

from websockets.exceptions import ConnectionClosed

from . import state
from .db.chats import chat_member_ids, chat_summaries


def _dumps(obj):
    return json.dumps(obj, ensure_ascii=False)


async def send_obj(ws, obj):
    try:
        await ws.send(_dumps(obj))
    except ConnectionClosed:
        state.remove_connection(ws)


async def _send_all(sockets, data):
    stale = []
    for ws in list(sockets):
        try:
            await ws.send(data)
        except ConnectionClosed:
            stale.append(ws)
    for ws in stale:
        state.remove_connection(ws)


async def send_to_user(user_id, obj):
    await _send_all(set(state.user_conns.get(user_id, set())), _dumps(obj))


async def send_to_chat(chat_id, obj, exclude_user=None):
    members = await asyncio.to_thread(chat_member_ids, chat_id)
    targets = set()
    for user_id in members:
        if user_id != exclude_user:
            targets |= state.user_conns.get(user_id, set())
    await _send_all(targets, _dumps(obj))


async def broadcast_all(obj):
    await _send_all(list(state.connections.keys()), _dumps(obj))


async def push_chat_lists(user_ids, profiles):
    for user_id in set(user_ids):
        chats = await asyncio.to_thread(chat_summaries, user_id, profiles)
        await send_to_user(user_id, {"type": "chat_list", "chats": chats})
