"""Inbound WebSocket validation, rate limiting and routing."""

from ..delivery import send_obj
from ..security import RateLimiter
from . import calls as call_handlers
from . import channels as channel_handlers
from . import chats as chat_handlers
from . import keys as key_handlers
from . import messages as msg_handlers
from . import profiles as profile_handlers
from . import stories as story_handlers

HANDLERS = {
    "history": msg_handlers.handle_history,
    "message": msg_handlers.handle_message,
    "edit": msg_handlers.handle_edit,
    "delete": msg_handlers.handle_delete,
    "react": msg_handlers.handle_react,
    "read": msg_handlers.handle_read,
    "typing": msg_handlers.handle_typing,
    "search": msg_handlers.handle_search,
    "poll": msg_handlers.handle_poll,
    "poll-vote": msg_handlers.handle_poll_vote,
    "message-pin": msg_handlers.handle_message_pin,
    "message-unpin": msg_handlers.handle_message_unpin,
    "pinned-get": msg_handlers.handle_pinned_get,
    "save": msg_handlers.handle_save,
    "unsave": msg_handlers.handle_unsave,
    "dm-open": chat_handlers.handle_dm_open,
    "group-create": chat_handlers.handle_group_create,
    "group-add": chat_handlers.handle_group_add,
    "group-remove": chat_handlers.handle_group_remove,
    "group-leave": chat_handlers.handle_group_leave,
    "chat-flags": chat_handlers.handle_chat_flags,
    "group-grant-admin": chat_handlers.handle_group_grant_admin,
    "group-revoke-admin": chat_handlers.handle_group_revoke_admin,
    "group-members": chat_handlers.handle_group_members,
    "profile-update": profile_handlers.handle_profile_update,
    "profile-add": profile_handlers.handle_profile_add,
    "profile-switch": profile_handlers.handle_profile_switch,
    "profile-delete": profile_handlers.handle_profile_delete,
    "channel-create": channel_handlers.handle_channel_create,
    "channel-subscribe": channel_handlers.handle_channel_subscribe,
    "channel-unsubscribe": channel_handlers.handle_channel_unsubscribe,
    "channel-list": channel_handlers.handle_channel_list,
    "block": chat_handlers.handle_block,
    "story-create": story_handlers.handle_story_create,
    "stories-list": story_handlers.handle_stories_list,
    "story-view": story_handlers.handle_story_view,
    "story-delete": story_handlers.handle_story_delete,
    "story-reply": story_handlers.handle_story_reply,
    "unblock": chat_handlers.handle_unblock,
    "call-offer": call_handlers.handle_call_offer,
    "call-answer": call_handlers.handle_call_answer,
    "call-ice": call_handlers.handle_call_ice,
    "call-end": call_handlers.handle_call_end,
    "call-cancel": call_handlers.handle_call_cancel,
    "set-public-key": key_handlers.handle_set_public_key,
}

limiter = RateLimiter()


async def route(ws, user, msg):
    if not isinstance(msg, dict):
        return
    mtype = msg.get("type", "")
    # Typing indicators are high-frequency and carry no data; exempt from the limiter.
    if mtype != "typing" and not limiter.allow(user["id"]):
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
