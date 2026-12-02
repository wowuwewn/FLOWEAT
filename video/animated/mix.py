"""FLOWEAT animated film — audio mix (48 kHz stereo, 75.000 s).

Sources: the team's existing male narration clips (re-timed, one clip trimmed), the existing self-made
score and outdoor ambience stems, a cafeteria murmur built from the narration voice itself (chopped,
pitch-shifted, reversed, low-passed so no word is intelligible) and synthesised UI/foley sounds.
Outputs mix.wav and subs.json (speech start/end of every placed clip, for subtitle timing).
usage: python3 mix.py NARRATION_DIR STEMS_DIR TRIMMED_11_WAV OUT_DIR
"""
import json, sys
import numpy as np
import soundfile as sf
from scipy.signal import resample_poly, butter, sosfilt, fftconvolve
import pyloudnorm as pyln

NAR, STEMS, N11, OUT = sys.argv[1:5]
SR = 48000
DUR = 75.0
N = int(SR * DUR)
rng = np.random.default_rng(1947)


def load(path, mono=True):
    a, sr = sf.read(path, dtype='float64')
    if a.ndim > 1 and mono:
        a = a.mean(1)
    if sr != SR:
        a = resample_poly(a, SR, sr, axis=0)
    return a


def track():
    return np.zeros((N, 2))


def place(dst, sig, t, gain_db=0.0, pan=0.0):
    i = int(round(t * SR))
    if sig.ndim == 1:
        l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
        sig = np.stack([sig * l * np.sqrt(2), sig * r * np.sqrt(2)], 1)
    j = min(N, i + len(sig))
    if j > i >= 0:
        dst[i:j] += sig[: j - i] * 10 ** (gain_db / 20)


def env(points):
    """piecewise-linear gain envelope in dB: [(t, db), ...] → linear gain per sample"""
    ts = np.array([p[0] for p in points]) * SR
    db = np.array([p[1] for p in points])
    return 10 ** (np.interp(np.arange(N), ts, db) / 20)


def lp(x, hz, order=4):
    return sosfilt(butter(order, hz, 'low', fs=SR, output='sos'), x, axis=0)


def hp(x, hz, order=2):
    return sosfilt(butter(order, hz, 'high', fs=SR, output='sos'), x, axis=0)


def fade(x, a=0.01, b=0.01):
    x = x.copy()
    na, nb = int(a * SR), int(b * SR)
    if na:
        x[:na] *= np.linspace(0, 1, na)[:, None] if x.ndim > 1 else np.linspace(0, 1, na)
    if nb:
        x[-nb:] *= np.linspace(1, 0, nb)[:, None] if x.ndim > 1 else np.linspace(1, 0, nb)
    return x


def speech_span(x, thr_db=-38):
    w = int(0.01 * SR)
    e = np.array([20 * np.log10(np.sqrt(np.mean(x[i:i + w] ** 2)) + 1e-9) for i in range(0, len(x) - w, w)])
    idx = np.where(e > thr_db)[0]
    return idx[0] * 0.01, (idx[-1] + 1) * 0.01


# ------------------------------------------------------------------ narration
PLAN = [('01', 0.5), ('03', 4.6), ('04', 11.4), ('02', 14.4), ('08', 28.2), ('05', 33.9), ('06', 42.9),
        ('10', 51.4), ('11t', 59.0), ('13', 62.4), ('14', 66.3), ('20', 71.4)]
nar = track()
spans = []
for name, t in PLAN:
    x = load(N11) if name == '11t' else load(f'{NAR}/{name}.wav')
    x = hp(x, 70)
    s0, s1 = speech_span(x)
    spans.append({'clip': name, 'start': round(t + s0, 2), 'end': round(t + s1, 2)})
    place(nar, fade(x, 0.005, 0.03), t, 0.0, 0.0)
# narration loudness: bring the voice to about -18 LUFS on its own
meter = pyln.Meter(SR)
nl = meter.integrated_loudness(nar)
nar *= 10 ** ((-18.0 - nl) / 20)

# speech activity (for ducking)
act = np.zeros(N)
for s in spans:
    act[int((s['start'] - 0.15) * SR): int((s['end'] + 0.25) * SR)] = 1
k = int(0.25 * SR)
act = np.convolve(act, np.ones(k) / k, mode='same')
duck = 10 ** ((-7.0 * act) / 20)

