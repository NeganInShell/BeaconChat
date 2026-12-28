"""Password hashing, token utilities, rate limiting and upload safety."""

import hashlib
import hmac
import os
import re
import secrets
import time

from .config import RATE_MAX, RATE_WINDOW

USERNAME_RE = re.compile(r"^[a-z0-9_.-]{3,24}$")

MAGIC = [
    (b"\xff\xd8\xff", "image", "image/jpeg"),
    (b"\x89PNG\r\n\x1a\n", "image", "image/png"),
    (b"GIF87a", "image", "image/gif"),
    (b"GIF89a", "image", "image/gif"),
    (b"RIFF", "video", "video/webm"),
    (b"\x1a\x45\xdf\xa3", "video", "video/webm"),
    (b"\x00\x00\x00\x18ftyp", "video", "video/mp4"),
    (b"OggS", "audio", "audio/ogg"),
    (b"ID3", "audio", "audio/mpeg"),
    (b"RIFF", "audio", "audio/wav"),
    (b"%PDF", "file", "application/pdf"),
    (b"PK\x03\x04", "file", "application/zip"),
]


def hash_password(password):
    salt = os.urandom(16)
    dk = hashlib.scrypt(password.encode("utf-8"), salt=salt, n=16384, r=8, p=1, dklen=32)
    return "scrypt$16384$8$1$" + salt.hex() + "$" + dk.hex()


def verify_password(password, stored):
    if not stored:
        return False
    try:
        scheme, n, r, p, salt_hex, dk_hex = stored.split("$")
        if scheme != "scrypt":
            return False
        dk = hashlib.scrypt(password.encode("utf-8"), salt=bytes.fromhex(salt_hex),
                            n=int(n), r=int(r), p=int(p), dklen=len(bytes.fromhex(dk_hex)))
        return hmac.compare_digest(dk.hex(), dk_hex)
    except (ValueError, TypeError):
        return False


def new_token():
    return secrets.token_urlsafe(32)


def token_hash(token):
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def norm_username(raw):
    s = (raw or "").strip().lower()
    return s if USERNAME_RE.match(s) else None


def sniff_media(filename, head):
    """Return (kind, mime) based on file signature; never trust client MIME alone."""
    ext = os.path.splitext(filename)[1].lower()
    if ext == ".svg":
        return "file", "image/svg+xml"
    if head.startswith(b"RIFF") and head[8:12] == b"WAVE":
        return "audio", "audio/wav"
    if head.startswith(b"\x1a\x45\xdf\xa3") and head[8:12] == b"EVM ":
        return "audio", "audio/webm"
    for sig, kind, mime in MAGIC:
        if head.startswith(sig):
            return kind, mime
    if ext in {".mp3", ".wav", ".ogg", ".m4a"}:
        return "audio", "application/octet-stream"
    if ext in {".mp4", ".webm", ".mov", ".mkv", ".avi"}:
        return "video", "application/octet-stream"
    if ext in {".txt", ".md", ".csv"}:
        return "file", "text/plain; charset=utf-8"
    return "file", "application/octet-stream"


class RateLimiter:
    """Sliding-window counter per key (IP or user id)."""

    def __init__(self, window=RATE_WINDOW, limit=RATE_MAX):
        self.window = window
        self.limit = limit
        self.hits = {}

    def allow(self, key):
        now = time.monotonic()
        bucket = [t for t in self.hits.get(key, []) if now - t < self.window]
        if len(bucket) >= self.limit:
            self.hits[key] = bucket
            return False
        bucket.append(now)
        self.hits[key] = bucket
        return True
