#!/bin/bash
# Syntax check, build, replay seeds 7 and 11, and compare each with its reference in baseline/.
# MATCH means the simulation is unchanged line for line. After an intended change, explain every difference, then copy out/s7.txt and out/s11.txt over baseline/.
here="$(cd "$(dirname "$0")" && pwd)"; root="$(cd "$here/../.." && pwd)"
cd "$root" && cat src/[0-9]*.js > /tmp/shofar_all.mjs && node --check /tmp/shofar_all.mjs || exit 1
npm run build >/dev/null || exit 1
rm -f "$here/out/s7.txt" "$here/out/s11.txt"
node "$here/rep.mjs" s7 7 >/tmp/shofar_r7.log 2>&1 & node "$here/rep.mjs" s11 11 >/tmp/shofar_r11.log 2>&1 & wait
cat /tmp/shofar_r7.log /tmp/shofar_r11.log
for s in s7 s11; do if cmp -s "$here/out/$s.txt" "$here/baseline/$s.txt"; then echo "$s MATCH"; else echo "$s DIFFER"; diff "$here/out/$s.txt" "$here/baseline/$s.txt" | head -8 | cut -c1-220; fi; done
