"""Objective QA for the V5 75 s film.
 1 motion: frame-difference spikes vs planned cuts, A→B→A flicker, frozen stretches, blank frames
 2 beat sync: planned cuts vs bar/beat grid, effect onsets vs 16th grid, music beats vs grid
 3 audio: loudness, true peak, the one-beat music stop, tail
 4 narration: local ASR of every line from the VO stem vs the script; subtitle timing and reading speed
usage: python3 qa_full.py VIDEO.mp4 MIX.wav MUSIC.wav SFX.wav VO.wav VO_SPANS.json SRT"""
import subprocess, sys, json, re
import numpy as np, soundfile as sf, librosa, pyloudnorm as pyln
from scipy.signal import resample_poly

vid, mix_p, mus_p, sfx_p, vo_p, spans_p, srt_p = sys.argv[1:8]
import os
FPS, BEAT, BAR = 30, 0.48, 1.92
TIMING = json.load(open(os.environ.get('TIMING') or os.path.join(os.path.dirname(os.path.abspath(__file__)), 'timing.json')))   # TIMING=timing_contest.json for the contest cut
DUR = TIMING['duration']
def s2n(ts):
    for ns, a, b, sp in TIMING['segments']:
        if a - 1e-6 <= ts < b - 1e-6: return round(ns + (ts - a) / sp, 3)
    return None
# by design: opening cuts + every section cut in film5.js + real-screen changes (app source swaps, kiosk steps)
SRC_CUTS = [0.0, 1.92, 3.84, 5.76, 7.68, 8.16, 8.64, 9.12, 9.60, 10.08, 11.52,
            13.44, 15.36, 18.00, 21.12, 21.36, 22.20, 26.88, 27.12, 28.08, 32.64, 36.48, 37.44, 38.04, 42.24, 46.08, 47.04, 47.64,
            51.84, 53.76, 54.36, 54.84, 55.44, 56.16, 57.60, 61.44, 63.36, 63.60, 64.32, 64.80, 69.12, 70.56, 70.80, 72.96,
            71.04, 110.0, 120.0, 130.0, 131.92]   # ≥ 110: added scenes (wait formula, table rules, call monitor → table wipe)
PLANNED_CUTS = [c for c in (s2n(x) for x in SRC_CUTS) if c is not None]
if 'planned_cuts' in TIMING: PLANNED_CUTS = sorted(set(PLANNED_CUTS + TIMING['planned_cuts']))      # contest cut: every cut is listed      # v1 source cuts placed on the v2 film timeline
SECTION_CUTS = [c for c in (s2n(x) for x in [13.44, 15.36, 21.12, 26.88, 32.64, 110.0, 36.48, 42.24, 120.0, 46.08, 53.76, 57.60, 130.0, 64.32, 71.04, 72.96]) if c is not None]
if 'section_cuts' in TIMING: SECTION_CUTS = TIMING['section_cuts']
W, H = 192, 108
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', vid, '-vf', f'scale={W}:{H}', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True).stdout
fr = np.frombuffer(raw, np.uint8).reshape(-1, H, W, 3).astype(np.float32)
d = np.abs(np.diff(fr, axis=0)).mean(axis=(1, 2, 3)); t = (np.arange(len(d)) + 1) / FPS
rep = {'frames': int(len(fr)), 'duration_s': round(len(fr) / FPS, 3)}
med = np.median(d)
spikes = [(round(float(t[i]), 3), round(float(d[i]), 1)) for i in range(len(d)) if d[i] > max(12, 6 * med) and (i == 0 or d[i] > 2 * d[i - 1])]
def near(x, grid, tol=1.5 / FPS): return min(abs(x - g) for g in grid) <= tol
rep['hard_changes'] = len(spikes)
rep['hard_changes_off_plan'] = [s for s in spikes if not near(s[0], PLANNED_CUTS)]
fl = []
for i in range(1, len(fr) - 1):
    a = d[i - 1]; b = d[i]; c = np.abs(fr[i + 1] - fr[i - 1]).mean()
    if a > 10 and b > 10 and c < 0.35 * min(a, b): fl.append(round(i / FPS, 3))
rep['flicker_frames'] = fl
# frozen stretches (> 1.2 s with no visible change) and near-blank frames
still = d < 0.05; runs = []; s0 = None
for i, v in enumerate(list(still) + [False]):
    if v and s0 is None: s0 = i
    if not v and s0 is not None:
        if (i - s0) / FPS > 1.2: runs.append((round((s0 + 1) / FPS, 2), round((i + 1) / FPS, 2)))
        s0 = None
