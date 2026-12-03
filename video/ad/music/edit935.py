"""Cut "Disco Ain't Old School" (Michael Ramir C., Mixkit Stock Music Free License) to the 75 s V5 film.

Edits are whole bars on the track's own grid (125.0 BPM, bar 1.92 s, first downbeat 0.015 s) so every join
lands on a downbeat; joins inside a section keep the 8-bar chord cycle (F F A A G C D F from bar 10).
Added sound (ours): tape-stop + reverse swell for the rewind, a one-beat stop for the store call, and a
three-note sonic logo after the track's own hard stop.

usage: python3 edit935.py SRC.mp3 OUT_DIR [PLAN.json]
"""
import json, subprocess, sys, os
import numpy as np
import soundfile as sf

SR = 48000
BPM = 125.0
BEAT = 60 / BPM
BAR = 4 * BEAT
G0 = 0.015
DUR = 88.48

# v5 (88.48 s, max 90, timing.json). video bar ranges ← track bars   (video bar n starts at n*BAR)
PLAN = [
    ('hook',    0, [10, 11, 12, 13, 14, 15, 16]),  # 0.00–13.44 first statement (줄은?/자리는? and the word cross-cut, 2 bars each)
    ('rewind',  7, None),                     # 13.44–15.36 tape stop → silence → reverse swell
    ('reveal',  8, [26, 27]),                 # 15.36–19.20 top of the chord cycle
    ('app',    10, [5, 6, 7, 8, 9, 10]),      # 19.20–30.72 the build (queue 4 bars, seats 2)
    ('camera', 16, [29, 30, 31, 32, 29, 30, 31, 32, 33, 34, 35, 36, 34, 35, 36, 37]),  # 30.72–61.44 groove (4-bar phrase twice) → breakdown at 47.04
    ('kiosk',  32, [38, 39, 40, 41]),         # 61.44–69.12 the breakdown builds to the drop
    ('drop',   36, [42, 43, 44, 45, 42, 43, 44, 45, 49, 50]),  # 69.12 re-entry on the QR scan; phrase repeats under the monitor scene; call stop 78.72 (phone buzz); end bar 86.40
]
REWIND_VB, REWIND_TB = 7, 17   # the hook's next bar (cycle end) slows to a stop
CALL_STOP = 78.72           # the store's call reaches the phone: two beats of silence while it buzzes
CALL_BEATS = 2
LOGO_T = 87.06              # after the track's own hard stop (0.58 s into bar 50 → 86.98)


def apply_plan(path):
    """Optional: a JSON plan (e.g. music/plan_contest.json) replaces the v5 defaults above."""
    global DUR, PLAN, REWIND_VB, REWIND_TB, CALL_STOP, CALL_BEATS, LOGO_T
    d = json.load(open(path))
    DUR, REWIND_VB, REWIND_TB, CALL_STOP, CALL_BEATS, LOGO_T = d['DUR'], d['REWIND_VB'], d['REWIND_TB'], d['CALL_STOP'], d['CALL_BEATS'], d['LOGO_T']
    PLAN = [tuple(x) for x in d['PLAN']]


def load(src):
    tmp = '/tmp/claude-0/v5/_src48k.wav'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-ar', str(SR), '-ac', '2', tmp], check=True)
    a, _ = sf.read(tmp, dtype='float64')
    return a


def tb(k):
    return G0 + k * BAR


def bell(f, d, g):
    n = int(d * SR); t = np.arange(n) / SR
    mod = np.sin(2 * np.pi * f * 3.5 * t) * 1.2 * np.exp(-t * 6)
    s = np.sin(2 * np.pi * f * t + mod) * np.exp(-t * 3.2) + 0.35 * np.sin(2 * np.pi * 2 * f * t) * np.exp(-t * 6)
    s *= np.minimum(1, t / 0.003)
    return s * g


