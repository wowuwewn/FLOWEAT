#!/usr/bin/env bash
# Restore the V5 media that is NOT in git (licensed music) and rebuild everything derived from it.
# Usage: bash video/v5/restore_assets.sh   (from the repo root)
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p out /tmp/claude-0/v5/bed /tmp/claude-0/v5/open2
SRC=out/mixkit_935_disco_aint_old_school.mp3
if [ ! -f "$SRC" ]; then curl -fsSL -A "Mozilla/5.0" -o "$SRC" https://assets.mixkit.co/music/935/935.mp3; fi
sha256sum "$SRC"
python3 music/edit935.py "$SRC" /tmp/claude-0/v5/bed                 # 75 s music bed + beat grid
node render.js video /tmp/claude-0/v5/open2/v.mp4 0 13.44           # opening picture
python3 mix_open_v3.py /tmp/claude-0/v5/bed/bed.wav assets/vo M1 /tmp/claude-0/v5/open2
ffmpeg -v error -y -i /tmp/claude-0/v5/open2/v.mp4 -i /tmp/claude-0/v5/open2/opening_v3_M1.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 256k -ar 48000 -movflags +faststart -shortest out/FLOWEAT_V5_opening_M1_rebuilt.mp4
echo done
