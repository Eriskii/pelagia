#!/bin/zsh
# tools/v.sh name cols json
cd "$(dirname "$0")/.." && node tools/shot.mjs shots/$1.png $2 "$3" 2>&1 | grep -v '^log whale' | head -${4:-20}
