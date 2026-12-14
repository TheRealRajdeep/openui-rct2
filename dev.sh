#!/bin/bash
# Scripted test run with its own folder and port, so it never clashes with a game started by play.cmd.
# usage: dev.sh hidden|window <seconds> <log> ['DRIVE json'] [park file]
cd "$(dirname "$0")"; T=.test; mkdir -p $T/plugin $T/logs $T/object; [ -f $T/config.ini ] || cp spike/userdata/config.ini $T/config.ini
rm -f $T/plugin/openui-park.js; npx esbuild plugin/src/main.js --bundle --format=iife --target=es2022 --outfile=$T/plugin/openui-park.js --define:PORT=11812 --log-level=warning 2>&1 | grep -v notice; [ -f $T/plugin/openui-park.js ] || { echo "BUILD FAILED"; exit 1; }; cp art/out/*.parkobj $T/object/ 2>/dev/null
PORT=11812 DRIVE="$4" timeout "$2" node --env-file=.env server/index.js > "$T/logs/${3:?}-ai.log" 2>&1 & S=$!
H=""; [ "$1" = hidden ] && H="--headless"
timeout "$2" "/c/Program Files/OpenRCT2/openrct2.com" "$(cygpath -w "$PWD/${5:-saves/failing-park.park}")" $H --no-install --user-data-path "$(cygpath -w "$PWD/$T")" > "$T/logs/${3:?}-game.log" 2>&1 < /dev/null
kill $S 2>/dev/null; wait $S 2>/dev/null; echo "== done"