rep['frozen_over_1.2s'] = runs
sd = fr.std(axis=(1, 2, 3)); rep['near_blank_frames_s'] = [round(i / FPS, 2) for i in np.where(sd < 3)[0]][:20]
# planned cuts on the grid
g16 = np.arange(0, DUR + 0.01, BEAT / 4)
rep['planned_cuts_off_16th_ms'] = {c: round(float(min(abs(c - g16))) * 1000) for c in PLANNED_CUTS if min(abs(c - g16)) > 0.034}
rep['section_cuts_on_downbeat'] = {c: abs(c / BAR - round(c / BAR)) < 1e-6 for c in SECTION_CUTS}
# effects vs 16th grid
sfx, sr = sf.read(sfx_p); x = sfx.mean(1) if sfx.ndim > 1 else sfx
on = librosa.onset.onset_detect(y=x.astype(np.float32), sr=sr, units='time', backtrack=False)
off = [float(min(abs(o - g16))) for o in on]
rep['sfx_onsets'] = len(on); rep['sfx_onsets_within_1_frame_of_16th_grid'] = f'{sum(o <= 1 / FPS for o in off)}/{len(off)}'
# music beats vs grid
mus, sr = sf.read(mus_p); m = mus.mean(1)
y = librosa.resample(m.astype(np.float32), orig_sr=sr, target_sr=22050)
_, b = librosa.beat.beat_track(y=y, sr=22050, units='time', start_bpm=125, tightness=800)
bo = np.array([min(abs(v - np.arange(0, DUR, BEAT))) for v in b])
rep['music_beats_detected'] = len(b)
rep['music_beats_vs_grid_ms_median'] = round(float(np.median(bo)) * 1000, 1); rep['music_beats_vs_grid_ms_p90'] = round(float(np.percentile(bo, 90)) * 1000, 1)
def rms_db(a, t0, t1): seg = a[int(t0 * sr):int(t1 * sr)]; return round(float(20 * np.log10(np.sqrt((seg ** 2).mean()) + 1e-9)), 1)
CS = TIMING.get('call_stop', 78.72)
rep['music_rms_db_call_stop'] = rms_db(m, CS + 0.04, CS + 0.9); rep['music_rms_db_before_call_stop'] = rms_db(m, CS - 1.0, CS - 0.1)
# audio
mix, sr = sf.read(mix_p)
rep['mix_lufs'] = round(pyln.Meter(sr).integrated_loudness(mix), 2)
rep['mix_true_peak_dbtp'] = round(float(20 * np.log10(np.abs(resample_poly(mix, 4, 1, axis=0)).max())), 2)
rep['mix_last_50ms_rms_db'] = rms_db(mix.mean(1), DUR - 0.05, DUR)
# narration ASR per line (from the VO stem) + subtitles
import sherpa_onnx
dd = '/tmp/claude-0/tts/sherpa-onnx-zipformer-korean-2024-06-24'
asr = sherpa_onnx.OfflineRecognizer.from_transducer(encoder=f'{dd}/encoder-epoch-99-avg-1.int8.onnx', decoder=f'{dd}/decoder-epoch-99-avg-1.int8.onnx', joiner=f'{dd}/joiner-epoch-99-avg-1.int8.onnx', tokens=f'{dd}/tokens.txt', num_threads=4)
vo, sr = sf.read(vo_p); vo = vo.mean(1)
spans = json.load(open(spans_p)); lines = []
for s in spans:
    seg = vo[int(s['start'] * sr):int((s['end'] + 0.05) * sr)].astype(np.float32)
    st = asr.create_stream(); st.accept_waveform(sr, np.concatenate([seg, np.zeros(int(0.25 * sr), np.float32)])); asr.decode_stream(st)
    lines.append({'t': s['start'], 'script': s['text'], 'asr': st.result.text})
rep['narration_asr'] = lines
srt = open(srt_p, encoding='utf-8').read().strip().split('\n\n'); subs = []
for blk in srt:
    L = blk.split('\n'); a, b = L[1].split(' --> ')
    f = lambda z: int(z[:2]) * 3600 + int(z[3:5]) * 60 + int(z[6:8]) + int(z[9:]) / 1000
    subs.append((f(a), f(b), ' '.join(L[2:])))
rep['subtitles'] = len(subs)
rep['subtitle_overlaps'] = [(subs[i - 1][2], subs[i][2]) for i in range(1, len(subs)) if subs[i][0] < subs[i - 1][1] - 1e-3]
rep['subtitle_max_chars_per_s'] = round(max(len(re.sub(r'\s', '', s)) / (b - a) for a, b, s in subs), 1)
rep['subtitles_match_spans'] = all(abs(a - s['start']) < 0.01 for (a, _, _), s in zip(subs, spans))
print(json.dumps(rep, ensure_ascii=False, indent=1))
