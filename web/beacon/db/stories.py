"""Stories: 24-hour expiring text/image posts, one active story per user."""

import json
import time

from ..state import uid
from .core import connect, write_con

STORY_TTL = 24 * 60 * 60
MAX_TEXT = 1000


def _public_story(row, profiles):
    media = None
    if row["media_json"]:
        try:
            media = json.loads(row["media_json"])
        except json.JSONDecodeError:
            media = None
    prof = profiles.get(row["user_id"]) or {}
    return {
        "id": row["id"],
        "user_id": row["user_id"],
        "text": row["text"] or "",
        "media": media,
        "created_at": row["created_at"],
        "expires_at": row["expires_at"],
        "display_name": prof.get("display_name") or row["user_id"],
        "avatar": prof.get("avatar") or "🦊",
        "color": prof.get("color") or "#48dbfb",
        "photo_url": prof.get("photo_url") or "",
    }


def add_story(user_id, text, media, profiles):
    text = (text or "").strip()[:MAX_TEXT]
    if media is not None:
        if not isinstance(media, dict):
            raise ValueError("استوری نامعتبر است")
        kind = media.get("kind")
        if kind == "image":
            url = str(media.get("url") or "")
            if not url.startswith("/uploads/") or ".." in url:
                raise ValueError("پیوست نامعتبر است")
            media = {"kind": "image", "url": url, "name": str(media.get("name") or "عکس")[:120],
                     "size": int(media.get("size") or 0)}
        else:
            raise ValueError("نوع استوری معتبر نیست")
    elif not text:
        raise ValueError("متن استوری را بنویسید")
    now = time.time()
    sid = uid()
    with write_con() as con:
        # one active story per user: replace any previous active story
        con.execute("DELETE FROM stories WHERE user_id=?", (user_id,))
        con.execute("INSERT INTO stories(id,user_id,text,media_json,created_at,expires_at) VALUES(?,?,?,?,?,?)",
                    (sid, user_id, text, json.dumps(media, ensure_ascii=False) if media else None,
                     now, now + STORY_TTL))
    row = con_row(sid)
    return _public_story(row, profiles)


def con_row(story_id):
    con = connect()
    row = con.execute("SELECT * FROM stories WHERE id=?", (story_id,)).fetchone()
    con.close()
    return row


def active_stories(profiles):
    con = connect()
    rows = con.execute(
        "SELECT s.* FROM stories s WHERE s.expires_at > ? ORDER BY s.created_at DESC",
        (time.time(),)).fetchall()
    con.close()
    out = {}
    for row in rows:
        if row["user_id"] not in out:
            out[row["user_id"]] = _public_story(row, profiles)
    return list(out.values())


def get_story(story_id, profiles):
    row = con_row(story_id)
    if not row:
        return None
    if row["expires_at"] <= time.time():
        return None
    return _public_story(row, profiles)


def delete_story(story_id, user_id):
    row = con_row(story_id)
    if not row or row["user_id"] != user_id:
        raise ValueError("استوری معتبر نیست")
    with write_con() as con:
        con.execute("DELETE FROM stories WHERE id=?", (story_id,))
    return True


def cleanup_expired():
    with write_con() as con:
        con.execute("DELETE FROM stories WHERE expires_at <= ?", (time.time(),))