# ------------------------------------------------------------------ music (existing score stem)
score = load(f'{STEMS}/score.flac', mono=False)
if score.ndim == 1:
    score = np.stack([score, score], 1)
score = score[:N]
mus = track()
mus[: len(score)] += score
# tape-rewind 10.0–11.0: score 3–10 s reversed and squeezed into 1 s
seg = score[int(3 * SR): int(10 * SR)][::-1]
rw = resample_poly(seg, 1, 7, axis=0)
mus[int(10.0 * SR): int(11.0 * SR)] = 0
place(mus, fade(rw, 0.05, 0.1), 10.0, -4)
music_env = env([(0, -9), (0.4, -6), (4.4, -6), (5.0, -8), (10.0, -8), (11.0, -6), (13.2, -6), (14.2, -9), (33.4, -9), (37.6, -10),
                 (51.2, -10), (51.4, -8), (62.0, -8), (65.8, -8), (66.1, -6), (70.0, -6), (71.2, -4), (74.0, -4), (75.0, -30)])
mus *= (music_env * duck)[:, None]

# ------------------------------------------------------------------ ambience
amb = track()
outdoor = load(f'{STEMS}/ambience.flac', mono=False)
if outdoor.ndim == 1:
    outdoor = np.stack([outdoor, outdoor], 1)
place(amb, fade(outdoor[int(0.5 * SR): int(5.6 * SR)], 0.3, 0.5), 0.0, 2)
place(amb, fade(outdoor[int(6.0 * SR): int(9.5 * SR)], 0.4, 0.6), 10.9, 2)

# cafeteria murmur from the narration voice (unintelligible walla)
voices = [hp(load(f'{NAR}/{i:02d}.wav'), 120) for i in range(1, 21)]
walla = np.zeros((N + SR, 2))
t = 0.0
while t < DUR:
    v = voices[rng.integers(len(voices))]
    L = int(rng.uniform(0.25, 0.7) * SR)
    st = rng.integers(0, max(1, len(v) - L))
    g = v[st: st + L].copy()
    if rng.random() < 0.5:
        g = g[::-1]
    f = rng.choice([0.8, 0.88, 0.95, 1.08, 1.18, 1.3])
    g = resample_poly(g, 100, int(100 * f))
    g = fade(g, 0.04, 0.06)
    i = int(t * SR)
    pan = rng.uniform(-0.9, 0.9)
    l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    gg = g * 10 ** (rng.uniform(-14, -6) / 20)
    j = min(len(walla), i + len(gg))
    walla[i:j, 0] += gg[: j - i] * l
    walla[i:j, 1] += gg[: j - i] * r
    t += rng.uniform(0.03, 0.09)
walla = walla[:N]
walla = lp(walla, 1400)
ir = rng.standard_normal(int(0.7 * SR)) * np.exp(-np.linspace(0, 7, int(0.7 * SR)))
ir /= np.sqrt(np.sum(ir ** 2))
wet = np.stack([fftconvolve(walla[:, c], ir)[:N] for c in range(2)], 1)
walla = 0.55 * walla + 0.8 * wet
# dish clinks and tray knocks
clinks = track()
tc = 0.0
while tc < DUR:
    n = int(0.12 * SR)
    tt = np.arange(n) / SR
    fr = rng.uniform(1800, 2600)
    s = (np.sin(2 * np.pi * fr * tt) + 0.6 * np.sin(2 * np.pi * fr * 2.71 * tt) + 0.3 * np.sin(2 * np.pi * fr * 4.1 * tt)) * np.exp(-tt * rng.uniform(35, 60))
    place(clinks, s, tc, rng.uniform(-34, -26), rng.uniform(-0.8, 0.8))
    tc += rng.uniform(0.25, 0.9)
hall = walla + clinks
# where the cafeteria is heard
hall_env = env([(0, -60), (4.6, -60), (5.0, -3), (9.9, -3), (10.0, -14), (11.0, -60), (33.3, -60), (33.5, -10), (34.0, -16), (37.25, -16), (37.6, -60),
                (42.5, -60), (42.7, -12), (43.3, -18), (45.85, -18), (46.2, -60), (51.0, -60), (51.3, -3), (53.2, -6), (53.6, -14), (61.9, -14), (62.1, -4),
                (63.7, -4), (63.9, -14), (64.95, -14), (65.05, -5), (65.85, -5), (66.0, -14), (69.9, -14), (70.1, -3), (74.0, -5), (75.0, -40)])
