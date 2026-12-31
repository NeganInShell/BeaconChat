#!/usr/bin/env bash
set -euo pipefail

echo "==> BeaconChat Linux installer"
cd "$(dirname "$0")/.."/web

if ! command -v python3 >/dev/null 2>&1; then
  echo "python3 پیدا نشد. لطفاً Python 3 را نصب کن."
  exit 1
fi

python3 -m pip install --upgrade pip
python3 -m pip install -r requirements.txt

echo ""
echo "✅ نصب تمام شد."
echo "برای اجرا:"
echo "  cd $(pwd)"
echo "  python3 -m beacon.app_main"
