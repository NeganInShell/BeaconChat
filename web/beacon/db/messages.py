"""Message storage, editing, deletion scopes, reactions and paginated history."""

import json
import time

from ..config import MAX_HISTORY_PAGE, MAX_TEXT
from ..state import uid
from .chats import get_chat, is_admin, member_role
from .core import connect, write_con


def _visible_clause(user_id):
    return (("m.deleted_all=0 AND NOT EXISTS("
             "SELECT 1 FROM deleted_for_user d WHERE d.message_id=m.id AND d.user_id=?)"), (user_id,))


def poll_view(msg_id, user_id=None):
    """Vote counts + per-user vote for a poll message."""
    con = connect()
    rows = con.execute("SELECT option_index, user_id FROM poll_votes WHERE message_id=?", (msg_id,)).fetchall()
    con.close()
    counts = {}
    my_vote = None
    for r in rows:
        counts[r["option_index"]] = counts.get(r["option_index"], 0) + 1
        if user_id and r["user_id"] == user_id:
            my_vote = r["option_index"]
    return {"counts": counts, "total": len(rows), "my_vote": my_vote}


def row_to_message(row, profiles, reactions=None, user_id=None):
    p = profiles.get(row["sender_id"], {})
    media = None if row["deleted_all"] else (json.loads(row["media_json"]) if row["media_json"] else None)
    m = {
        "id": row["id"], "chat_id": row["chat_id"], "sender": row["sender_id"],
        "sender_name": p.get("display_name", "؟"), "avatar": p.get("avatar", "👤"),
        "color": p.get("color", "#7c5cff"), "photo_url": p.get("photo_url", ""),
        "text": "" if row["deleted_all"] else row["text"],
        "media": media,
        "reply_to": row["reply_to"], "forward_from": row["forward_from"],
        "created_at": row["created_at"], "edited_at": row["edited_at"],
        "deleted": bool(row["deleted_all"]),
        "reactions": reactions or {},
        "encrypted": (None if row["deleted_all"] else (json.loads(row["encrypted"]) if row["encrypted"] else None)),
    }
    if media and media.get("kind") == "poll" and not row["deleted_all"]:
        view = poll_view(row["id"], user_id)
        opts = media.get("options", [])
        counts = view["counts"]
        counts_list = [counts.get(i, 0) for i in range(len(opts))]
        m["poll"] = {"question": media.get("question", ""),
                     "options": opts,
                     "counts": counts_list, "total": view["total"], "my_vote": view["my_vote"]}
    return m


def reactions_for(msg_id):
    con = connect()
    rows = con.execute("SELECT emoji,user_id FROM reactions WHERE message_id=?", (msg_id,)).fetchall()
    con.close()
    out = {}
    for r in rows:
        out.setdefault(r["emoji"], []).append(r["user_id"])
    return out


def add_message(chat_id, sender_id, text, media, reply_to, forward_from, profiles, encrypted=None):
    text = (text or "").strip()[:MAX_TEXT]
    if not text and not media and not forward_from and not encrypted:
        raise ValueError("پیام خالی است")
    encrypted_json = json.dumps(encrypted, ensure_ascii=False) if encrypted else None
    if reply_to:
        row = get_message(reply_to)
        if not row or row["chat_id"] != chat_id:
            raise ValueError("پیام پاسخ داده‌شده معتبر نیست")
    if forward_from:
        src = get_message(forward_from)
        sr = member_role(src["chat_id"], sender_id) if src else None
        if not src or not sr:
            raise ValueError("نمی‌توان این پیام را فوروارد کرد")
    mid = uid()
    now = time.time()
    with write_con() as con:
        con.execute("INSERT INTO messages(id,chat_id,sender_id,text,media_json,reply_to,forward_from,created_at,encrypted) "
                    "VALUES(?,?,?,?,?,?,?,?,?)",
                    (mid, chat_id, sender_id, text,
                     json.dumps(media, ensure_ascii=False) if media else None,
                     reply_to, forward_from, now, encrypted_json))
    with write_con() as con:
        con.execute("UPDATE chat_members SET last_read_at=? WHERE chat_id=? AND user_id=?",
                    (now, chat_id, sender_id))
    return row_to_message(get_message(mid), profiles, user_id=sender_id)


def get_message(msg_id):
    con = connect()
    row = con.execute("SELECT * FROM messages WHERE id=?", (msg_id,)).fetchone()
    con.close()
    return row