hall_n = meter.integrated_loudness(hall[int(5 * SR): int(10 * SR)])
hall *= 10 ** ((-30.0 - hall_n) / 20)
amb += hall * (hall_env * duck ** 0.6)[:, None]

# ------------------------------------------------------------------ foley / UI (synthesised)
fol = track()


def click(gain=-20, f=1300):
    n = int(0.03 * SR)
    tt = np.arange(n) / SR
    s = np.sin(2 * np.pi * f * tt) * np.exp(-tt * 160) + rng.standard_normal(n) * np.exp(-tt * 900) * 0.4
    return s * 10 ** (gain / 20)


def step(gain=-30):
    n = int(0.09 * SR)
    tt = np.arange(n) / SR
    s = np.sin(2 * np.pi * 90 * tt) * np.exp(-tt * 45) + lp(rng.standard_normal(n), 900) * np.exp(-tt * 70) * 0.8
    return s * 10 ** (gain / 20)


def chime(freqs, gain=-18, d=0.13):
    out = []
    for f in freqs:
        n = int(0.45 * SR)
        tt = np.arange(n) / SR
        s = (np.sin(2 * np.pi * f * tt) + 0.25 * np.sin(2 * np.pi * 2 * f * tt)) * np.exp(-tt * 7)
        out.append((s, len(out) * d))
    total = np.zeros(int((d * len(freqs) + 0.5) * SR))
    for s, o in out:
        i = int(o * SR)
        total[i: i + len(s)] += s[: len(total) - i]
    return total * 10 ** (gain / 20)


def whoosh(dur=0.5, gain=-26, up=True):
    n = int(dur * SR)
    x = rng.standard_normal(n)
    tt = np.linspace(0, 1, n)
    out = np.zeros(n)
    for k0 in range(0, n, 512):
        f = 300 + 3000 * (tt[k0] if up else 1 - tt[k0])
        seg = x[k0: k0 + 512]
        out[k0: k0 + 512] = sosfilt(butter(2, [max(80, f * 0.6), min(20000, f * 1.4)], 'band', fs=SR, output='sos'), seg)
    out *= np.sin(np.pi * tt) ** 1.5
    return out * 10 ** (gain / 20)


# footsteps while walking (hero + friend, soft)
for t0, t1, rate in [(0.0, 3.4, 3.4), (3.4, 5.0, 3.4), (5.0, 5.75, 3.4), (7.8, 9.1, 3.4), (51.2, 52.6, 3.4), (70.0, 71.1, 3.4)]:
    tt = t0 + 0.05
    while tt < t1:
        place(fol, step(-31 + rng.uniform(-3, 1)), tt, 0, rng.uniform(-0.3, 0.3))
        tt += 1 / rate
# watch: quick clock ticks while the time slips away
for i in range(8):
    place(fol, click(-34, 3200), 6.95 + i * 0.09, 0, -0.2)
# app / kiosk taps
for tt in [17.85, 26.95, 53.8, 54.45, 55.2, 55.8, 64.1]:
    place(fol, click(-19), tt + 0.02)
# kiosk ticket printing (paper), QR scan beep, phone buzz, ready chime
n = int(0.35 * SR)
paper = hp(rng.standard_normal(n), 2500) * np.exp(-np.linspace(0, 6, n)) * np.abs(np.sin(np.linspace(0, 40, n)))
place(fol, paper * 10 ** (-30 / 20), 56.05, 0, 0.1)
place(fol, chime([1568], -24, 0.1)[: int(0.2 * SR)], 59.25)
n = int(0.5 * SR)
tt = np.arange(n) / SR
buzz = np.sin(2 * np.pi * 160 * tt) * (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * 9 * tt))) * np.exp(-tt * 2)
place(fol, buzz * 10 ** (-30 / 20), 65.02, 0, 0.3)
place(fol, chime([1318.5, 1760.0], -20), 65.08, 0, 0.3)
place(fol, chime([1318.5, 1760.0], -24), 65.95)
# transitions
place(fol, whoosh(1.0, -24, False), 10.0)
place(fol, whoosh(0.7, -27, True), 12.8)
# camera explainer (mg.js): drop, viewfinder lock, detections + counter ticks, number flies to the app, hand-off
place(fol, step(-22), 33.82)                       # camera lands
place(fol, whoosh(0.35, -28, True), 33.85)          # viewfinder locks on the zone
place(fol, whoosh(0.4, -32, False), 34.22)          # scan bar
for i, tt in enumerate([34.38, 34.52, 34.70, 34.88, 35.06]):
    place(fol, click(-27, 1500 if i == 0 else 2200 + i * 180), tt)
    if i: place(fol, click(-34, 3400), tt + 0.06)  # counter tick
