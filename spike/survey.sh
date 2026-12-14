#!/bin/bash
cd "$(dirname "$0")"; UD="$(cygpath -w "$PWD/userdata")"; DIR="C:/Program Files (x86)/Steam/steamapps/common/Rollercoaster Tycoon 2/Scenarios"
while IFS= read -r name; do timeout 8 "/c/Program Files/OpenRCT2/openrct2.com" host "${DIR:?}/${name:?}.SC6" --headless --address 127.0.0.1 --port 11799 --user-data-path "$UD" > "survey/${name:?}.log" 2>&1 < /dev/null
printf '%s => ' "$name"; grep -ao 'SURVEY .*}' "survey/${name:?}.log" | cut -c8- || echo "no data"; done
