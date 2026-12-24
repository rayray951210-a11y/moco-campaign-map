#!/bin/sh
set -eu
python3 plan/grid.py
g++ -std=c++17 -O3 -march=native plan/warp.cpp -o plan/warp
python3 plan/warp.py
python3 plan/verify-warp.py
