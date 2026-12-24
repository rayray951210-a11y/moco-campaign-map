#!/bin/sh
set -eu
python3 plan/grid.py
(
 cd plan
 g++ -std=c++17 -O3 -march=native solve.cpp -o solve
 g++ -std=c++17 -O3 -march=native refine.cpp -o refine
 for src in *.in; do
   name=${src%.in}
   ./solve 12 0 < "$src" > "$name.out"
   ./solve 72 71 < "$src" > "$name.b"
   ./solve 64 247 < "$src" > "$name.c"
   cat "$name.out" "$name.b" "$name.c" | ./refine "$src" > "$name.final"
 done
)
python3 plan/check.py
