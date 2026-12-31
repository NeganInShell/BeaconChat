"""WebSocket server: cookie authentication, presence and message loop."""

import asyncio
import json
from http.cookies import SimpleCookie
from urllib.parse import urlparse

from websockets.asyncio.server import serve
from websockets.datastructures import Headers
from websockets.http11 import Response

from . import state
from .config import CERT_FILE, KEY_FILE, SESSION_COOKIE, SSL_ENABLED, WS_PORT, WSS_PORT
from .db import chats as db_chats
from .db import users as db_users
from .db.chats import chat_summaries
from .delivery import broadcast_all, push_chat_lists, send_obj
from .ws_handlers.dispatcher import route


def _cookie_token(request):
    jar = SimpleCookie()
    try:
        jar.load(request.headers.get("cookie") or "")
    except ValueError:
        return None
    morsel = jar.get(SESSION_COOKIE)
    return morsel.value if morsel else None


def _origin_ok(request):
    origin = request.headers.get("origin")
    if not origin:
        return True
    # HTTP and WS ports differ (8080 vs 8765), so compare hostnames only.
    # Note: the Host header has no scheme, so urlparse would treat the
    # hostname as the scheme — strip the port by hand instead.
    origin_host = urlparse(origin).hostname
    request_host = (request.headers.get("host") or "").split(":", 1)[0] or None
    return bool(origin_host) and origin_host == request_host


async def process_request(connection, request):
    if (request.headers.get("upgrade") or "").lower() != "websocket":
        return Response(426, "Upgrade Required", headers=Headers(), body=b"WebSocket only")
    if not _origin_ok(request):
        return Response(403, "Forbidden", headers=Headers(), body=b"Bad origin")
    user = await asyncio.to_thread(db_users.session_user, _cookie_token(request))
    if not user:
        return Response(401, "Unauthorized", headers=Headers(), body=b"Login required")
    connection.beacon_user = user
    return None


def _online_profiles(profiles):
    return [profiles[uid] for uid in state.online_ids() if uid in profiles]


async def handler(websocket):
    user = getattr(websocket, "beacon_user", None)
    if not user:
        await websocket.close(code=1008, reason="Unauthorized")
        return
    first_device = len(state.user_conns.get(user["id"], set())) == 0
    state.add_connection(websocket, user["id"])
    try:
        profiles = await asyncio.to_thread(db_users.all_profiles)
        chats = await asyncio.to_thread(chat_summaries, user["id"], profiles)
        blocked = await asyncio.to_thread(db_chats.blocked_users, user["id"])
        my = await asyncio.to_thread(db_users.list_profiles, user["id"])
        await send_obj(websocket, {
            "type": "welcome", "you": user, "chats": chats,
            "users": _online_profiles(profiles), "profiles": profiles,
            "blocked": blocked,
            "my_profiles": my["profiles"], "active_profile_id": my["active_profile_id"],
        })
        if first_device:
            await broadcast_all({"type": "user_joined", "user": user,
                                 "users": _online_profiles(profiles)})
            await push_chat_lists([uid for uid in state.online_ids() if uid != user["id"]], profiles)

        async for raw in websocket:
            try:
                msg = json.loads(raw)
            except json.JSONDecodeError:
                continue
            await route(websocket, user, msg)
    finally:
        info = state.remove_connection(websocket)
        if info and not state.user_conns.get(info["user_id"]):
            await asyncio.to_thread(db_users.set_last_seen, info["user_id"])
            profiles = await asyncio.to_thread(db_users.all_profiles)
            departed = profiles.get(info["user_id"])
            await broadcast_all({"type": "user_left", "user_id": info["user_id"],
                                 "user": departed,
                                 "users": _online_profiles(profiles)})


async def run_ws():
    ssl_context = None
    port = WS_PORT
    if SSL_ENABLED:
        import ssl
        ssl_context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        ssl_context.load_cert_chain(CERT_FILE, KEY_FILE)
        port = WSS_PORT
    async with serve(handler, "0.0.0.0", port, process_request=process_request, max_size=1 << 20, ssl=ssl_context):
        await asyncio.get_running_loop().create_future()
