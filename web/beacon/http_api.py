"""Flask HTTP server: static UI, authentication API and safe uploads."""

import os
import re
import threading
import time

from flask import Flask, jsonify, make_response, request, send_file

from . import state
from .config import (
    ALLOWED_EXT,
    AUTH_RATE_MAX,
    AUTH_RATE_WINDOW,
    CERT_FILE,
    HTTP_PORT,
    HTTPS_PORT,
    INLINE_EXT,
    KEY_FILE,
    MAX_UPLOAD,
    SESSION_COOKIE,
    SESSION_TTL,
    SSL_ENABLED,
    STATIC_DIR,
    UPLOAD_DIR,
)
from .db import users as db_users
from .db.core import connect, write_lock
from .security import RateLimiter, norm_username, sniff_media

auth_limiter = RateLimiter(window=AUTH_RATE_WINDOW, limit=AUTH_RATE_MAX)


def _auth_limited():
    ip = request.remote_addr or "unknown"
    return not auth_limiter.allow("auth:" + ip)

flask_app = Flask(__name__, static_folder=STATIC_DIR, static_url_path="/static")
flask_app.config["MAX_CONTENT_LENGTH"] = MAX_UPLOAD
SAFE_NAME = re.compile(r"^[0-9a-f]{32}\.[a-z0-9]+$")


def _current_user():
    return db_users.session_user(request.cookies.get(SESSION_COOKIE))


def _json_error(message, code=400):
    return jsonify(error=message), code


def _with_cookie(response, token):
    response.set_cookie(SESSION_COOKIE, token, max_age=SESSION_TTL,
                        httponly=True, samesite="Lax", path="/")
    return response


@flask_app.route("/")
def index():
    return send_file(os.path.join(STATIC_DIR, "index.html"))


@flask_app.route("/manifest.json")
def manifest():
    return send_file(os.path.join(STATIC_DIR, "manifest.json"), mimetype="application/manifest+json")


@flask_app.route("/sw.js")
def service_worker():
    return send_file(os.path.join(STATIC_DIR, "sw.js"), mimetype="application/javascript")


@flask_app.route("/api/register", methods=["POST"])
def register():
    if _auth_limited():
        return _json_error("درخواست زیاد است — کمی صبر کن", 429)
    data = request.get_json(silent=True) or {}
    try:
        user = db_users.create_user(data.get("username"), data.get("display_name"), data.get("password"))
    except ValueError as exc:
        return _json_error(str(exc))
    if user is None:
        return _json_error("کاربر ایجاد نشد", 500)
    token = db_users.create_session(user["id"], request.headers.get("user-agent", ""))
    return _with_cookie(jsonify(user=user), token)


@flask_app.route("/api/login", methods=["POST"])
def login():
    if _auth_limited():
        return _json_error("درخواست زیاد است — کمی صبر کن", 429)
    data = request.get_json(silent=True) or {}
    name = norm_username(data.get("username"))
    candidate = db_users.user_by_username(name) if name else None
    if candidate and candidate["needs_password"]:
        return _json_error("این حساب نیاز به تنظیم رمز دارد", 403)
    user = db_users.verify_login(data.get("username"), data.get("password"))
    if not user:
        return _json_error("نام کاربری یا رمز اشتباه است", 401)
    token = db_users.create_session(user["id"], request.headers.get("user-agent", ""))
    return _with_cookie(jsonify(user=user), token)


@flask_app.route("/api/setup-password", methods=["POST"])
def setup_password():
    if _auth_limited():
        return _json_error("درخواست زیاد است — کمی صبر کن", 429)
    data = request.get_json(silent=True) or {}
    user = db_users.user_by_username(data.get("username"))
    if not user or not user["needs_password"]:
        return _json_error("کاربر معتبر نیست", 404)
    try:
        db_users.set_password(user["id"], data.get("password"))
    except ValueError as exc:
        return _json_error(str(exc))
    token = db_users.create_session(user["id"], request.headers.get("user-agent", ""))
    return _with_cookie(jsonify(user=db_users.user_by_id(user["id"])), token)


