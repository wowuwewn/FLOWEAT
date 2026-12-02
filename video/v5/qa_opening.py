"""Objective QA for the V5 opening: motion continuity (frame-difference spikes vs planned cuts, flicker)
and beat sync (visual hits, effect onsets and music beats vs the 125 BPM grid).
usage: python3 qa_opening.py VIDEO.mp4 MIX.wav MUSIC_STEM.wav SFX_STEM.wav"""
import subprocess, sys, json
import numpy as np, soundfile as sf, librosa

vid, mix_p, mus_p, sfx_p = sys.argv[1:5]
FPS, BEAT = 30, 0.48
PLANNED_CUTS = [0.0, 1.92, 3.84, 5.76, 7.68, 8.16, 8.64, 9.12, 9.60, 10.08, 11.52]   # by design (beats/bars)
W, H = 192, 108
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', vid, '-vf', f'scale={W}:{H}', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True).stdout
fr = np.frombuffer(raw, np.uint8).reshape(-1, H, W, 3).astype(np.float32)
d = np.abs(np.diff(fr, axis=0)).mean(axis=(1, 2, 3))          # change into frame i+1
t = (np.arange(len(d)) + 1) / FPS
rep = {'frames': int(len(fr)), 'duration_s': round(len(fr) / FPS, 3)}
# 1) hard changes: frames whose change is far above the local level
med = np.median(d)
spikes = [(round(float(t[i]), 3), round(float(d[i]), 1)) for i in range(len(d)) if d[i] > max(12, 6 * med) and (i == 0 or d[i] > 2 * d[i - 1])]
def near(x, grid, tol=1.5 / FPS): return min(abs(x - g) for g in grid) <= tol
rep['hard_changes'] = spikes
rep['hard_changes_off_plan'] = [s for s in spikes if not near(s[0], PLANNED_CUTS)]
# 2) flicker: a big change immediately undone (A→B→A)
fl = []
for i in range(1, len(fr) - 1):
    a = np.abs(fr[i] - fr[i - 1]).mean(); b = np.abs(fr[i + 1] - fr[i]).mean(); c = np.abs(fr[i + 1] - fr[i - 1]).mean()
    if a > 10 and b > 10 and c < 0.35 * min(a, b): fl.append(round(i / FPS, 3))
rep['flicker_frames'] = fl
# 3) beat sync: visual hits vs grid
grid = np.arange(0, 13.5, BEAT / 4)                           # 16th-note grid
vis_hits = [s[0] for s in spikes]
rep['visual_hits_vs_16th_grid_ms'] = [round(float(min(abs(h - grid))) * 1000) for h in vis_hits]
# 4) effect onsets vs 16th grid
sfx, sr = sf.read(sfx_p); x = sfx.mean(1) if sfx.ndim > 1 else sfx
on = librosa.onset.onset_detect(y=x.astype(np.float32), sr=sr, units='time', backtrack=False)
rep['sfx_onsets'] = len(on)
off = [float(min(abs(o - grid))) for o in on]
rep['sfx_onsets_within_1_frame_of_16th_grid'] = f'{sum(o <= 1 / FPS for o in off)}/{len(off)}'
# 5) music beats vs grid (constant detector latency reported separately)
mus, sr = sf.read(mus_p); y = librosa.resample(mus.mean(1).astype(np.float32), orig_sr=sr, target_sr=22050)
_, b = librosa.beat.beat_track(y=y, sr=22050, units='time', start_bpm=125, tightness=800)
bo = np.array([min(abs(x - np.arange(0, 13.5, BEAT))) for x in b])
rep['music_beats_vs_grid_ms_median'] = round(float(np.median(bo)) * 1000, 1)
rep['music_beats_vs_grid_ms_p90'] = round(float(np.percentile(bo, 90)) * 1000, 1)
print(json.dumps(rep, ensure_ascii=False, indent=1))