place(fol, whoosh(0.5, -28, True), 35.38)           # 4명 → app card
place(fol, chime([1568], -26, 0.1)[: int(0.25 * SR)], 35.9)
place(fol, whoosh(0.4, -29, False), 37.2)           # explainer fades out
place(fol, chime([659.3, 987.8], -27, 0.06)[: int(0.4 * SR)], 37.72)  # break card: a different, recorded test video
place(fol, whoosh(0.4, -28, True), 42.45)
place(fol, step(-26), 42.95)                        # second camera lands
for i in range(5):
    place(fol, click(-34, 1800), 42.9 + i * 0.05)   # tables pinged
place(fol, whoosh(0.6, -27, True), 43.15)           # tiles lift into the grid
for i in range(5):                                  # tiles flip column by column
    place(fol, click(-28, 1700 + i * 150), 43.96 + i * 0.144)
    place(fol, click(-33, 2600), 44.01 + i * 0.144)
place(fol, chime([880], -30, 0.1)[: int(0.2 * SR)], 44.68)  # rule call-out
place(fol, whoosh(0.4, -29, False), 45.82)          # explainer fades out
place(fol, chime([659.3, 987.8], -27, 0.06)[: int(0.4 * SR)], 46.32)  # break card
place(fol, whoosh(0.4, -29, True), 53.15)
# tray set down at the end
place(fol, step(-24), 71.25)
place(fol, click(-30, 900), 71.3)
# sonic logo from the existing stem
sm = load(f'{STEMS}/sonic_mark.flac', mono=False)
if sm.ndim == 1:
    sm = np.stack([sm, sm], 1)
logo = sm[int(71.3 * SR): int(73.6 * SR)]
place(fol, fade(logo, 0.02, 0.4), 71.3, -2)

# ------------------------------------------------------------------ master
if '--stems' in sys.argv:
    np.save(f'{OUT}/stems.npy', np.stack([nar.mean(1), mus.mean(1), amb.mean(1), fol.mean(1)]).astype(np.float32))
mix = nar + mus + amb + fol
fo = int(0.5 * SR)
mix[-fo:] *= np.linspace(1, 0.0, fo)[:, None]
loud = meter.integrated_loudness(mix)
mix *= 10 ** ((-16.0 - loud) / 20)
# true-peak limiter: 4x-oversampled peak per 32-sample block → gain that never lets a block exceed
# -1.2 dBTP, 5 ms look-ahead (min filter) and 80 ms release, then a final static trim if still over
lim = 10 ** (-1.2 / 20)
B = 32
for _ in range(2):
    up = np.abs(resample_poly(mix, 4, 1, axis=0)).max(1)
    nb = len(mix) // B
    blk = up[: nb * B * 4].reshape(nb, B * 4).max(1)
    need = np.minimum(1.0, lim / np.maximum(blk, 1e-9))
    la = int(0.005 * SR / B) + 1
    need = np.array([need[max(0, i - la): i + la + 1].min() for i in range(nb)])
    g = np.empty(nb)
    cur = 1.0
    rel = np.exp(-1.0 / (0.08 * SR / B))
    for i in range(nb):
        cur = need[i] if need[i] < cur else need[i] + (cur - need[i]) * rel
        g[i] = cur
    gs = np.repeat(g, B)
    gs = np.concatenate([gs, np.full(len(mix) - len(gs), gs[-1])])
    mix *= gs[:, None]
    mix *= 10 ** ((-16.0 - meter.integrated_loudness(mix)) / 20)
tp = np.max(np.abs(resample_poly(mix, 4, 1, axis=0)))
if tp > lim:
    mix *= lim / tp
loud2 = meter.integrated_loudness(mix)
tp2 = 20 * np.log10(np.max(np.abs(resample_poly(mix, 4, 1, axis=0))))
sf.write(f'{OUT}/mix.wav', mix.astype(np.float32), SR, subtype='PCM_24')
json.dump(spans, open(f'{OUT}/subs.json', 'w'), ensure_ascii=False, indent=1)
print(f'integrated {loud2:.2f} LUFS, true peak {tp2:.2f} dBTP, narration-only {nl:.1f} LUFS before gain')
print(json.dumps(spans, ensure_ascii=False))
