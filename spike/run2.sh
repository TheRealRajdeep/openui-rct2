#!/bin/bash
# usage: run2.sh <log name> <prompt> ; AI + game together, no window, local only
cd "$(dirname "$0")"; P=11811; rm -f userdata/plugin/*.js
npx esbuild src/test2.js --bundle --format=iife --target=es2022 --outfile=userdata/plugin/test2.js --define:PORT=$P --log-level=warning 2>&1 | grep -v notice
npx esbuild src/bridge.mjs --bundle --platform=node --format=esm --outfile=build/bridge.mjs --log-level=warning 2>&1 | grep -v notice
PORT=$P timeout 520 node --env-file=../.env build/bridge.mjs "$2" > $1-ai.log 2>&1 & B=$!
sleep 2
timeout 515 "/c/Program Files/OpenRCT2/openrct2.com" host "C:\\Program Files (x86)\\Steam\\steamapps\\common\\Rollercoaster Tycoon 2\\Scenarios\\Electric Fields.SC6" --headless --address 127.0.0.1 --port 11799 --user-data-path "$(cygpath -w "$PWD/userdata")" > $1-game.log 2>&1 & G=$!
wait $B; kill $G 2>/dev/null; wait $G 2>/dev/null
echo "== AI"; cat $1-ai.log; echo "== GAME"; sed 's/\x1b\[[0-9;]*m//g' $1-game.log | grep -E "^'\[|rror" | cut -c1-300
