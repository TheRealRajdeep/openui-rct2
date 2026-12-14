#!/bin/bash
# usage: duel.sh <scenario> <seconds> ; same park with and without the coaster, at the same time, no window
cd "$(dirname "$0")"; mkdir -p build
for r in true false; do sed "s/WITH_RIDE/$r/g" src/test4.js > "src/test4_$r.js"; mkdir -p "userdata_$r/plugin"; cp userdata/config.ini "userdata_$r/"; rm -f "userdata_$r"/plugin/*.js
npx esbuild "src/test4_$r.js" --bundle --format=iife --target=es2022 --outfile="userdata_$r/plugin/t.js" --log-level=warning 2>&1 | grep -v notice
timeout "$2" "/c/Program Files/OpenRCT2/openrct2.com" "C:/Program Files (x86)/Steam/steamapps/common/Rollercoaster Tycoon 2/Scenarios/${1:?}.SC6" --headless --no-install --user-data-path "$(cygpath -w "$PWD/userdata_$r")" > "duel_$r.log" 2>&1 < /dev/null & done; wait
for r in true false; do echo "##### coaster=$r"; sed 's/\x1b\[[0-9;]*m//g' "duel_$r.log" | grep -aE "^'|rror" | cut -c1-330; done
