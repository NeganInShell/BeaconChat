"""User accounts, profiles and authentication sessions."""

import random
import time

from ..config import AVATARS, COLORS, GLOBAL_CHAT, SESSION_TTL
from ..security import hash_password, new_token, norm_username, token_hash
from ..state import uid
from .core import connect, write_lock

MAX_PROFILES = 10


def _profile_dict(profile_row):
    return {
        "id": profile_row["id"],
        "display_name": profile_row["display_name"],
        "avatar": profile_row["avatar"],
        "color": profile_row["color"],
        "bio": profile_row["bio"],
        "photo_url": profile_row["photo_url"],
        "created_at": profile_row["created_at"],
    }


def _row_photo(row):
    try:
        return row["photo_url"] or ""
    except IndexError:
        return ""


def _row_last_seen(row):
    try:
        return row["last_seen_at"] or 0
    except IndexError:
        return 0


def _active_profile_row(con, user_id):
    row = con.execute(
        "SELECT p.* FROM user_profiles p JOIN users u ON u.active_profile_id=p.id "
        "WHERE u.id=?", (user_id,)).fetchone()
    return row


def _public(user_row, profile_row=None):
    try:
        active = user_row["active_profile_id"]
    except KeyError:
        active = None
    if profile_row is not None:
        return {
            "id": user_row["id"], "username": user_row["username"],
            "display_name": profile_row["display_name"],
            "avatar": profile_row["avatar"],
            "color": profile_row["color"],
            "bio": profile_row["bio"],
            "photo_url": profile_row["photo_url"],
            "active_profile_id": active,
            "profile_id": profile_row["id"],
            "last_seen_at": _row_last_seen(user_row),
            "needs_password": not bool(user_row["password_hash"]),
        }
    return {
        "id": user_row["id"], "username": user_row["username"],
        "display_name": user_row["display_name"],
        "avatar": user_row["avatar"],
        "color": user_row["color"],
        "bio": user_row["bio"],
        "photo_url": _row_photo(user_row),
        "active_profile_id": active,
        "profile_id": active,
        "last_seen_at": _row_last_seen(user_row),
        "needs_password": not bool(user_row["password_hash"]),
    }


def user_by_id(user_id):
    con = connect()
    row = con.execute("SELECT * FROM users WHERE id=?", (user_id,)).fetchone()
    profile = _active_profile_row(con, user_id) if row else None
    con.close()
    return _public(row, profile) if row else None


def user_by_username(username):
    name = norm_username(username)
    if not name:
        return None
    con = connect()
    row = con.execute("SELECT * FROM users WHERE username=?", (name,)).fetchone()
    profile = _active_profile_row(con, row["id"]) if row else None
    con.close()
    return _public(row, profile) if row else None


def all_profiles():
    con = connect()
    rows = con.execute("SELECT * FROM users").fetchall()
    out = {}
    for row in rows:
        profile = _active_profile_row(con, row["id"])
        out[row["id"]] = _public(row, profile)
    con.close()
    return out


def create_user(username, display_name, password):
    name = norm_username(username)
    if not name:
        raise ValueError("نام کاربری باید ۳ تا ۲۴ حرف انگلیسی، عدد، _، . یا - باشد")
    if len(password or "") < 8:
        raise ValueError("رمز باید حداقل ۸ کاراکتر باشد")
    now = time.time()
    with write_lock:
        con = connect()
        if con.execute("SELECT 1 FROM users WHERE username=?", (name,)).fetchone():
            con.close()
            raise ValueError("این نام کاربری قبلاً گرفته شده")
        user_id = uid()
        disp = (display_name or name).strip()[:32]
        avatar = random.choice(AVATARS)
        color = random.choice(COLORS)
        pid = uid()
        con.execute("INSERT INTO users(id,username,display_name,password_hash,avatar,color,bio,photo_url,created_at,active_profile_id) "
                    "VALUES(?,?,?,?,?,?,?,?,?,?)",
                    (user_id, name, disp, hash_password(password), avatar, color, "", "", now, pid))
        con.execute("INSERT INTO user_profiles(id,user_id,display_name,avatar,color,bio,photo_url,created_at) VALUES(?,?,?,?,?,?,?,?)",
                    (pid, user_id, disp, avatar, color, "", "", now))
        con.execute("INSERT OR IGNORE INTO chat_members(chat_id,user_id,role,joined_at) VALUES(?,?,?,?)",
                    (GLOBAL_CHAT, user_id, "member", now))
        con.commit()
        con.close()
    return user_by_id(user_id)


def set_last_seen(user_id):
    with write_lock:
        con = connect()
        con.execute("UPDATE users SET last_seen_at=? WHERE id=?", (time.time(), user_id))
        con.commit()
        con.close()


