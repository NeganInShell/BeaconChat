"""Database connection, schema v4 initialization and legacy v1/v3/v4 migrations."""

import contextlib
import json
import sqlite3
import threading
import time

from ..config import AVATARS, COLORS, DB_PATH, GLOBAL_CHAT, SCHEMA_VERSION

write_lock = threading.Lock()


@contextlib.contextmanager
def write_con():
    """Write transaction with lock + guaranteed close/rollback.

    Usage:
        with write_con() as con:
            con.execute(...)
    Commits on success, rolls back and closes on any exception.
    """
    with write_lock:
        con = connect()
        try:
            yield con
            con.commit()
        except Exception:
            con.rollback()
            raise
        finally:
            con.close()

SCHEMA = """
CREATE TABLE IF NOT EXISTS meta(key TEXT PRIMARY KEY, value TEXT);
CREATE TABLE IF NOT EXISTS users(
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE COLLATE NOCASE,
  display_name TEXT NOT NULL,
  password_hash TEXT,
  avatar TEXT NOT NULL,
  color TEXT NOT NULL,
  bio TEXT NOT NULL DEFAULT '',
  photo_url TEXT NOT NULL DEFAULT '',
  created_at REAL NOT NULL,
  active_profile_id TEXT
);
CREATE TABLE IF NOT EXISTS sessions(
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  device TEXT NOT NULL DEFAULT '',
  created_at REAL NOT NULL,
  expires_at REAL NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
CREATE TABLE IF NOT EXISTS chats(
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL CHECK(type IN ('global','dm','group','channel')),
  name TEXT NOT NULL DEFAULT '',
  owner_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  dm_key TEXT UNIQUE,
  created_at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS chat_members(
  chat_id TEXT NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'member',
  joined_at REAL NOT NULL,
  last_read_at REAL NOT NULL DEFAULT 0,
  pinned INTEGER NOT NULL DEFAULT 0,
  muted INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(chat_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_members_user ON chat_members(user_id);
CREATE TABLE IF NOT EXISTS messages(
  id TEXT PRIMARY KEY,
  chat_id TEXT NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
  sender_id TEXT NOT NULL REFERENCES users(id),
  text TEXT NOT NULL DEFAULT '',
  media_json TEXT,
  reply_to TEXT,
  forward_from TEXT,
  created_at REAL NOT NULL,
  edited_at REAL,
  deleted_all INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_msg_chat_time ON messages(chat_id, created_at DESC);
CREATE TABLE IF NOT EXISTS deleted_for_user(
  message_id TEXT NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY(message_id, user_id)
);
CREATE TABLE IF NOT EXISTS reactions(
  message_id TEXT NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  emoji TEXT NOT NULL,
  PRIMARY KEY(message_id, user_id, emoji)
);
CREATE TABLE IF NOT EXISTS attachments(
  id TEXT PRIMARY KEY,
  owner_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  stored_name TEXT NOT NULL UNIQUE,
  original_name TEXT NOT NULL,
  mime TEXT NOT NULL,
  size INTEGER NOT NULL,
  created_at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS blocks(
  blocker_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  blocked_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY(blocker_id, blocked_id)
);
CREATE TABLE IF NOT EXISTS settings(
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  notify INTEGER NOT NULL DEFAULT 1,
  theme TEXT NOT NULL DEFAULT 'neon'
);
CREATE TABLE IF NOT EXISTS user_profiles(
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL DEFAULT '',
  avatar TEXT NOT NULL DEFAULT '🦊',
  color TEXT NOT NULL DEFAULT '#7c5cff',
  bio TEXT NOT NULL DEFAULT '',
  photo_url TEXT NOT NULL DEFAULT '',
  created_at REAL NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_profiles_user ON user_profiles(user_id);
CREATE TABLE IF NOT EXISTS pinned_messages(
  chat_id TEXT PRIMARY KEY REFERENCES chats(id) ON DELETE CASCADE,
  message_id TEXT NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  created_at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS saved(
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  message_id TEXT NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  created_at REAL NOT NULL,
  PRIMARY KEY(user_id, message_id)
);
CREATE INDEX IF NOT EXISTS idx_saved_user ON saved(user_id);
CREATE TABLE IF NOT EXISTS poll_votes(
  message_id TEXT NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  option_index INTEGER NOT NULL,
  created_at REAL NOT NULL,
  PRIMARY KEY(message_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_poll_votes_msg ON poll_votes(message_id);
"""