@flask_app.route("/api/logout", methods=["POST"])
def logout():
    token = request.cookies.get(SESSION_COOKIE)
    db_users.delete_session(token)
    resp = jsonify(ok=True)
    resp.delete_cookie(SESSION_COOKIE, path="/")
    return resp


@flask_app.route("/api/change-password", methods=["POST"])
def change_password():
    user = _current_user()
    if not user:
        return _json_error("وارد نشده‌ای", 401)
    if _auth_limited():
        return _json_error("درخواست زیاد است — کمی صبر کن", 429)
    data = request.get_json(silent=True) or {}
    token = request.cookies.get(SESSION_COOKIE)
    try:
        db_users.change_password(user["id"], data.get("current"), data.get("new"), keep_token=token)
    except ValueError as exc:
        return _json_error(str(exc))
    return jsonify(ok=True)


@flask_app.route("/api/logout-all", methods=["POST"])
def logout_all():
    user = _current_user()
    if not user:
        return _json_error("وارد نشده‌ای", 401)
    db_users.delete_all_sessions(user["id"])
    resp = jsonify(ok=True)
    resp.delete_cookie(SESSION_COOKIE, path="/")
    return resp


@flask_app.route("/api/me")
def me():
    user = _current_user()
    return jsonify(user=user) if user else _json_error("وارد نشده‌ای", 401)


@flask_app.route("/upload", methods=["POST"])
def upload():
    user = _current_user()
    if not user:
        return _json_error("وارد نشده‌ای", 401)
    f = request.files.get("file")
    if not f or not f.filename:
        return _json_error("فایلی انتخاب نشده", 400)
    ext = os.path.splitext(f.filename)[1].lower()
    if ext not in ALLOWED_EXT:
        return _json_error("فرمت فایل پشتیبانی نمی‌شه", 415)
    head = f.stream.read(64)
    f.stream.seek(0)
    kind, mime = sniff_media(f.filename, head)
    fname = state.uid() + ext
    path = os.path.join(UPLOAD_DIR, fname)
    try:
        f.save(path)
    except OSError:
        return _json_error("ذخیره نشد", 500)
    size = os.path.getsize(path)
    if size > MAX_UPLOAD:
        os.remove(path)
        return _json_error("فایل خیلی بزرگه (بیشتر از ۶۰ مگابایت)", 413)
    with write_lock:
        con = connect()
        con.execute("INSERT INTO attachments(id,owner_id,stored_name,original_name,mime,size,created_at) "
                    "VALUES(?,?,?,?,?,?,?)",
                    (state.uid(), user["id"], fname, f.filename[:120], mime, size, time.time()))
        con.commit()
        con.close()
    return jsonify(kind=kind, url="/uploads/" + fname, name=f.filename[:120], size=size)


@flask_app.route("/uploads/<name>")
def uploaded(name):
    if not _current_user():
        return _json_error("وارد نشده‌ای", 401)
    if not SAFE_NAME.match(name):
        return _json_error("not found", 404)
    path = os.path.join(UPLOAD_DIR, name)
    if not os.path.isfile(path):
        return _json_error("not found", 404)
    ext = os.path.splitext(name)[1].lower()
    resp = make_response(send_file(path))
    resp.headers["X-Content-Type-Options"] = "nosniff"
    resp.headers["Content-Security-Policy"] = "default-src 'none'; sandbox"
    resp.headers["Cache-Control"] = "private, max-age=3600"
    if ext not in INLINE_EXT:
        resp.headers["Content-Disposition"] = "attachment"
    return resp


def run_flask():
    kwargs = {"host": "0.0.0.0", "port": HTTPS_PORT if SSL_ENABLED else HTTP_PORT, "threaded": True}
    if SSL_ENABLED:
        kwargs["ssl_context"] = (CERT_FILE, KEY_FILE)
    flask_app.run(**kwargs)


def start_flask_thread():
    return threading.Thread(target=run_flask, daemon=True).start()
