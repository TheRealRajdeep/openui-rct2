#!/bin/bash
# usage: run3.sh <log name> <prompt> <seconds> ; VISIBLE game window with separate test settings
cd "$(dirname "$0")"; P=11811; rm -f userdata/plugin/*.js; mkdir -p build
npx esbuild src/test3.js --bundle --format=iife --target=es2022 --outfile=userdata/plugin/test3.js --define:PORT=$P --define:process.env.NODE_ENV='"production"' --log-level=warning 2>&1 | grep -v notice
npx esbuild src/bridge.mjs --bundle --platform=node --format=esm --outfile=build/bridge.mjs --log-level=warning 2>&1 | grep -v notice
ONLY=1 PANEL=1 PORT=$P timeout $3 node --env-file=../.env build/bridge.mjs "$2" > $1-ai.log 2>&1 & B=$!
sleep 1
timeout $3 "/c/Program Files/OpenRCT2/openrct2.com" "C:\\Program Files (x86)\\Steam\\steamapps\\common\\Rollercoaster Tycoon 2\\Scenarios\\Electric Fields.SC6" --no-install --user-data-path "$(cygpath -w "$PWD/userdata")" > $1-game.log 2>&1
kill $B 2>/dev/null; wait $B 2>/dev/null; echo finished
