#!/bin/bash
# usage: solo.sh <src> <scenario> <seconds> <log> ; single player, no window, separate settings
cd "$(dirname "$0")"; rm -f userdata/plugin/*.js; mkdir -p build
npx esbuild "src/${1:?}.js" --bundle --format=iife --target=es2022 --outfile="userdata/plugin/${1:?}.js" --define:process.env.NODE_ENV='"production"' --log-level=warning 2>&1 | grep -v notice
timeout "$3" "/c/Program Files/OpenRCT2/openrct2.com" "C:/Program Files (x86)/Steam/steamapps/common/Rollercoaster Tycoon 2/Scenarios/${2:?}.SC6" --headless --no-install --user-data-path "$(cygpath -w "$PWD/userdata")" > "${4:?}.log" 2>&1 < /dev/null
sed 's/\x1b\[[0-9;]*m//g' "${4:?}.log" | grep -aE "^'|rror" | cut -c1-420
