"""Application bootstrap: initialize storage and launch HTTP + WebSocket servers."""

import asyncio

from . import state
from .config import HTTP_PORT, WS_PORT
from .db.core import init_db
from .http_api import start_flask_thread
from .realtime import run_ws


def main():
    ip = state.get_local_ip()
    init_db()
    start_flask_thread()
    print("\n⚡ BEACON CHAT — WEB ⚡", flush=True)
    print(f"  Web UI : http://{ip}:{HTTP_PORT}", flush=True)
    print(f"  Local  : http://127.0.0.1:{HTTP_PORT}", flush=True)
    print(f"  WS     : ws://{ip}:{WS_PORT}", flush=True)
    print("  Waiting for party guests...\n", flush=True)
    try:
        asyncio.run(run_ws())
    except KeyboardInterrupt:
        print("\nServer stopped.")


if __name__ == "__main__":
    main()
