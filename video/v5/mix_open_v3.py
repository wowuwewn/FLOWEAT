"""Mix the V5 opening v3 (0–13.44 s) — 5.76–9.60 s rebuilt around 줄은? / 자리는?: music bed + new narration + action-tied effects. Separate stems kept.
usage: python3 -I mix_open.py BED.wav VO_DIR VOICE OUT_DIR"""
import sys, os, json
import numpy as np, soundfile as sf, pyloudnorm as pyln
from scipy.signal import resample_poly
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sfx as X
SR = 48000; DUR = 13.44; BEAT = 0.48
bed_p, vo_dir, voice, out = sys.argv[1:5]
os.makedirs(out, exist_ok=True)
n = int(DUR * SR)
def track(): return np.zeros(n)
def place(buf, s, t, g=1.0):
    i = int(t * SR); m = min(len(s), n - i)
    if m > 0: buf[i:i + m] += s[:m] * g
bed, sr = sf.read(bed_p); bed = bed[:n]
# narration (line, time)
VO = [('o1', 0.52), ('o2a', 5.78), ('o2b', 6.80), ('o3', 9.70), ('o4', 10.16), ('o5', 11.60)]
vo = track(); spans = []
for k, t in VO:
    w, r = sf.read(f'{vo_dir}/{voice}_{k}.wav'); w = resample_poly(w, SR, r)
    place(vo, w, t); spans.append((t, t + len(w) / SR))
vo *= 10 ** ((-17.0 - pyln.Meter(SR).integrated_loudness(np.stack([vo, vo], 1)[np.abs(vo) > 1e-4] if False else np.stack([vo, vo], 1))) / 20)
# effects, each tied to an action on screen
fx = track()
for i, f in enumerate([700, 800, 1100, 900, 1000]): place(fx, X.tok(f, 0.45), i * 0.12)          # digits land
place(fx, X.whoosh(0.25, True, 0.25), 0.55); place(fx, X.hit(0.55), 1.08)                          # words
place(fx, X.whoosh(0.35, True, 0.35), 1.84); place(fx, X.pop(520, 0.4), 2.03); place(fx, X.pop(700, 0.4), 2.1)  # morph, dots → duo
for j in range(4): place(fx, X.boing(380 + 70 * j, 0.22), 2.40 + 0.24 * j)                        # hops land on 8th notes
place(fx, X.whoosh(0.5, True, 0.45, 200, 9000), 3.38); place(fx, X.thump(0.6), 3.84)              # portal zoom → land in the hall
place(fx, X.whoosh(0.55, False, 0.3), 4.85)                                                         # tray passer
place(fx, X.thump(0.55), 5.76); place(fx, X.click(1800, 0.16), 5.78)                              # 줄은? hit, the long line lights up
for i, f in enumerate([420, 470, 520]): place(fx, X.tok(f, 0.42), 5.76 + i * BEAT / 4)              # 줄 · 은 · ? land on 16ths
place(fx, X.whoosh(0.32, True, 0.35, 400, 7000), 6.42)                                              # the line breaks apart
for j in range(10): place(fx, X.tok(300 + 25 * j, 0.16), 6.70 + j * 0.022)                         # pieces land as tables
for i, f in enumerate([560, 630, 700, 760]): place(fx, X.tok(f, 0.42), 6.72 + i * BEAT / 4)         # 자 · 리 · 는 · ? on 16ths
for k in range(8): place(fx, X.pop(700 + 60 * k, 0.12), 6.75 + k * BEAT / 4)                        # seats fill up, none left
place(fx, X.click(3200, 0.12), 8.66); place(fx, X.click(2600, 0.1), 8.70)                          # tray clink (식판 들고)
for i in range(4): place(fx, X.hit(0.5), 7.68 + i * BEAT)                                           # beat words
place(fx, X.whir(0.48, 0.3), 9.6)                                                                   # rewind
for i in range(13): place(fx, X.click(2200 + (i % 3) * 300, 0.12), 10.16 + i * 0.075)              # typing
place(fx, X.swipe(0.3), 11.2)                                                                        # phone up
place(fx, X.impact(0.8), 11.52); place(fx, X.shimmer(0.22), 11.6)                                  # reveal
for i in range(7): place(fx, X.click(3000 + i * 120, 0.08), 11.64 + i * 0.06)                       # wordmark reveal
place(fx, X.blip(1568, 0.12), 12.55); place(fx, X.blip(2093, 0.1), 12.62)                           # tagline
# duck music under narration (gentle, 3 dB), recovering after
duck = np.ones(n)
tt = np.arange(n) / SR
for a, b in spans:
    duck = np.minimum(duck, np.interp(tt, [a - 0.08, a, b, b + 0.2], [1, 0.7, 0.7, 1], left=1, right=1))
mus = bed * duck[:, None]
mix = mus + np.stack([vo, vo], 1) + np.stack([fx, fx], 1) * 0.9
L = pyln.Meter(SR).integrated_loudness(mix); mix *= 10 ** ((-16.0 - L) / 20)
# true-peak safety (4x oversampled)
from scipy.ndimage import minimum_filter1d
def limit(x, ceil=10 ** (-1.5 / 20), look=0.005, rel=0.06):
    for _ in range(3):
        up = np.abs(resample_poly(x, 4, 1, axis=0)).max(1).reshape(-1, 4).max(1)[:len(x)]
        need = np.minimum(1.0, ceil / np.maximum(up, 1e-9))
        g = minimum_filter1d(need, size=2 * int(look * SR) + 1)
        k = np.exp(-1 / (rel * SR)); out = np.empty_like(g); cur = 1.0
        for i in range(len(g)):
            cur = g[i] if g[i] < cur else k * cur + (1 - k) * g[i]; out[i] = cur
        x = x * out[:, None]
        if np.abs(resample_poly(x, 4, 1, axis=0)).max() <= 10 ** (-1.0 / 20): break
    return x
mix = limit(mix)
L = pyln.Meter(SR).integrated_loudness(mix); mix *= 10 ** ((-16.0 - L) / 20); mix = limit(mix)
sf.write(f'{out}/opening_v3_{voice}.wav', mix, SR, subtype='PCM_24')
for nm, a in [('music', mus), ('vo', np.stack([vo, vo], 1)), ('sfx', np.stack([fx, fx], 1))]: sf.write(f'{out}/stem_v3_{nm}_{voice}.wav', a, SR, subtype='PCM_24')
print(voice, 'LUFS', round(pyln.Meter(SR).integrated_loudness(mix), 2), 'TP', round(20 * np.log10(np.abs(resample_poly(mix, 4, 1, axis=0)).max()), 2))
