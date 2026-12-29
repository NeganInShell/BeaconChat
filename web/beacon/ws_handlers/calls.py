"""WebRTC call signaling relay (no persistent storage)."""

import asyncio

from .. import state
from ..db import users as db_users
from ..delivery import send_to_user

CALL_KINDS = ("audio", "video")


async def _validate_target(user, msg):
    target_id = msg.get("target")
    if not isinstance(target_id, str) or not target_id.strip():
        raise ValueError("هدف تماس نامعتبر است")
    target_id = target_id.strip()
    if target_id == user["id"]:
        raise ValueError("نمی‌توانی با خودت تماس بگیرید")
    target = await asyncio.to_thread(db_users.user_by_id, target_id)
    if not target:
        raise ValueError("کاربر هدف یافت نشد")
    return target_id


def _validate_offer(offer):
    if not isinstance(offer, dict):
        raise TypeError("پیشنهاد تماس نامعتبر است")
    if offer.get("type") != "offer" or not isinstance(offer.get("sdp"), str) or not offer["sdp"]:
        raise ValueError("پیشنهاد تماس نامعتبر است")
    return {"type": "offer", "sdp": offer["sdp"]}


def _validate_answer(answer):
    if not isinstance(answer, dict):
        raise TypeError("پاسخ تماس نامعتبر است")
    if answer.get("type") != "answer" or not isinstance(answer.get("sdp"), str) or not answer["sdp"]:
        raise ValueError("پاسخ تماس نامعتبر است")
    return {"type": "answer", "sdp": answer["sdp"]}


async def handle_call_offer(ws, user, msg):
    target_id = await _validate_target(user, msg)
    kind = msg.get("kind")
    if kind not in CALL_KINDS:
        raise ValueError("نوع تماس نامعتبر است")
    if target_id not in state.online_ids():
        raise ValueError("کاربر هدف آنلاین نیست")
    offer = _validate_offer(msg.get("offer"))
    await send_to_user(target_id, {"type": "call-offer", "from": user["id"], "kind": kind, "offer": offer})


async def handle_call_answer(ws, user, msg):
    target_id = await _validate_target(user, msg)
    answer = _validate_answer(msg.get("answer"))
    await send_to_user(target_id, {"type": "call-answer", "from": user["id"], "answer": answer})


async def handle_call_ice(ws, user, msg):
    target_id = await _validate_target(user, msg)
    candidate = msg.get("candidate")
    if candidate is not None and not isinstance(candidate, dict):
        raise ValueError("ICE candidate نامعتبر است")
    await send_to_user(target_id, {"type": "call-ice", "from": user["id"], "candidate": candidate})


async def handle_call_end(ws, user, msg):
    target_id = await _validate_target(user, msg)
    await send_to_user(target_id, {"type": "call-end", "from": user["id"]})


async def handle_call_cancel(ws, user, msg):
    target_id = await _validate_target(user, msg)
    await send_to_user(target_id, {"type": "call-cancel", "from": user["id"]})