def edit_message(chat_id, msg_id, sender_id, text, profiles):
    text = (text or "").strip()[:MAX_TEXT]
    if not text:
        raise ValueError("متن ویرایش‌شده خالی است")
    with write_con() as con:
        cur = con.execute("UPDATE messages SET text=?,edited_at=? WHERE id=? AND chat_id=? "
                          "AND sender_id=? AND deleted_all=0", (text, time.time(), msg_id, chat_id, sender_id))
        if not cur.rowcount:
            return None
    return row_to_message(get_message(msg_id), profiles, reactions_for(msg_id), user_id=sender_id)


def delete_message(chat_id, msg_id, actor_id, scope="all"):
    row = get_message(msg_id)
    if not row or row["chat_id"] != chat_id:
        raise ValueError("پیام پیدا نشد")
    if scope == "me":
        with write_con() as con:
            con.execute("INSERT OR IGNORE INTO deleted_for_user(message_id,user_id) VALUES(?,?)",
                        (msg_id, actor_id))
        return {"id": msg_id, "chat_id": chat_id, "scope": "me", "user_id": actor_id}
    if row["sender_id"] != actor_id and not is_admin(chat_id, actor_id):
        raise ValueError("مجوز حذف این پیام را نداری")
    with write_con() as con:
        con.execute("UPDATE messages SET deleted_all=1 WHERE id=?", (msg_id,))
        con.execute("DELETE FROM reactions WHERE message_id=?", (msg_id,))
    return {"id": msg_id, "chat_id": chat_id, "scope": "all"}


def toggle_reaction(chat_id, msg_id, user_id, emoji, profiles):
    row = get_message(msg_id)
    if not row or row["chat_id"] != chat_id or row["deleted_all"]:
        raise ValueError("پیام پیدا نشد")
    emoji = (emoji or "").strip()[:8]
    if not emoji:
        raise ValueError("واکنش نامعتبر است")
    with write_con() as con:
        exists = con.execute("SELECT 1 FROM reactions WHERE message_id=? AND user_id=? AND emoji=?",
                             (msg_id, user_id, emoji)).fetchone()
        if exists:
            con.execute("DELETE FROM reactions WHERE message_id=? AND user_id=? AND emoji=?",
                        (msg_id, user_id, emoji))
        else:
            con.execute("INSERT INTO reactions(message_id,user_id,emoji) VALUES(?,?,?)",
                        (msg_id, user_id, emoji))
    return {"id": msg_id, "chat_id": chat_id, "reactions": reactions_for(msg_id)}


def _cursor(before):
    if before is None:
        return None
    if isinstance(before, dict):
        try:
            at = float(before.get("at") or 0)
        except (TypeError, ValueError):
            return None
        cid = str(before.get("id") or "")
        return (at, cid or None)
    try:
        return (float(before), None)
    except (TypeError, ValueError):
        return None


def history(chat_id, user_id, profiles, before=None, limit=MAX_HISTORY_PAGE):
    limit = max(1, min(int(limit or MAX_HISTORY_PAGE), MAX_HISTORY_PAGE))
    clause, args = _visible_clause(user_id)
    cursor = _cursor(before)
    if cursor:
        at, cid = cursor
        if cid:
            sql = ("SELECT m.* FROM messages m WHERE m.chat_id=? AND "
                   "(m.created_at<? OR (m.created_at=? AND m.id<?)) AND " + clause +
                   " ORDER BY m.created_at DESC, m.id DESC LIMIT ?")
            args = [chat_id, at, at, cid, user_id, limit + 1]
        else:
            sql = ("SELECT m.* FROM messages m WHERE m.chat_id=? AND m.created_at<? AND " + clause +
                   " ORDER BY m.created_at DESC, m.id DESC LIMIT ?")
            args = [chat_id, at, user_id, limit + 1]
    else:
        sql = ("SELECT m.* FROM messages m WHERE m.chat_id=? AND " + clause +
               " ORDER BY m.created_at DESC, m.id DESC LIMIT ?")
        args = [chat_id, user_id, limit + 1]
    con = connect()
    rows = con.execute(sql, args).fetchall()
    con.close()
    has_more = len(rows) > limit
    rows = rows[:limit]
    out = [row_to_message(r, profiles, reactions_for(r["id"]), user_id=user_id) for r in reversed(rows)]
    next_before = {"at": out[0]["created_at"], "id": out[0]["id"]} if out and has_more else None
    return out, has_more, next_before