def connect():
    con = sqlite3.connect(DB_PATH, timeout=15)
    con.row_factory = sqlite3.Row
    con.execute("PRAGMA journal_mode=WAL")
    con.execute("PRAGMA foreign_keys=ON")
    con.execute("PRAGMA synchronous=NORMAL")
    return con


def init_db():
    with write_lock:
        con = connect()
        legacy = _is_legacy(con)
        if legacy:
            con.executescript("ALTER TABLE profiles RENAME TO _v1_profiles;"
                              "ALTER TABLE rooms RENAME TO _v1_rooms;"
                              "ALTER TABLE messages RENAME TO _v1_messages;")
        con.executescript(SCHEMA)
        if legacy:
            _migrate_v1(con)
        _migrate_v3(con)
        _migrate_v4(con)
        _repair_messages_fk(con)
        _migrate_v5(con)
        _migrate_v6(con)
        _migrate_v7(con)
        _migrate_v8(con)
        _migrate_v9(con)
        _migrate_v10(con)
        _migrate_v11(con)
        con.execute("INSERT OR IGNORE INTO chats(id,type,name,created_at) VALUES(?,?,?,?)",
                    (GLOBAL_CHAT, "global", "پارتی چت", time.time()))
        con.execute("INSERT OR REPLACE INTO meta(key,value) VALUES('schema_version',?)",
                    (str(SCHEMA_VERSION),))
        con.commit()
        con.close()


def _repair_messages_fk(con):
    """Repair broken messages table that references dropped _v4_chats.

    This can happen if v4 migration was interrupted/ran under legacy FK
    rewrite behavior. Rebuild messages in-place preserving data.
    """
    row = con.execute("SELECT sql FROM sqlite_master WHERE type='table' AND name='messages'").fetchone()
    if not row or "_v4_chats" not in (row[0] or ""):
        return
    con.execute("PRAGMA foreign_keys=OFF")
    con.execute("CREATE TABLE _fix_messages("
                "id TEXT PRIMARY KEY,"
                "chat_id TEXT NOT NULL REFERENCES chats(id) ON DELETE CASCADE,"
                "sender_id TEXT NOT NULL REFERENCES users(id),"
                "text TEXT NOT NULL DEFAULT '',"
                "media_json TEXT,"
                "reply_to TEXT,"
                "forward_from TEXT,"
                "created_at REAL NOT NULL,"
                "edited_at REAL,"
                "deleted_all INTEGER NOT NULL DEFAULT 0,"
                "encrypted TEXT)")
    con.execute("INSERT INTO _fix_messages(id,chat_id,sender_id,text,media_json,reply_to,forward_from,created_at,edited_at,deleted_all,encrypted) "
                "SELECT id,chat_id,sender_id,text,media_json,reply_to,forward_from,created_at,edited_at,deleted_all,encrypted FROM messages")
    con.execute("DROP TABLE messages")
    con.execute("ALTER TABLE _fix_messages RENAME TO messages")
    con.execute("CREATE INDEX IF NOT EXISTS idx_msg_chat_time ON messages(chat_id, created_at DESC)")
    con.execute("PRAGMA foreign_keys=ON")


def _is_legacy(con):
    tables = {r[0] for r in con.execute("SELECT name FROM sqlite_master WHERE type='table'")}
    return "profiles" in tables and "users" not in tables


def _migrate_v3(con):
    """v2 -> v3: per-user profiles (user_profiles + users.active_profile_id)."""
    from ..state import uid
    cols = [r[1] for r in con.execute("PRAGMA table_info(users)")]
    if "active_profile_id" not in cols:
        con.execute("ALTER TABLE users ADD COLUMN active_profile_id TEXT")
    for row in con.execute("SELECT * FROM users"):
        if not row["active_profile_id"]:
            pid = uid()
            con.execute("INSERT INTO user_profiles(id,user_id,display_name,avatar,color,bio,created_at) "
                        "VALUES(?,?,?,?,?,?,?)",
                        (pid, row["id"], row["display_name"], row["avatar"], row["color"], row["bio"], row["created_at"]))
            con.execute("UPDATE users SET active_profile_id=? WHERE id=?", (pid, row["id"]))