def set_password(user_id, password):
    if len(password or "") < 8:
        raise ValueError("رمز باید حداقل ۸ کاراکتر باشد")
    with write_lock:
        con = connect()
        con.execute("UPDATE users SET password_hash=? WHERE id=?", (hash_password(password), user_id))
        con.commit()
        con.close()


def verify_login(username, password):
    name = norm_username(username)
    if not name:
        return None
    con = connect()
    row = con.execute("SELECT * FROM users WHERE username=?", (name,)).fetchone()
    profile = _active_profile_row(con, row["id"]) if row else None
    con.close()
    if not row or not row["password_hash"]:
        return None
    from ..security import verify_password
    return _public(row, profile) if verify_password(password or "", row["password_hash"]) else None


def list_profiles(user_id):
    con = connect()
    rows = con.execute(
        "SELECT * FROM user_profiles WHERE user_id=? ORDER BY created_at ASC", (user_id,)).fetchall()
    active = con.execute("SELECT active_profile_id FROM users WHERE id=?", (user_id,)).fetchone()
    con.close()
    profiles = [_profile_dict(r) for r in rows]
    return {"profiles": profiles, "active_profile_id": active["active_profile_id"] if active else None}


def update_profile(user_id, fields, profile_id=None):
    with write_lock:
        con = connect()
        row = con.execute("SELECT active_profile_id FROM users WHERE id=?", (user_id,)).fetchone()
        if not row:
            con.close()
            raise ValueError("کاربر یافت نشد")
        target = profile_id or row["active_profile_id"]
        if not target:
            con.close()
            raise ValueError("پروفایل فعال پیدا نشد")
        own = con.execute("SELECT * FROM user_profiles WHERE id=? AND user_id=?",
                          (target, user_id)).fetchone()
        if not own:
            con.close()
            raise ValueError("پروفایل نامعتبر است")
        allowed = {}
        if "display_name" in fields:
            v = (fields["display_name"] or "").strip()[:32]
            if v:
                allowed["display_name"] = v
        if "bio" in fields:
            allowed["bio"] = (fields["bio"] or "").strip()[:160]
        if fields.get("avatar"):
            v = str(fields["avatar"])[:8]
            if v in AVATARS:
                allowed["avatar"] = v
        if "color" in fields and fields["color"] in COLORS:
            allowed["color"] = fields["color"]
        if "photo_url" in fields:
            v = str(fields["photo_url"] or "").strip()[:200]
            if v and not (v.startswith("/uploads/") and ".." not in v and "/" not in v[len("/uploads/"):]):
                raise ValueError("آدرس عکس نامعتبر است")
            allowed["photo_url"] = v
        if not allowed:
            con.close()
            return user_by_id(user_id)
        con.execute("UPDATE user_profiles SET " + ",".join(k + "=?" for k in allowed) + " WHERE id=?",
                    [*allowed.values(), target])
        if target == row["active_profile_id"]:
            con.execute("UPDATE users SET " + ",".join(k + "=?" for k in allowed) + " WHERE id=?",
                        [*allowed.values(), user_id])
        con.commit()
        con.close()
    return user_by_id(user_id)


def add_profile(user_id, fields):
    disp = (fields.get("display_name") or "").strip()[:32]
    if not disp:
        raise ValueError("نام نمایش باید ۱ تا ۳۲ حرف باشد")
    avatar = str(fields.get("avatar") or random.choice(AVATARS))[:8]
    if avatar not in AVATARS:
        avatar = random.choice(AVATARS)
    color = fields.get("color") if fields.get("color") in COLORS else random.choice(COLORS)
    bio = (fields.get("bio") or "").strip()[:160]
    photo_url = str(fields.get("photo_url") or "").strip()[:200]
    if photo_url and not (photo_url.startswith("/uploads/") and ".." not in photo_url and "/" not in photo_url[len("/uploads/"):]):
        raise ValueError("آدرس عکس نامعتبر است")
    pid = uid()
    now = time.time()
    with write_lock:
        con = connect()
        cnt = con.execute("SELECT COUNT(*) FROM user_profiles WHERE user_id=?", (user_id,)).fetchone()[0]
        if cnt >= MAX_PROFILES:
            con.close()
            raise ValueError("حداکثر ۱۰ پروفایل مجاز است")
        con.execute("INSERT INTO user_profiles(id,user_id,display_name,avatar,color,bio,photo_url,created_at) VALUES(?,?,?,?,?,?,?,?)",
                    (pid, user_id, disp, avatar, color, bio, photo_url, now))
        con.commit()
        con.close()
    return list_profiles(user_id)


