"""Chat rooms, memberships, roles, unread counters and blocking."""

import time

from ..config import GLOBAL_CHAT
from ..state import uid
from .core import connect, write_con


def get_chat(chat_id):
    con = connect()
    row = con.execute("SELECT * FROM chats WHERE id=?", (chat_id,)).fetchone()
    con.close()
    return dict(row) if row else None


def member_role(chat_id, user_id):
    con = connect()
    row = con.execute("SELECT role FROM chat_members WHERE chat_id=? AND user_id=?",
                      (chat_id, user_id)).fetchone()
    con.close()
    return row["role"] if row else None


def can_write(chat_id, user_id):
    if chat_id == GLOBAL_CHAT:
        con = connect()
        ok = con.execute("SELECT 1 FROM users WHERE id=?", (user_id,)).fetchone()
        con.close()
        return bool(ok)
    return member_role(chat_id, user_id) is not None


def is_admin(chat_id, user_id):
    return member_role(chat_id, user_id) in ("owner", "admin")


def chat_member_ids(chat_id):
    con = connect()
    rows = con.execute("SELECT user_id FROM chat_members WHERE chat_id=?", (chat_id,)).fetchall()
    con.close()
    return [r["user_id"] for r in rows]


def visible_recipients(chat_id):
    """Member ids with no block relationship to the chat's sender context."""
    return chat_member_ids(chat_id)


def is_blocked(a, b):
    con = connect()
    row = con.execute("SELECT 1 FROM blocks WHERE (blocker_id=? AND blocked_id=?) OR "
                      "(blocker_id=? AND blocked_id=?)", (a, b, b, a)).fetchone()
    con.close()
    return bool(row)


def block_user(blocker_id, blocked_id):
    if blocker_id == blocked_id:
        return
    with write_con() as con:
        con.execute("INSERT OR IGNORE INTO blocks(blocker_id,blocked_id) VALUES(?,?)",
                    (blocker_id, blocked_id))


def unblock_user(blocker_id, blocked_id):
    with write_con() as con:
        con.execute("DELETE FROM blocks WHERE blocker_id=? AND blocked_id=?", (blocker_id, blocked_id))


def blocked_users(user_id):
    """Ids of users blocked by or blocking this user."""
    con = connect()
    rows = con.execute("SELECT blocker_id,blocked_id FROM blocks WHERE blocker_id=? OR blocked_id=?",
                      (user_id, user_id)).fetchall()
    con.close()
    out = set()
    for r in rows:
        out.add(r["blocked_id"] if r["blocker_id"] == user_id else r["blocker_id"])
    return sorted(out)


