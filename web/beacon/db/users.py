"""User accounts, profiles and authentication sessions."""

import random
import time

from ..config import AVATARS, COLORS, GLOBAL_CHAT, SESSION_TTL
from ..security import hash_password, new_token, norm_username, token_hash
from ..state import uid
from .core import connect, write_lock


def public_user(row):
    return {
        "id": row["id"], "username": row["username"],
        "display_name": row["display_name"], "avatar": row["avatar"],
        "color": row["color"], "bio": row["bio"],
        "needs_password": not bool(row["password_hash"]),
    }


def user_by_id(user_id):
    con = connect()
    row = con.execute("SELECT * FROM users WHERE id=?", (user_id,)).fetchone()
    con.close()
    return public_user(row) if row else None


def user_by_username(username):
    name = norm_username(username)
    if not name:
        return None
    con = connect()
    row = con.execute("SELECT * FROM users WHERE username=?", (name,)).fetchone()
    con.close()
    return public_user(row) if row else None


def all_profiles():
    con = connect()
    rows = con.execute("SELECT * FROM users").fetchall()
    con.close()
    return {r["id"]: public_user(r) for r in rows}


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
        con.execute("INSERT INTO users(id,username,display_name,password_hash,avatar,color,bio,created_at) "
                    "VALUES(?,?,?,?,?,?,?,?)",
                    (user_id, name, (display_name or name).strip()[:32], hash_password(password),
                     random.choice(AVATARS), random.choice(COLORS), "", now))
        con.execute("INSERT OR IGNORE INTO chat_members(chat_id,user_id,role,joined_at) VALUES(?,?,?,?)",
                    (GLOBAL_CHAT, user_id, "member", now))
        con.commit()
        con.close()
    return user_by_id(user_id)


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
    con.close()
    if not row or not row["password_hash"]:
        return None
    from ..security import verify_password
    return public_user(row) if verify_password(password or "", row["password_hash"]) else None


def update_profile(user_id, fields):
    allowed = {}
    if "display_name" in fields:
        v = (fields["display_name"] or "").strip()[:32]
        if v:
            allowed["display_name"] = v
    if "bio" in fields:
        allowed["bio"] = (fields["bio"] or "").strip()[:160]
    if fields.get("avatar"):
        allowed["avatar"] = str(fields["avatar"])[:8]
    if "color" in fields and fields["color"] in COLORS:
        allowed["color"] = fields["color"]
    if not allowed:
        return user_by_id(user_id)
    with write_lock:
        con = connect()
        con.execute("UPDATE users SET " + ",".join(k + "=?" for k in allowed) + " WHERE id=?",
                    [*allowed.values(), user_id])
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
    if row and row["expires_at"] < time.time():
        con.close()
        delete_session(token)
        return None
    con.close()
    return public_user(row) if row else None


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