def main(src, out):
    os.makedirs(out, exist_ok=True)
    a = load(src)
    n = int(DUR * SR)
    y = np.zeros((n, 2))
    fade = int(0.006 * SR)
    events = []

    def put(t_video, seg):
        i = int(round(t_video * SR))
        seg = seg.copy()
        seg[:fade] *= np.linspace(0, 1, fade)[:, None]
        seg[-fade:] *= np.linspace(1, 0, fade)[:, None]
        m = min(len(seg), n - i)
        y[i:i + m] += seg[:m]

    for name, vb, bars in PLAN:
        if bars is None:
            continue
        for j, k in enumerate(bars):
            t0 = tb(k)
            seg = a[int(round(t0 * SR)): int(round((t0 + BAR) * SR)) + fade]
            put((vb + j) * BAR, seg)
        events.append({'section': name, 'video_t': round(vb * BAR, 3), 'track_bars': bars})
    # rewind: the hook's next half bar slows to a stop (pitch falls), half a bar of air, then a reversed swell
    r0 = REWIND_VB * BAR
    half = BAR / 2
    seg = a[int(tb(REWIND_TB) * SR): int((tb(REWIND_TB) + half) * SR)]
    sp = np.linspace(1, 0.0, len(seg)) ** 1.5
    pos = np.clip(np.cumsum(sp), 0, len(seg) - 1)
    ts = np.stack([np.interp(pos, np.arange(len(seg)), seg[:, c]) for c in range(2)], 1) * np.linspace(1, 0.2, len(seg))[:, None]
    put(r0, ts)
    sw = a[int(tb(25) * SR): int((tb(25) + half) * SR)][::-1]          # the bar before the reveal, reversed
    sw = sw * (np.linspace(0, 1, len(sw)) ** 2.2)[:, None] * 0.8
    put(r0 + half, sw)
    events.append({'section': 'rewind', 'video_t': round(r0, 3), 'tape_stop': [round(r0, 3), round(r0 + half, 3)], 'swell': [round(r0 + half, 3), round(r0 + BAR, 3)]})
    # call: one beat of silence, music returns on beat 2
    stops = CALL_STOP if isinstance(CALL_STOP, list) else [CALL_STOP]
    for cs in stops:
      i0, i1 = int(cs * SR), int((cs + CALL_BEATS * BEAT) * SR)
      y[i0:i1] *= np.r_[np.linspace(1, 0, int(0.01 * SR)), np.zeros(i1 - i0 - int(0.02 * SR)), np.linspace(0, 1, int(0.01 * SR))][:, None]
      events.append({'section': 'call_stop', 'video_t': cs, 'until': round(cs + CALL_BEATS * BEAT, 3)})
    # sonic logo: G5 · D6 · A6 (open fifths over the last chord), last note rings
    for i, (f, d) in enumerate([(783.99, 0.5), (1174.66, 0.5), (1760.0, 1.3)]):
        s = bell(f, d, 0.22 if i < 2 else 0.26)
        put(LOGO_T + i * BEAT / 2, np.stack([s, s], 1))
    events.append({'section': 'logo', 'video_t': LOGO_T, 'notes': ['G5', 'D6', 'A6'], 'step': BEAT / 2})
    y[-int(0.3 * SR):] *= np.linspace(1, 0, int(0.3 * SR))[:, None]
    pk = np.abs(y).max()
    if pk > 0.98:
        y *= 0.98 / pk
    sf.write(f'{out}/bed.wav', y, SR, subtype='PCM_24')
    grid = {'bpm': BPM, 'beat': BEAT, 'bar': BAR, 'downbeats': [round(i * BAR, 3) for i in range(47)], 'events': events,
            'credit': "Music: \"Disco Ain't Old School\" by Michael Ramir C. (Mixkit, Mixkit Stock Music Free License)"}
    json.dump(grid, open(f'{out}/bed.json', 'w'), indent=1)
    print('ok', round(len(y) / SR, 2), 'peak', round(20 * np.log10(np.abs(y).max()), 2))


if __name__ == '__main__':
    if len(sys.argv) > 3:
        apply_plan(sys.argv[3])
    main(sys.argv[1], sys.argv[2])