def chat_summaries(user_id, profiles):
    con = connect()
    rows = con.execute(
        "SELECT c.*,m.role,m.last_read_at,m.pinned,m.muted,m.muted_until FROM chat_members cm "
        "JOIN chats c ON c.id=cm.chat_id JOIN chat_members m ON m.chat_id=c.id AND m.user_id=? "
        "WHERE cm.user_id=? ORDER BY m.pinned DESC,c.created_at ASC", (user_id, user_id)).fetchall()
    out = []
    for r in rows:
        cid = r["id"]
        last = con.execute(
            "SELECT msg.text,msg.media_json,msg.encrypted,msg.created_at,msg.sender_id,"
            "COALESCE(p.display_name, u.display_name) AS display_name "
            "FROM messages msg JOIN users u ON u.id=msg.sender_id "
            "LEFT JOIN user_profiles p ON p.id=u.active_profile_id "
            "WHERE msg.chat_id=? AND msg.deleted_all=0 "
            "AND NOT EXISTS(SELECT 1 FROM deleted_for_user d WHERE d.message_id=msg.id AND d.user_id=?) "
            "ORDER BY msg.created_at DESC LIMIT 1", (cid, user_id)).fetchone()
        unread = con.execute(
            "SELECT COUNT(*) FROM messages msg WHERE msg.chat_id=? AND msg.sender_id!=? "
            "AND msg.created_at>? AND msg.deleted_all=0 "
            "AND NOT EXISTS(SELECT 1 FROM deleted_for_user d WHERE d.message_id=msg.id AND d.user_id=?)",
            (cid, user_id, r["last_read_at"], user_id)).fetchone()[0]
        members = [x["user_id"] for x in con.execute(
            "SELECT user_id FROM chat_members WHERE chat_id=?", (cid,)).fetchall()]
        muted_until = float(r["muted_until"] or 0)
        muted = bool(r["muted"])
        if muted and muted_until and muted_until <= time.time():
            muted = False
            muted_until = 0
        summ = {
            "id": cid, "type": r["type"], "name": r["name"], "owner": r["owner_id"],
            "role": r["role"], "pinned": bool(r["pinned"]), "muted": muted,
            "muted_until": muted_until,
            "members": members, "unread": unread,
            "last_at": last["created_at"] if last else r["created_at"],
            "preview": (last["text"] or ("🔒 پیام رمزنگاری‌شده" if last["encrypted"] else ("📎 فایل" if last["media_json"] else ""))) if last else "",
        }
        if r["type"] == "dm":
            other = next((m for m in members if m != user_id), None)
            summ["other"] = other
            summ["name"] = profiles[other]["display_name"] if other in profiles else "گفتگو"
        out.append(summ)
    saved_count = con.execute("SELECT COUNT(*) FROM saved WHERE user_id=?", (user_id,)).fetchone()[0]
    if saved_count:
        last = con.execute(
            "SELECT msg.text,msg.media_json,msg.encrypted,msg.created_at FROM saved s "
            "JOIN messages msg ON msg.id=s.message_id WHERE s.user_id=? AND msg.deleted_all=0 "
            "ORDER BY s.created_at DESC LIMIT 1", (user_id,)).fetchone()
        out.append({
            "id": "saved", "type": "saved", "name": "ذخیره‌شدگان", "owner": user_id,
            "role": "owner", "pinned": True, "muted": False, "muted_until": 0,
            "members": [user_id], "unread": 0,
            "last_at": last["created_at"] if last else 0,
            "preview": (last["text"] or ("🔒 پیام رمزنگاری‌شده" if last["encrypted"] else ("📎 فایل" if last["media_json"] else ""))) if last else "",
        })
    con.close()
    return out


def open_dm(a, b, profiles):
    if a == b or b not in profiles or is_blocked(a, b):
        raise ValueError("امکان بازکردن این گفتگو وجود ندارد")
    dm_key = ":".join(sorted([a, b]))
    con = connect()
    row = con.execute("SELECT id FROM chats WHERE dm_key=?", (dm_key,)).fetchone()
    con.close()
    if row:
        return row["id"]
    cid = "dm:" + uid()[:12]
    now = time.time()
    with write_con() as con:
        con.execute("INSERT OR IGNORE INTO chats(id,type,name,dm_key,created_at) VALUES(?,?,?,?,?)",
                    (cid, "dm", profiles[b]["display_name"], dm_key, now))
        for user_id in (a, b):
            con.execute("INSERT OR IGNORE INTO chat_members(chat_id,user_id,role,joined_at) "
                        "VALUES(?,?,'member',?)", (cid, user_id, now))
    return cid


def create_group(owner_id, name, member_ids, profiles):
    name = (name or "گروه").strip()[:40] or "گروه"
    cid = "grp:" + uid()[:12]
    now = time.time()
    valid = [m for m in dict.fromkeys(member_ids) if m != owner_id and m in profiles and not is_blocked(owner_id, m)]
    with write_con() as con:
        con.execute("INSERT INTO chats(id,type,name,owner_id,created_at) VALUES(?,'group',?,?,?)",
                    (cid, name, owner_id, now))
        con.execute("INSERT INTO chat_members(chat_id,user_id,role,joined_at) VALUES(?,?,'owner',?)",
                    (cid, owner_id, now))
        for user_id in valid[:50]:
            con.execute("INSERT INTO chat_members(chat_id,user_id,role,joined_at) VALUES(?,?,'member',?)",
                        (cid, user_id, now))
    return cid