def switch_profile(user_id, profile_id):
    with write_lock:
        con = connect()
        row = con.execute("SELECT * FROM user_profiles WHERE id=? AND user_id=?",
                          (profile_id, user_id)).fetchone()
        if not row:
            con.close()
            raise ValueError("پروفایل نامعتبر است")
        con.execute("UPDATE users SET active_profile_id=? WHERE id=?", (profile_id, user_id))
        con.execute("UPDATE users SET display_name=?, avatar=?, color=?, bio=?, photo_url=? WHERE id=?",
                    (row["display_name"], row["avatar"], row["color"], row["bio"], row["photo_url"], user_id))
        con.commit()
        con.close()
    return user_by_id(user_id)


def delete_profile(user_id, profile_id):
    with write_lock:
        con = connect()
        rows = con.execute("SELECT * FROM user_profiles WHERE user_id=? ORDER BY created_at ASC",
                           (user_id,)).fetchall()
        if len(rows) <= 1:
            con.close()
            raise ValueError("حداقل یک پروفایل باید باقی بماند")
        target = next((r for r in rows if r["id"] == profile_id), None)
        if not target:
            con.close()
            raise ValueError("پروفایل نامعتبر است")
        active_row = con.execute("SELECT active_profile_id FROM users WHERE id=?", (user_id,)).fetchone()
        is_active = active_row["active_profile_id"] == profile_id
        con.execute("DELETE FROM user_profiles WHERE id=?", (profile_id,))
        if is_active:
            remaining = con.execute(
                "SELECT * FROM user_profiles WHERE user_id=? ORDER BY created_at ASC LIMIT 1",
                (user_id,)).fetchone()
            if remaining:
                con.execute("UPDATE users SET active_profile_id=? WHERE id=?", (remaining["id"], user_id))
                con.execute("UPDATE users SET display_name=?, avatar=?, color=?, bio=?, photo_url=? WHERE id=?",
                            (remaining["display_name"], remaining["avatar"], remaining["color"], remaining["bio"], remaining["photo_url"], user_id))
        con.commit()
        con.close()
    return user_by_id(user_id)


def create_session(user_id, device=""):
    token = new_token()
    now = time.time()
    with write_lock:
        con = connect()
        con.execute("INSERT INTO sessions(token_hash,user_id,device,created_at,expires_at) VALUES(?,?,?,?,?)",
                    (token_hash(token), user_id, str(device)[:120], now, now + SESSION_TTL))
        con.commit()
        con.close()
    return token


def session_user(token):
    if not token:
        return None
    h = token_hash(token)
    con = connect()
    row = con.execute("SELECT s.user_id,s.expires_at,u.* FROM sessions s JOIN users u ON u.id=s.user_id "
                      "WHERE s.token_hash=?", (h,)).fetchone()
    profile = _active_profile_row(con, row["user_id"]) if row else None
    if row and row["expires_at"] < time.time():
        con.close()
        delete_session(token)
        return None
    con.close()
    return _public(row, profile) if row else None


def delete_session(token):
    if not token:
        return
    with write_lock:
        con = connect()
        con.execute("DELETE FROM sessions WHERE token_hash=?", (token_hash(token),))
        con.commit()
        con.close()


def list_sessions(user_id):
    con = connect()
    rows = con.execute("SELECT device,created_at,expires_at FROM sessions WHERE user_id=?", (user_id,)).fetchall()
    con.close()
    return [dict(r) for r in rows]


def change_password(user_id, current, new, keep_token=None):
    con = connect()
    row = con.execute("SELECT password_hash FROM users WHERE id=?", (user_id,)).fetchone()
    con.close()
    if not row or not row["password_hash"]:
        raise ValueError("حساب این کاربر بدون رمز ساخته شده — از ابتدا رمز بساز")
    from ..security import verify_password
    if not verify_password(current or "", row["password_hash"]):
        raise ValueError("رمز فعلی اشتباه است")
    if len(new or "") < 8:
        raise ValueError("رمز جدید باید حداقل ۸ کاراکتر باشد")
    with write_lock:
        con = connect()
        con.execute("UPDATE users SET password_hash=? WHERE id=?", (hash_password(new), user_id))
        if keep_token:
            con.execute("DELETE FROM sessions WHERE user_id=? AND token_hash!=?",
                        (user_id, token_hash(keep_token)))
        else:
            con.execute("DELETE FROM sessions WHERE user_id=?", (user_id,))
        con.commit()
        con.close()


def delete_all_sessions(user_id, keep_token=None):
    with write_lock:
        con = connect()
        if keep_token:
            con.execute("DELETE FROM sessions WHERE user_id=? AND token_hash!=?",
                        (user_id, token_hash(keep_token)))
        else:
            con.execute("DELETE FROM sessions WHERE user_id=?", (user_id,))
        con.commit()
        con.close()
