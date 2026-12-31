#!/usr/bin/env bash
set -euo pipefail

echo "==> BeaconChat Termux installer"
echo "==> Updating packages (first time needs internet)"
pkg update -y
pkg upgrade -y || true
pkg install -y python git

cd "$(dirname "$0")/.."
cd web

python -m pip install --upgrade pip
python -m pip install -r requirements.txt

echo ""
echo "✅ نصب تمام شد."
echo "برای اجرا:"
echo "  cd $(pwd)"
echo "  python -m beacon.app_main"
