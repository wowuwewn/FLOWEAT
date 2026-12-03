#!/usr/bin/env bash
# Rebuild the final contest video from this folder.
#   bash video/ad/build.sh
# Needs: node + playwright (Chromium), python3 (numpy, scipy, soundfile, pyloudnorm, pedalboard, librosa), ffmpeg.
# The music file is licensed (Mixkit) and is NOT in git: it is downloaded into out/ (gitignored).
# The real app/kiosk/test-video screenshots are NOT in git either: make them first with tools/capture.js
# against the running app (`npm run dev`, then `node video/ad/tools/capture.js`); they go to /tmp/claude-0/cap/.
set -euo pipefail
cd "$(dirname "$0")"
W=${WORK:-/tmp/floweat_ad}; mkdir -p out "$W"
SRC=out/mixkit_935_disco_aint_old_school.mp3
[ -f "$SRC" ] || curl -fsSL -A "Mozilla/5.0" -o "$SRC" https://assets.mixkit.co/music/935/935.mp3
DUR=$(python3 -c "import json;print(json.load(open('timing_contest.json'))['duration'])")
python3 -I music/edit935.py "$SRC" "$W/bed" music/plan_contest.json                      # music bed cut on the beat
PAGE=contest.html node render.js video "$W/video.mp4" 0 "$DUR"                              # picture (1920×1080, 30 fps)
python3 -I mix_contest.py "$W/bed/bed.wav" assets/vo assets/vo/contest M1 "$W/mix"         # narration + effects + music, subtitles
ffmpeg -y -v error -i "$W/video.mp4" -i "$W/mix/full_M1.wav" -i "$W/mix/full_M1.srt" -map 0:v -map 1:a -map 2:s \
  -c:v copy -c:a aac -b:a 320k -ar 48000 -c:s mov_text -metadata:s:s:0 language=kor -t "$DUR" out/FLOWEAT_contest_ad.mp4
TIMING=timing_contest.json python3 qa_full.py out/FLOWEAT_contest_ad.mp4 "$W/mix/full_M1.wav" "$W/mix/stem_full_music_M1.wav" \
  "$W/mix/stem_full_sfx_M1.wav" "$W/mix/stem_full_vo_M1.wav" "$W/mix/vo_spans_M1.json" "$W/mix/full_M1.srt" > "$W/qa.json"
echo "done: out/FLOWEAT_contest_ad.mp4 (QA: $W/qa.json)"
