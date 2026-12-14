#!/bin/bash
# usage: run.sh <src> <seconds> ; runs the game without a window, local only
cd "$(dirname "$0")"; rm -f userdata/plugin/*.js
npx esbuild src/$1.js --bundle --format=iife --target=es2022 --outfile=userdata/plugin/$1.js --log-level=warning --define:WHICH="\"${3:-base}\"" || exit 1
timeout $2 "/c/Program Files/OpenRCT2/openrct2.com" host "C:\\Program Files (x86)\\Steam\\steamapps\\common\\Rollercoaster Tycoon 2\\Scenarios\\Electric Fields.SC6" --headless --address 127.0.0.1 --port 11799 --user-data-path "$(cygpath -w "$PWD/userdata")" 2>&1 | sed 's/\x1b\[[0-9;]*m//g' > $1-${3:-base}.log
grep -nE "^'|rror" $1-${3:-base}.log | head -60