def message_context(msg_id, user_id, profiles):
    """Resolve a message for reply/forward previews."""
    row = get_message(msg_id)
    if not row:
        return None
    clause, args = _visible_clause(user_id)
    con = connect()
    ok = con.execute("SELECT 1 FROM messages m WHERE m.id=? AND " + clause,
                     [msg_id, *args]).fetchone()
    con.close()
    return row_to_message(row, profiles, user_id=user_id) if ok else None


def _escape_like(s):
    return s.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def search_messages(chat_id, user_id, query, limit, profiles):
    query = (query or "").strip()
    if not query:
        return []
    limit = max(1, min(int(limit or 50), 50))
    clause, args = _visible_clause(user_id)
    con = connect()
    rows = con.execute(
        "SELECT m.* FROM messages m WHERE m.chat_id=? AND m.text LIKE ? ESCAPE '\\' AND " + clause +
        " ORDER BY m.created_at DESC, m.id DESC LIMIT ?",
        [chat_id, "%" + _escape_like(query) + "%", *args, limit]).fetchall()
    con.close()
    return [row_to_message(r, profiles, reactions_for(r["id"]), user_id=user_id) for r in rows]


def global_search(user_id, query, limit, profiles):
    """Search messages across every chat the user can see."""
    query = (query or "").strip()
    if not query:
        return []
    limit = max(1, min(int(limit or 20), 30))
    clause, args = _visible_clause(user_id)
    con = connect()
    rows = con.execute(
        "SELECT m.* FROM messages m WHERE m.text LIKE ? ESCAPE '\\' AND " + clause +
        " AND (m.chat_id='global' OR m.chat_id IN (SELECT chat_id FROM chat_members WHERE user_id=?))" +
        " ORDER BY m.created_at DESC, m.id DESC LIMIT ?",
        ["%" + _escape_like(query) + "%", *args, user_id, limit]).fetchall()
    con.close()
    return [row_to_message(r, profiles, reactions_for(r["id"]), user_id=user_id) for r in rows]


def add_poll(chat_id, sender_id, question, options, profiles):
    question = (question or "").strip()[:300]
    if not question:
        raise ValueError("سوال نظرسنجی خالی است")
    if not isinstance(options, list):
        raise TypeError("گزینه‌ها نامعتبر است")
    opts = []
    for o in options:
        o = str(o or "").strip()[:150]
        if o:
            opts.append(o)
    if len(opts) < 2:
        raise ValueError("حداقل دو گزینه لازم است")
    if len(opts) > 10:
        raise ValueError("حداکثر ۱۰ گزینه")
    mid = uid()
    now = time.time()
    media = {"kind": "poll", "question": question, "options": opts}
    with write_con() as con:
        con.execute("INSERT INTO messages(id,chat_id,sender_id,text,media_json,created_at) "
                    "VALUES(?,?,?,?,?,?)",
                    (mid, chat_id, sender_id, "", json.dumps(media, ensure_ascii=False), now))
        con.execute("UPDATE chat_members SET last_read_at=? WHERE chat_id=? AND user_id=?",
                    (now, chat_id, sender_id))
    return row_to_message(get_message(mid), profiles, user_id=sender_id)


def vote_poll(chat_id, msg_id, user_id, option_index, profiles):
    row = get_message(msg_id)
    if not row or row["chat_id"] != chat_id:
        raise ValueError("پیام پیدا نشد")
    media = json.loads(row["media_json"]) if row["media_json"] else None
    if not media or media.get("kind") != "poll" or row["deleted_all"]:
        raise ValueError("این یک نظرسنجی نیست")
    opts = media.get("options") or []
    try:
        idx = int(option_index)
    except (TypeError, ValueError):
        raise ValueError("گزینه نامعتبر است")
    if idx < 0 or idx >= len(opts):
        raise ValueError("گزینه نامعتبر است")
    with write_con() as con:
        con.execute("INSERT INTO poll_votes(message_id,user_id,option_index,created_at) VALUES(?,?,?,?) "
                    "ON CONFLICT(message_id,user_id) DO UPDATE SET option_index=excluded.option_index, "
                    "created_at=excluded.created_at",
                    (msg_id, user_id, idx, time.time()))
    return row_to_message(get_message(msg_id), profiles, user_id=user_id)


