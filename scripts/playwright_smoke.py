#!/usr/bin/env python3
"""Responsive smoke test for BeaconChat.

Requires:
  pip install playwright
  python -m playwright install chromium

Usage:
  python3 scripts/playwright_smoke.py --base-url http://127.0.0.1:8080
"""
from __future__ import annotations

import argparse
from pathlib import Path

from playwright.sync_api import sync_playwright


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--base-url", default="http://127.0.0.1:8080")
    parser.add_argument("--out", default="docs/telegram-benchmark/playwright")
    args = parser.parse_args()
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)

    viewports = [
        ("desktop", {"width": 1366, "height": 900}),
        ("mobile", {"width": 390, "height": 844}),
    ]
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        for name, vp in viewports:
            context = browser.new_context(viewport=vp)
            page = context.new_page()
            page.goto(args.base_url, wait_until="networkidle")
            page.screenshot(path=str(out / f"{name}-login.png"), full_page=True)
            context.close()
        browser.close()
    print(f"Saved screenshots to {out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