def _migrate_v4(con):
    """v3 -> v4: add 'channel' chat type (rebuild chats + chat_members).

    chat_members' FK can reference a dropped _v4_chats table (SQLite
    rewrites the FK on rename); the rebuild below repairs it idempotently.
    """
    row = con.execute("SELECT sql FROM sqlite_master WHERE type='table' AND name='chats'").fetchone()
    if not row:
        return
    needs_chats_rebuild = "'channel'" not in (row[0] or "")
    mem_row = con.execute(
        "SELECT sql FROM sqlite_master WHERE type='table' AND name='chat_members'").fetchone()
    needs_members_rebuild = mem_row is not None and "_v4_chats" in (mem_row[0] or "")
    if not needs_chats_rebuild and not needs_members_rebuild:
        return
    con.execute("PRAGMA legacy_alter_table=ON")
    if needs_chats_rebuild:
        con.execute("ALTER TABLE chats RENAME TO _v4_chats")
        con.execute("CREATE TABLE chats("
                    "id TEXT PRIMARY KEY,"
                    "type TEXT NOT NULL CHECK(type IN ('global','dm','group','channel')),"
                    "name TEXT NOT NULL DEFAULT '',"
                    "owner_id TEXT REFERENCES users(id) ON DELETE SET NULL,"
                    "dm_key TEXT UNIQUE,"
                    "created_at REAL NOT NULL)")
        con.execute("INSERT INTO chats(id,type,name,owner_id,dm_key,created_at) "
                    "SELECT id,type,name,owner_id,dm_key,created_at FROM _v4_chats")
    # Rebuild chat_members with a correct FK to chats (idempotent repair).
    con.execute("CREATE TABLE _v4_chat_members("
                "chat_id TEXT NOT NULL REFERENCES chats(id) ON DELETE CASCADE,"
                "user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,"
                "role TEXT NOT NULL DEFAULT 'member',"
                "joined_at REAL NOT NULL,"
                "last_read_at REAL NOT NULL DEFAULT 0,"
                "pinned INTEGER NOT NULL DEFAULT 0,"
                "muted INTEGER NOT NULL DEFAULT 0,"
                "PRIMARY KEY(chat_id, user_id))")
    con.execute("INSERT INTO _v4_chat_members(chat_id,user_id,role,joined_at,last_read_at,pinned,muted) "
                "SELECT chat_id,user_id,role,joined_at,last_read_at,pinned,muted FROM chat_members")
    con.execute("DROP TABLE chat_members")
    con.execute("ALTER TABLE _v4_chat_members RENAME TO chat_members")
    con.execute("CREATE INDEX IF NOT EXISTS idx_members_user ON chat_members(user_id)")
    if needs_chats_rebuild:
        con.execute("DROP TABLE _v4_chats")
    con.execute("PRAGMA legacy_alter_table=OFF")


def _migrate_v5(con):
    """v4 -> v5: add photo_url to users and user_profiles."""
    user_cols = [r[1] for r in con.execute("PRAGMA table_info(users)")]
    if "photo_url" not in user_cols:
        con.execute("ALTER TABLE users ADD COLUMN photo_url TEXT NOT NULL DEFAULT ''")
    prof_cols = [r[1] for r in con.execute("PRAGMA table_info(user_profiles)")]
    if "photo_url" not in prof_cols:
        con.execute("ALTER TABLE user_profiles ADD COLUMN photo_url TEXT NOT NULL DEFAULT ''")


def _migrate_v6(con):
    """v5 -> v6: pinned_messages table (one pinned message per chat)."""
    con.execute("CREATE TABLE IF NOT EXISTS pinned_messages("
                "chat_id TEXT PRIMARY KEY REFERENCES chats(id) ON DELETE CASCADE,"
                "message_id TEXT NOT NULL REFERENCES messages(id) ON DELETE CASCADE,"
                "created_at REAL NOT NULL)")


def _migrate_v7(con):
    """v6 -> v7: last_seen_at on users."""
    cols = [r[1] for r in con.execute("PRAGMA table_info(users)")]
    if "last_seen_at" not in cols:
        con.execute("ALTER TABLE users ADD COLUMN last_seen_at REAL NOT NULL DEFAULT 0")


def _migrate_v8(con):
    """v7 -> v8: poll_votes table."""
    con.execute("CREATE TABLE IF NOT EXISTS poll_votes("
                "message_id TEXT NOT NULL REFERENCES messages(id) ON DELETE CASCADE,"
                "user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,"
                "option_index INTEGER NOT NULL,"
                "created_at REAL NOT NULL,"
                "PRIMARY KEY(message_id, user_id))")
    con.execute("CREATE INDEX IF NOT EXISTS idx_poll_votes_msg ON poll_votes(message_id)")


