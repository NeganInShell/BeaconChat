"""E2EE public-key registration handler."""

import asyncio

from ..db import users as db_users
from ..delivery import broadcast_all


def _valid_public_key(key):
    if not isinstance(key, str) or not (32 <= len(key) <= 512):
        raise ValueError("کلید عمومی نامعتبر است")
    try:
        import base64
        raw = base64.b64decode(key, validate=True)
    except ValueError:
        raise ValueError("کلید عمومی نامعتبر است")
    if len(raw) != 65:  # P-256 uncompressed point
        raise ValueError("کلید عمومی نامعتبر است")
    return key


async def handle_set_public_key(ws, user, msg):
    key = _valid_public_key(msg.get("public_key"))
    updated = await asyncio.to_thread(db_users.set_public_key, user["id"], key)
    # Push the fresh profile (with public_key) to everyone so they can encrypt to us.
    await broadcast_all({"type": "profile", "user": updated})