def create_channel(owner_id, name, profiles):
    name = (name or "کانال").strip()[:40] or "کانال"
    cid = "chan:" + uid()[:12]
    now = time.time()
    with write_con() as con:
        con.execute("INSERT INTO chats(id,type,name,owner_id,created_at) VALUES(?,'channel',?,?,?)",
                    (cid, name, owner_id, now))
        con.execute("INSERT INTO chat_members(chat_id,user_id,role,joined_at) VALUES(?,?,'owner',?)",
                    (cid, owner_id, now))
    return cid


def subscribe_channel(chat_id, user_id):
    chat = get_chat(chat_id)
    if not chat or chat["type"] != "channel":
        raise ValueError("این گفتگو کانال نیست")
    if member_role(chat_id, user_id):
        return False
    with write_con() as con:
        con.execute("INSERT INTO chat_members(chat_id,user_id,role,joined_at) VALUES(?,?,'member',?)",
                    (chat_id, user_id, time.time()))
    return True


def unsubscribe_channel(chat_id, user_id):
    chat = get_chat(chat_id)
    if not chat or chat["type"] != "channel":
        raise ValueError("این گفتگو کانال نیست")
    role = member_role(chat_id, user_id)
    if not role:
        return {"removed": False, "deleted_channel": False}
    deleted_channel = role == "owner"
    with write_con() as con:
        con.execute("DELETE FROM chat_members WHERE chat_id=? AND user_id=?", (chat_id, user_id))
        if deleted_channel:
            con.execute("DELETE FROM chats WHERE id=?", (chat_id,))
    return {"removed": True, "deleted_channel": deleted_channel}


def list_channels(user_id):
    con = connect()
    rows = con.execute(
        "SELECT c.id, c.name, c.owner_id, c.created_at, "
        "COUNT(cm.user_id) AS followers, "
        "EXISTS(SELECT 1 FROM chat_members s WHERE s.chat_id=c.id AND s.user_id=?) AS subscribed "
        "FROM chats c LEFT JOIN chat_members cm ON cm.chat_id=c.id "
        "WHERE c.type='channel' GROUP BY c.id ORDER BY c.created_at DESC",
        (user_id,)).fetchall()
    con.close()
    return [{
        "id": r["id"], "name": r["name"], "owner_id": r["owner_id"],
        "followers": r["followers"], "subscribed": bool(r["subscribed"]),
        "created_at": r["created_at"],
    } for r in rows]


def channel_follower_count(chat_id):
    con = connect()
    row = con.execute("SELECT COUNT(*) FROM chat_members WHERE chat_id=?", (chat_id,)).fetchone()
    con.close()
    return row[0]


def add_member(chat_id, actor_id, target_id, profiles):
    chat = get_chat(chat_id)
    if not chat or chat["type"] != "group" or not is_admin(chat_id, actor_id):
        raise ValueError("مجوز اضافه‌کردن عضو را نداری")
    if target_id not in profiles or member_role(chat_id, target_id) or is_blocked(actor_id, target_id):
        raise ValueError("نمی‌توان این کاربر را اضافه کرد")
    with write_con() as con:
        con.execute("INSERT INTO chat_members(chat_id,user_id,role,joined_at) VALUES(?,?,'member',?)",
                    (chat_id, target_id, time.time()))
    return profiles[target_id]["display_name"]


