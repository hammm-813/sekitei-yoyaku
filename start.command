#!/bin/bash
# Mac用:ダブルクリックで起動
cd "$(dirname "$0")" || exit 1
export PATH="$PATH:/usr/local/bin:/opt/homebrew/bin"
if ! node -e "require('node:sqlite')" >/dev/null 2>&1; then
  echo "Node.js 22.13以上が必要です。https://nodejs.org/ からLTS版を入れて、もう一度開いてください。"
  read -r -p "Enterキーで閉じます"; exit 1
fi
(sleep 2; open "http://localhost:8000") &
echo "使っている間は、この画面を閉じないでください。"
node --no-warnings server.js
read -r -p "終了しました。Enterキーで閉じます"
