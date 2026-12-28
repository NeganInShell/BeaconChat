"""In-memory connection registry and shared helpers."""

import socket
import uuid
from datetime import datetime

connections = {}   # ws -> {"user_id": str, "device": str}
user_conns = {}    # user_id -> set(ws)


def uid():
    return uuid.uuid4().hex


def now_str():
    return datetime.now().strftime("%H:%M")


def get_local_ip():
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("8.8.8.8", 80))
        return s.getsockname()[0]
    except OSError:
        return "127.0.0.1"
    finally:
        s.close()


def add_connection(ws, user_id, device=""):
    connections[ws] = {"user_id": user_id, "device": device}
    user_conns.setdefault(user_id, set()).add(ws)


def remove_connection(ws):
    info = connections.pop(ws, None)
    if not info:
        return None
    socks = user_conns.get(info["user_id"])
    if socks:
        socks.discard(ws)
        if not socks:
            user_conns.pop(info["user_id"], None)
    return info


def online_ids():
    return set(user_conns.keys())