def leave_or_remove(chat_id, actor_id, target_id=None):
    chat = get_chat(chat_id)
    if not chat or chat["type"] == "global":
        return None
    target = target_id or actor_id
    if target != actor_id and not is_admin(chat_id, actor_id):
        raise ValueError("مجوز حذف عضو را نداری")
    role = member_role(chat_id, target)
    if not role:
        return None
    with write_con() as con:
        con.execute("DELETE FROM chat_members WHERE chat_id=? AND user_id=?", (chat_id, target))
        if role == "owner":
            nxt = con.execute("SELECT user_id FROM chat_members WHERE chat_id=? ORDER BY "
                              "CASE role WHEN 'admin' THEN 0 ELSE 1 END, joined_at LIMIT 1",
                              (chat_id,)).fetchone()
            if nxt:
                con.execute("UPDATE chats SET owner_id=? WHERE id=?", (nxt["user_id"], chat_id))
                con.execute("UPDATE chat_members SET role='owner' WHERE chat_id=? AND user_id=?",
                            (chat_id, nxt["user_id"]))
            else:
                con.execute("DELETE FROM chats WHERE id=?", (chat_id,))
    return target


def set_group_admin(chat_id, actor_id, target_id, make_admin):
    """Grant/revoke admin for a group member. Owner-only. Owner is immutable."""
    chat = get_chat(chat_id)
    if not chat or chat["type"] != "group":
        raise ValueError("این گفتگو گروه نیست")
    if member_role(chat_id, actor_id) != "owner":
        raise ValueError("فقط مالک گروه می‌تواند نقش ادمین را تغییر دهد")
    role = member_role(chat_id, target_id)
    if not role:
        raise ValueError("این کاربر در گروه عضو نیست")
    if role == "owner":
        raise ValueError("مالک گروه را نمی‌توان به ادمین تغییر داد")
    if make_admin and role == "admin":
        return False
    if not make_admin and role != "admin":
        raise ValueError("این کاربر ادمین نیست")
    with write_con() as con:
        con.execute("UPDATE chat_members SET role=? WHERE chat_id=? AND user_id=?",
                    ("admin" if make_admin else "member", chat_id, target_id))
    return True


def group_members(chat_id, profiles):
    """Members of a group with roles, ordered owner > admin > member, then joined_at."""
    con = connect()
    rows = con.execute(
        "SELECT cm.user_id, cm.role, cm.joined_at FROM chat_members cm "
        "WHERE cm.chat_id=? ORDER BY CASE cm.role WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 ELSE 2 END, cm.joined_at ASC",
        (chat_id,)).fetchall()
    con.close()
    out = []
    for r in rows:
        u = profiles.get(r["user_id"])
        out.append({
            "user_id": r["user_id"],
            "role": r["role"],
            "username": u["username"] if u else "",
            "display_name": u["display_name"] if u else "؟",
            "avatar": u["avatar"] if u else "👤",
            "color": u["color"] if u else "#7c5cff",
            "photo_url": u.get("photo_url", "") if u else "",
            "joined_at": r["joined_at"],
        })
    return out


def set_read(chat_id, user_id, up_to):
    with write_con() as con:
        con.execute("UPDATE chat_members SET last_read_at=MAX(last_read_at,?) "
                    "WHERE chat_id=? AND user_id=?", (float(up_to or time.time()), chat_id, user_id))


def set_flags(chat_id, user_id, pinned=None, muted=None, muted_until=None):
    updates, args = [], []
    if pinned is not None:
        updates.append("pinned=?"); args.append(1 if pinned else 0)
    if muted is not None:
        updates.append("muted=?"); args.append(1 if muted else 0)
        if muted:
            # muted_until: 0 means forever unless explicitly provided
            if muted_until is not None:
                updates.append("muted_until=?"); args.append(float(muted_until))
        else:
            updates.append("muted_until=?"); args.append(0)
    if muted is None and muted_until is not None:
        updates.append("muted_until=?"); args.append(float(muted_until))
    if not updates:
        return
    with write_con() as con:
        con.execute("UPDATE chat_members SET " + ",".join(updates) + " WHERE chat_id=? AND user_id=?",
                    [*args, chat_id, user_id])