def saved_search(user_id, query, limit, profiles):
    query = (query or "").strip()
    if not query:
        return []
    limit = max(1, min(int(limit or 50), 50))
    clause, args = _visible_clause(user_id)
    con = connect()
    rows = con.execute(
        "SELECT m.* FROM saved s JOIN messages m ON m.id=s.message_id "
        "WHERE s.user_id=? AND m.text LIKE ? ESCAPE '\\' AND " + clause +
        " ORDER BY m.created_at DESC, m.id DESC LIMIT ?",
        [user_id, "%" + _escape_like(query) + "%", *args, limit]).fetchall()
    con.close()
    return [row_to_message(r, profiles, reactions_for(r["id"]), user_id=user_id) for r in rows]


def get_pinned_id(chat_id):
    con = connect()
    row = con.execute("SELECT message_id FROM pinned_messages WHERE chat_id=?", (chat_id,)).fetchone()
    con.close()
    return row["message_id"] if row else None


def pinned_message(chat_id, user_id, profiles):
    mid = get_pinned_id(chat_id)
    if not mid:
        return None
    row = get_message(mid)
    if not row or row["deleted_all"]:
        return None
    clause, args = _visible_clause(user_id)
    con = connect()
    ok = con.execute("SELECT 1 FROM messages m WHERE m.id=? AND " + clause,
                     [mid, *args]).fetchone()
    con.close()
    if not ok:
        return None
    return row_to_message(row, profiles, reactions_for(mid), user_id=user_id)


def pin_message(chat_id, msg_id, actor_id, profiles):
    chat = get_chat(chat_id)
    if not chat:
        raise ValueError("گفتگو پیدا نشد")
    if chat["type"] != "global":
        role = member_role(chat_id, actor_id)
        if role is None:
            raise ValueError("دسترسی به این گفتگو نداری")
        if chat["type"] in ("group", "channel") and role not in ("owner", "admin"):
            raise ValueError("فقط مالک یا ادمین می‌تواند پیام را پین کند")
    row = get_message(msg_id)
    if not row or row["chat_id"] != chat_id or row["deleted_all"]:
        raise ValueError("پیام پیدا نشد")
    clause, args = _visible_clause(actor_id)
    con = connect()
    ok = con.execute("SELECT 1 FROM messages m WHERE m.id=? AND " + clause,
                     [msg_id, *args]).fetchone()
    con.close()
    if not ok:
        raise ValueError("پیام پیدا نشد")
    with write_con() as con:
        con.execute("INSERT OR REPLACE INTO pinned_messages(chat_id, message_id, created_at) VALUES(?,?,?)",
                    (chat_id, msg_id, time.time()))
    return pinned_message(chat_id, actor_id, profiles)


def unpin_message(chat_id, actor_id):
    chat = get_chat(chat_id)
    if chat:
        if chat["type"] == "dm" and member_role(chat_id, actor_id) is None:
            raise ValueError("دسترسی به این گفتگو نداری")
        if chat["type"] in ("group", "channel") and member_role(chat_id, actor_id) not in ("owner", "admin"):
            raise ValueError("فقط مالک یا ادمین می‌تواند پیام پین‌شده را برداشته کند")
    with write_con() as con:
        con.execute("DELETE FROM pinned_messages WHERE chat_id=?", (chat_id,))


def clear_pin(chat_id):
    with write_con() as con:
        con.execute("DELETE FROM pinned_messages WHERE chat_id=?", (chat_id,))


def save_message(user_id, msg_id):
    row = get_message(msg_id)
    if not row or row["deleted_all"]:
        raise ValueError("پیام پیدا نشد")
    clause, args = _visible_clause(user_id)
    con = connect()
    ok = con.execute("SELECT 1 FROM messages m WHERE m.id=? AND " + clause,
                     [msg_id, *args]).fetchone()
    con.close()
    if not ok:
        raise ValueError("پیام پیدا نشد")
    with write_con() as con:
        con.execute("INSERT OR IGNORE INTO saved(user_id,message_id,created_at) VALUES(?,?,?)",
                    (user_id, msg_id, time.time()))


def unsave_message(user_id, msg_id):
    with write_con() as con:
        con.execute("DELETE FROM saved WHERE user_id=? AND message_id=?", (user_id, msg_id))


def saved_messages(user_id, profiles):
    clause, args = _visible_clause(user_id)
    con = connect()
    rows = con.execute(
        "SELECT m.* FROM saved s JOIN messages m ON m.id=s.message_id "
        "WHERE s.user_id=? AND " + clause + " ORDER BY s.created_at DESC LIMIT ?",
        [user_id, *args, MAX_HISTORY_PAGE]).fetchall()
    con.close()
    return [row_to_message(r, profiles, reactions_for(r["id"]), user_id=user_id) for r in rows]
