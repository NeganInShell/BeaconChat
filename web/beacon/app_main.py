"""Application bootstrap: initialize storage and launch HTTP + WebSocket servers."""

import asyncio
import os
import subprocess

from . import state
from .config import (
    CERT_DIR,
    CERT_FILE,
    HTTP_PORT,
    HTTPS_PORT,
    KEY_FILE,
    SSL_ENABLED,
    WS_PORT,
    WSS_PORT,
)
from .db.core import init_db
from .http_api import start_flask_thread
from .realtime import run_ws


def _print_lan_qr(url: str) -> None:
    try:
        import qrcode  # type: ignore

        qr = qrcode.QRCode(border=1)
        qr.add_data(url)
        qr.make(fit=True)
        matrix = qr.get_matrix()
        black = "\033[40m  \033[0m"
        white = "\033[47m  \033[0m"
        print("  Scan QR (same Wi-Fi/LAN):", flush=True)
        for row in matrix:
            print("  " + "".join(black if cell else white for cell in row), flush=True)
    except (ImportError, OSError, RuntimeError, ValueError):
        print("  QR: (برای نمایش QR بسته qrcode نصب باشد)", flush=True)


def _ensure_self_signed_cert(ip: str) -> None:
    os.makedirs(CERT_DIR, exist_ok=True)
    if os.path.exists(CERT_FILE) and os.path.exists(KEY_FILE):
        return
    cmd = [
        "openssl", "req", "-x509", "-newkey", "rsa:2048", "-sha256", "-days", "365",
        "-nodes", "-keyout", KEY_FILE, "-out", CERT_FILE,
        "-subj", f"/CN={ip}",
        "-addext", f"subjectAltName=DNS:localhost,IP:127.0.0.1,IP:{ip}",
    ]
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def main():
    ip = state.get_local_ip()
    if SSL_ENABLED:
        _ensure_self_signed_cert(ip)
    init_db()
    start_flask_thread()
    if SSL_ENABLED:
        url = f"https://{ip}:{HTTPS_PORT}"
        local = f"https://127.0.0.1:{HTTPS_PORT}"
        ws = f"wss://{ip}:{WSS_PORT}"
    else:
        url = f"http://{ip}:{HTTP_PORT}"
        local = f"http://127.0.0.1:{HTTP_PORT}"
        ws = f"ws://{ip}:{WS_PORT}"
    print("\n⚡ BEACON CHAT — WEB ⚡", flush=True)
    print(f"  Web UI : {url}", flush=True)
    print(f"  Local  : {local}", flush=True)
    print(f"  WS     : {ws}", flush=True)
    _print_lan_qr(url)
    if SSL_ENABLED:
        print("  HTTPS/WSS محلی فعال است (گواهی self-signed).", flush=True)
    print("  یکی سیستم رو هاست می‌کنه، بقیه با همین آدرس/QR وصل می‌شن.", flush=True)
    print("  Waiting for party guests...\n", flush=True)
    try:
        asyncio.run(run_ws())
    except KeyboardInterrupt:
        print("\nServer stopped.")


if __name__ == "__main__":
    main()