def _migrate_v10(con):
    """v9 -> v10: E2EE public key on users + encrypted envelope on messages."""
    user_cols = [r[1] for r in con.execute("PRAGMA table_info(users)")]
    if "public_key" not in user_cols:
        con.execute("ALTER TABLE users ADD COLUMN public_key TEXT")
    msg_cols = [r[1] for r in con.execute("PRAGMA table_info(messages)")]
    if "encrypted" not in msg_cols:
        con.execute("ALTER TABLE messages ADD COLUMN encrypted TEXT")

def _migrate_v11(con):
    """v10 -> v11: timed mute for chat members."""
    cols = [r[1] for r in con.execute("PRAGMA table_info(chat_members)")]
    if "muted_until" not in cols:
        con.execute("ALTER TABLE chat_members ADD COLUMN muted_until REAL NOT NULL DEFAULT 0")


def _migrate_v9(con):
    """v8 -> v9: stories table (one active story per user, 24h TTL)."""
    con.execute("CREATE TABLE IF NOT EXISTS stories("
                "id TEXT PRIMARY KEY,"
                "user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,"
                "text TEXT NOT NULL DEFAULT '',"
                "media_json TEXT,"
                "created_at REAL NOT NULL,"
                "expires_at REAL NOT NULL)")
    con.execute("CREATE INDEX IF NOT EXISTS idx_stories_user ON stories(user_id)")


def _migrate_v1(con):
    """Import v1 profiles/rooms/messages into v2 with passwordless accounts."""
    from ..state import uid

    now = time.time()
    con.execute("INSERT OR IGNORE INTO chats(id,type,name,created_at) VALUES(?,?,?,?)",
                (GLOBAL_CHAT, "global", "پارتی چت", now))
    name_to_id = {}
    for idx, row in enumerate(con.execute("SELECT name,avatar,color,bio FROM _v1_profiles")):
        uname = "user" + str(idx + 1)
        uid_val = uid()
        name_to_id[row["name"]] = uid_val
        con.execute("INSERT INTO users(id,username,display_name,password_hash,avatar,color,bio,created_at) "
                    "VALUES(?,?,?,?,?,?,?,?)",
                    (uid_val, uname, row["name"], None,
                     row["avatar"] or AVATARS[0], row["color"] or COLORS[0], row["bio"] or "", now))
        con.execute("INSERT INTO chat_members(chat_id,user_id,role,joined_at) VALUES(?,?,?,?)",
                    (GLOBAL_CHAT, uid_val, "member", now))

    rid_map = {}
    for row in con.execute("SELECT id,type,name,owner,members FROM _v1_rooms"):
        members = json.loads(row["members"] or "[]")
        ids = [name_to_id[n] for n in members if n in name_to_id]
        if row["type"] == "dm" and len(ids) == 2:
            new_id = "dm:" + ":".join(sorted(ids))
            dm_key = ":".join(sorted(ids))
            owner = None
        elif row["type"] == "group":
            new_id = row["id"]
            dm_key = None
            owner = name_to_id.get(row["owner"])
        else:
            continue
        rid_map[row["id"]] = new_id
        con.execute("INSERT OR IGNORE INTO chats(id,type,name,owner_id,dm_key,created_at) VALUES(?,?,?,?,?,?)",
                    (new_id, row["type"], row["name"], owner, dm_key, now))
        for user_id in ids:
            role = "owner" if user_id == owner else "member"
            con.execute("INSERT OR IGNORE INTO chat_members(chat_id,user_id,role,joined_at) VALUES(?,?,?,?)",
                        (new_id, user_id, role, now))

    base = now - 100000
    for row in con.execute("SELECT rowid,room,\"from\",text,media FROM _v1_messages ORDER BY rowid"):
        chat_id = GLOBAL_CHAT if row["room"] == "party" else rid_map.get(row["room"])
        sender = name_to_id.get(row["from"])
        if not chat_id or not sender:
            continue
        con.execute("INSERT INTO messages(id,chat_id,sender_id,text,media_json,created_at) VALUES(?,?,?,?,?,?)",
                    (uid(), chat_id, sender, row["text"] or "", row["media"], base + row["rowid"]))
    for table in ("_v1_messages", "_v1_rooms", "_v1_profiles"):
        con.execute("DROP TABLE IF EXISTS " + table)
