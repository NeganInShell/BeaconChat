"""Inbound WebSocket validation, rate limiting and routing."""

from ..delivery import send_obj
from ..security import RateLimiter
from . import chats as chat_handlers
from . import messages as msg_handlers
from . import profiles as profile_handlers

HANDLERS = {
    "history": msg_handlers.handle_history,
    "message": msg_handlers.handle_message,
    "edit": msg_handlers.handle_edit,
    "delete": msg_handlers.handle_delete,
    "react": msg_handlers.handle_react,
    "read": msg_handlers.handle_read,
    "typing": msg_handlers.handle_typing,
    "search": msg_handlers.handle_search,
    "save": msg_handlers.handle_save,
    "unsave": msg_handlers.handle_unsave,
    "dm-open": chat_handlers.handle_dm_open,
    "group-create": chat_handlers.handle_group_create,
    "group-add": chat_handlers.handle_group_add,
    "group-remove": chat_handlers.handle_group_remove,
    "group-leave": chat_handlers.handle_group_leave,
    "chat-flags": chat_handlers.handle_chat_flags,
    "profile-update": profile_handlers.handle_profile_update,
}

limiter = RateLimiter()


async def route(ws, user, msg):
    if not isinstance(msg, dict):
        return
    if not limiter.allow(user["id"]):
        await send_obj(ws, {"type": "error", "text": "خیلی سریع درخواست میفرستی، کمی صبر کن"})
        return
    handler = HANDLERS.get(msg.get("type", ""))
    if handler is None:
        await send_obj(ws, {"type": "error", "text": "دستور ناشناخته"})
        return
    try:
        await handler(ws, user, msg)
    except (ValueError, TypeError) as exc:
        await send_obj(ws, {"type": "error", "text": str(exc)})
