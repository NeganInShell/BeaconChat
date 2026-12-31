"""Static configuration, paths and protocol constants."""

import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STATIC_DIR = os.path.join(ROOT, "static")
UPLOAD_DIR = os.path.join(ROOT, "uploads")
DB_PATH = os.path.join(ROOT, "chat.db")
os.makedirs(UPLOAD_DIR, exist_ok=True)

HTTP_PORT = 8080
WS_PORT = 8765
HTTPS_PORT = 8443
WSS_PORT = 8766
SSL_ENABLED = os.environ.get("BEACON_SSL", "0") == "1"
CERT_DIR = os.path.join(ROOT, ".cert")
CERT_FILE = os.path.join(CERT_DIR, "cert.pem")
KEY_FILE = os.path.join(CERT_DIR, "key.pem")
SCHEMA_VERSION = 11
MAX_UPLOAD = 60 * 1024 * 1024
MAX_TEXT = 4000
MAX_HISTORY_PAGE = 100
SESSION_TTL = 30 * 24 * 3600
SESSION_COOKIE = "beacon_session"
RATE_WINDOW = 10
RATE_MAX = 60
AUTH_RATE_WINDOW = 60
AUTH_RATE_MAX = 10
GLOBAL_CHAT = "global"

COLORS = [
    "#ff5e7e", "#ff9f43", "#feca57", "#1dd1a1", "#48dbfb",
    "#54a0ff", "#5f27cd", "#ff6b9d", "#00d2d3", "#c8d6e5",
    "#ee5253", "#10ac84", "#576574", "#f368e0", "#0abde3",
    "#ff793f", "#33d9b2", "#a29bfe", "#fd79a8", "#74b9ff",
    "#e17055", "#00cec9", "#6c5ce7", "#fab1a0", "#55efc4",
]

AVATARS = ["🦊", "🐱", "🐶", "🦁", "🐯", "🐼", "🐨", "🐸", "🐵", "🦄",
           "👽", "🤖", "💀", "🔥", "⚡", "🌟", "🍕", "🎧", "🚀", "👻"]

CONTENT_TYPES = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".ico": "image/x-icon",
    ".json": "application/json",
}

ALLOWED_EXT = {
    ".jpg", ".jpeg", ".png", ".gif", ".webp", ".svg", ".bmp", ".ico",
    ".mp4", ".webm", ".ogg", ".mov", ".mkv", ".avi", ".mp3", ".wav", ".m4a",
    ".pdf", ".zip", ".txt", ".md", ".csv", ".doc", ".docx", ".xls", ".xlsx",
    ".bin", ".enc",
}

# Extensions rendered inline in the browser; anything else is force-downloaded.
INLINE_EXT = {".jpg", ".jpeg", ".png", ".gif", ".webp", ".bmp", ".ico",
              ".mp4", ".webm", ".ogg", ".mp3", ".wav", ".m4a", ".pdf"}

ALLOWED_MIME_PREFIX = ("image/", "video/", "audio/", "text/plain",
                       "application/pdf", "application/zip", "application/octet-stream")
