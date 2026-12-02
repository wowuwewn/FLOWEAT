"""Mix the V5 film (v4 88.48 s, timing.json): Mixkit 935 bed (music/edit935.py) + temporary M1 narration + action-tied synthesized effects.
Writes the mix, separate stems, and the subtitle file (SRT, muxed as a soft track).
usage: python3 -I mix_full.py BED.wav OPEN_VO_DIR FULL_VO_DIR VOICE OUT_DIR"""
import sys, os, json
import numpy as np, soundfile as sf, pyloudnorm as pyln
from scipy.signal import resample_poly
from scipy.ndimage import minimum_filter1d
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sfx as X
SR = 48000; BEAT = 0.48; BAR = 1.92
TIMING = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'timing.json')))
DUR = TIMING['duration']
def s2n(ts):
    """v1 source time → film time (effects are listed at the moment of their on-screen action in source time)"""
    for ns, a, b, sp in TIMING['segments']:
        if a - 1e-6 <= ts < b - 1e-6: return ns + (ts - a) / sp
    return None                                  # that source moment is no longer in the film
bed_p, open_dir, full_dir, voice, out = sys.argv[1:6]
os.makedirs(out, exist_ok=True)
n = int(round(DUR * SR))
def track(): return np.zeros(n)
fx = None
def place(buf, s, t, g=1.0):
    if buf is fx:
        t = s2n(t)                         # effects: source time → film time
        if t is None: return
    i = int(t * SR); m = min(len(s), n - i)
    if m > 0: buf[i:i + m] += s[:m] * g
bed, sr = sf.read(bed_p); bed = bed[:n]

# ---------------------------------------------------------------- narration: (file, start, subtitle)
VO = [   # film time (v4)
    (f'{open_dir}/{voice}_o1.wav', 0.52, '점심시간, 시작!'),
    (f'{open_dir}/{voice}_o2a.wav', 5.90, '줄은 길고…'),
    (f'{open_dir}/{voice}_o2c.wav', 7.80, '앉을 자리는… 없고.'),
    (f'{open_dir}/{voice}_o3.wav', 13.54, '잠깐.'),
    (f'{open_dir}/{voice}_o4.wav', 14.00, '가기 전에, 보면 되잖아?'),
    (f'{open_dir}/{voice}_o5.wav', 15.44, 'FLOWEAT!'),
    (f'{full_dir}/{voice}_L05.wav', 19.60, '줄도 보고,'),
    (f'{full_dir}/{voice}_L05b.wav', 21.00, '왼쪽 가운데는 4명, 정문 쪽은 11명.'),
    (f'{full_dir}/{voice}_L06.wav', 26.99, '자리도 보고.'),
    (f'{full_dir}/{voice}_L06b.wav', 28.44, '4인 테이블 13개가 비어 보이네요.'),
    (f'{full_dir}/{voice}_L06c.wav', 34.46, '중앙 칸막이석에도 5테이블.'),
    (f'{full_dir}/{voice}_L07s.wav', 36.54, '카메라는, 줄 선 사람만 세요.'),
    (f'{full_dir}/{voice}_L07b.wav', 38.62, '최근 결제 시간까지 반영해서, 대기 시간을 계산해요.'),
    (f'{full_dir}/{voice}_L08.wav', 43.46, '별도 테스트 영상으로, 실제 분석도 해 봤어요.'),
    (f'{full_dir}/{voice}_L09.wav', 48.21, '테이블은, 비었는지, 판단이 어려운지까지.'),
    (f'{full_dir}/{voice}_L09c.wav', 50.85, '가방만 있거나, 가려진 자리는 빈자리로 안 세요.'),
    (f'{full_dir}/{voice}_L09b.wav', 55.08, '영상에 나온 테이블은 4개, 나머지는 추정치예요.'),
    (f'{full_dir}/{voice}_L10.wav', 59.62, '주문은 평소처럼, 키오스크에서.'),
    (f'{full_dir}/{voice}_L10a.wav', 61.72, '메뉴 고르고, 주문하면,'),
    (f'{full_dir}/{voice}_L10b.wav', 64.58, '번호표는 154번.'),
    (f'{full_dir}/{voice}_L11.wav', 67.48, '번호표 QR로, 내 주문 상태까지.'),
    (f'{full_dir}/{voice}_L11c.wav', 73.07, '이제 호출 모니터, 계속 쳐다보지 않아도 돼요.'),
    (f'{full_dir}/{voice}_L12.wav', 79.10, '154번, 준비 완료!'),
    (f'{full_dir}/{voice}_L12b.wav', 81.08, '앱을 열어 두면, 화면에 바로 떠요.'),
    (f'{full_dir}/{voice}_L13a.wav', 84.64, '올라가기 전에, 알 수 있도록.'),
    (f'{full_dir}/{voice}_L13c.wav', 86.44, 'FLOWEAT!'),
]
vo = track(); spans = []
for p, t, sub in VO:
    w, r = sf.read(p)
    if w.ndim > 1: w = w.mean(1)
    w = resample_poly(w, SR, r)
    place(vo, w, t); spans.append((t, t + len(w) / SR, sub))
vo *= 10 ** ((-17.0 - pyln.Meter(SR).integrated_loudness(np.stack([vo, vo], 1))) / 20)
for i in range(1, len(spans)):
    if spans[i][0] > 17.0: assert spans[i][0] >= spans[i - 1][1] - 0.01, ('narration overlap', spans[i - 1], spans[i])

# ---------------------------------------------------------------- effects (each tied to an on-screen action; listed in v1 source time, placed via s2n)
fx = track()
# opening (opening v3 effects; 5.76–9.60 now plays at half speed)
for i, f in enumerate([700, 800, 1100, 900, 1000]): place(fx, X.tok(f, 0.45), i * 0.12)
place(fx, X.whoosh(0.25, True, 0.25), 0.55); place(fx, X.hit(0.55), 1.08)
place(fx, X.whoosh(0.35, True, 0.35), 1.84); place(fx, X.pop(520, 0.4), 2.03); place(fx, X.pop(700, 0.4), 2.1)
for j in range(4): place(fx, X.boing(380 + 70 * j, 0.22), 2.40 + 0.24 * j)
place(fx, X.whoosh(0.5, True, 0.45, 200, 9000), 3.38); place(fx, X.thump(0.6), 3.84)
place(fx, X.whoosh(0.55, False, 0.3), 4.85)
place(fx, X.thump(0.55), 5.76); place(fx, X.click(1800, 0.16), 5.78)
for i, f in enumerate([420, 470, 520]): place(fx, X.tok(f, 0.42), 5.76 + i * BEAT / 4)
place(fx, X.whoosh(0.32, True, 0.35, 400, 7000), 6.42)
for j in range(10): place(fx, X.tok(300 + 25 * j, 0.16), 6.70 + j * 0.022)
for i, f in enumerate([560, 630, 700, 760]): place(fx, X.tok(f, 0.42), 6.72 + i * BEAT / 4)
for k in range(8): place(fx, X.pop(700 + 60 * k, 0.12), 6.75 + k * BEAT / 4)
place(fx, X.click(3200, 0.12), 8.66); place(fx, X.click(2600, 0.1), 8.70)
for i in range(4): place(fx, X.hit(0.5), 7.68 + i * BEAT)
place(fx, X.whir(0.48, 0.3), 9.6)
for i in range(13): place(fx, X.click(2200 + (i % 3) * 300, 0.12), 10.16 + i * 0.075)
place(fx, X.swipe(0.3), 11.2)
place(fx, X.impact(0.8), 11.52); place(fx, X.shimmer(0.22), 11.6)
for i in range(7): place(fx, X.click(3000 + i * 120, 0.08), 11.64 + i * 0.06)
place(fx, X.blip(1568, 0.12), 12.55); place(fx, X.blip(2093, 0.1), 12.62)
# A · app
place(fx, X.whoosh(0.3, False, 0.3, 300, 5000), 13.44); place(fx, X.swipe(0.25), 13.70)               # logo → app icon, phone rises
place(fx, X.whoosh(0.3, True, 0.25, 400, 6000), 15.30)                                                  # camera into the queue card
for j in range(4): place(fx, X.pop(620 + 50 * j, 0.22), 15.98 + 0.12 * j)                               # 4 people land in the left-middle cell
for j in range(11): place(fx, X.pop(420 + 18 * j, 0.10), 16.10 + 0.054 * j)                             # 11 people land in the right-gate cell
place(fx, X.click(2400, 0.14), 16.10); place(fx, X.tok(880, 0.36), 16.20); place(fx, X.tok(660, 0.3), 16.60)  # highlights + numbers
place(fx, X.click(1900, 0.2), 17.76)                                                                     # tap
place(fx, X.whoosh(0.3, True, 0.28), 21.10); place(fx, X.swipe(0.22), 21.36)                            # topic → seats, scroll
place(fx, X.click(2400, 0.14), 22.72)
for i in range(13): place(fx, X.pop(760 + 30 * i, 0.14), 22.72 + i * BEAT / 4)                          # 13 tables pop on 16ths
place(fx, X.click(1900, 0.2), 26.83); place(fx, X.swipe(0.22), 27.12)                                    # tap → zones
place(fx, X.click(2400, 0.14), 28.48); place(fx, X.tok(720, 0.34), 28.48)
place(fx, X.boing(520, 0.28), 30.72); place(fx, X.pop(900, 0.25), 30.80)                                 # hero + bubble
# B · how it is counted
place(fx, X.whoosh(0.3, True, 0.35, 200, 8000), 32.40); place(fx, X.thump(0.5), 32.64)                  # zoom into the hall
place(fx, X.boing(300, 0.2), 32.90)                                                                      # camera glyph drops in
place(fx, X.click(1500, 0.18), 33.12)                                                                    # ordering: not counted
for i in range(1, 5): place(fx, X.tok(600 + 120 * i, 0.4), 33.12 + i * BEAT / 2)                        # 1 · 2 · 3 · 4
place(fx, X.whoosh(0.4, False, 0.25), 34.56); place(fx, X.click(2400, 0.14), 35.0)                       # "4명" flies into the app cell
place(fx, X.hit(0.55), 36.48); place(fx, X.whoosh(0.3, True, 0.3), 37.40)                                # separator card → test video
place(fx, X.swipe(0.2), 38.04); place(fx, X.click(2400, 0.12), 38.44); place(fx, X.click(2000, 0.12), 38.84)
place(fx, X.whoosh(0.35, True, 0.35, 300, 5000), 42.20)                                                  # table plan lifts in
place(fx, X.boing(300, 0.2), 42.50)
place(fx, X.whoosh(1.1, True, 0.22, 600, 9000), 42.67)                                                   # scan pass (v4: inside the first bar)
for c in range(5):
    for r_ in range(2): place(fx, X.tok(500 + 80 * c + 40 * r_, 0.3), 42.853 + c * 0.2235 + r_ * 0.01)  # each table flips as the scan passes
place(fx, X.pop(820, 0.2), 44.40)                                                                        # dishes-only callout
place(fx, X.hit(0.55), 46.08); place(fx, X.whoosh(0.3, True, 0.3), 47.00)
place(fx, X.swipe(0.2), 47.64); place(fx, X.click(2400, 0.12), 48.54); place(fx, X.click(2200, 0.12), 49.04); place(fx, X.click(2000, 0.12), 49.34)
# C · arrive → order → QR → call → ready
place(fx, X.whoosh(0.35, False, 0.28), 51.80)
for i in range(5): place(fx, X.tok(220 + 20 * (i % 2), 0.22), 51.96 + i * BEAT / 2)                      # footsteps on 8ths
place(fx, X.whoosh(0.3, True, 0.35, 300, 7000), 53.46); place(fx, X.thump(0.45), 53.76)                  # match cut into the kiosk
for t_ in [54.00, 54.48, 55.20, 55.68]: place(fx, X.click(2000, 0.22), t_)                              # kiosk taps on the beat
for t_ in [54.36, 54.84, 55.44]: place(fx, X.blip(1320, 0.12), t_)
place(fx, X.whoosh(0.3, False, 0.25), 56.16); place(fx, X.click(2600, 0.14), 56.64); place(fx, X.pop(980, 0.24), 56.66)  # ticket, QR
place(fx, X.tok(880, 0.34), 56.76)
place(fx, X.impact(0.6), 57.60); place(fx, X.blip(1760, 0.18), 57.90); place(fx, X.blip(2349, 0.15), 58.00)  # QR scanned on the drop
place(fx, X.swipe(0.25), 57.84); place(fx, X.whoosh(0.3, True, 0.2), 59.04); place(fx, X.tok(760, 0.3), 59.15)
place(fx, X.whoosh(0.35, False, 0.22), 61.40)
place(fx, X.click(2000, 0.26), 63.42)                                                                     # staff presses 호출 (music stops)
place(fx, X.blip(1568, 0.3), 63.60); place(fx, X.blip(2093, 0.26), 63.72)                                # pager chime
tt = np.arange(int(0.42 * SR)) / SR
buzz = np.sign(np.sin(2 * np.pi * 165 * tt)) * (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * 9 * tt))) * np.exp(-tt * 2)
place(fx, X.fx(X.Pedalboard([X.LowpassFilter(900)]), buzz) * 0.35, 64.32)                                # phone vibrates on the table
place(fx, X.shimmer(0.22), 64.80); place(fx, X.blip(1568, 0.16), 65.66); place(fx, X.blip(2093, 0.14), 65.74)
place(fx, X.tok(880, 0.3), 65.70); place(fx, X.click(2600, 0.14), 65.95)
for i in range(7): place(fx, X.pop(900 + 60 * (i % 4), 0.1), 65.76 + i * BEAT)                        # sparks burst on each beat
place(fx, X.thump(0.4), 69.12); place(fx, X.pop(700, 0.25), 69.42)
# D · motifs converge into the logo
for i in range(16): place(fx, X.tok(500 + 40 * (i % 8), 0.14), 70.56 + i * BEAT / 8)
place(fx, X.whoosh(0.6, True, 0.4, 200, 9000), 72.40); place(fx, X.impact(0.75), 72.96); place(fx, X.shimmer(0.2), 73.05)

# v3 scenes (virtual source time ≥ 110, placed via s2n)
for i in range(4): place(fx, X.pop(620 + 90 * i, 0.26), 110 + i * BEAT + 0.12)                         # formula terms pop in, one per beat
place(fx, X.whoosh(0.3, True, 0.25), 110 + BAR - 0.24)                                                 # cards lift, graph opens
for k in range(0, 120, 6): place(fx, X.tok(700 + (k % 24) * 12, 0.08), 110 + BAR + 0.05 + k * (1.1 / 120) + 0.15)  # outcomes drop in
place(fx, X.click(2400, 0.14), 110 + BAR + 1.2); place(fx, X.pop(980, 0.3), 110 + BAR + 1.5)            # middle 60 % band, 1–4분
place(fx, X.click(2000, 0.12), 110 + BAR + 0.96)                                                        # real app crop
for i in range(5): place(fx, X.swipe(0.16), 120 + 0.24 + i * BEAT * 1.25); place(fx, X.tok(560 + 60 * i, 0.3), 120 + 0.36 + i * BEAT * 1.25)  # rules slide in
place(fx, X.blip(1568, 0.14), 120 + 3.12); place(fx, X.blip(2093, 0.12), 120 + 3.2)                    # 'apparently empty' row lights
for i in range(6): place(fx, X.tok(260 + 20 * (i % 2), 0.12), 130 + 0.12 + i * BEAT / 2 + 0.24)          # shuffling feet at the monitor
place(fx, X.whoosh(0.4, True, 0.22), 130 + 1.2); place(fx, X.hit(0.4), 130 + 1.44)                     # strike-through
place(fx, X.whoosh(0.4, False, 0.35, 300, 8000), 130 + BAR - 0.18); place(fx, X.shimmer(0.18), 130 + BAR + 0.3)  # wipe to the table

# ---------------------------------------------------------------- duck music under narration (gentle, ×0.7), recover after
duck = np.ones(n); tt = np.arange(n) / SR
for a, b, _ in spans:
    duck = np.minimum(duck, np.interp(tt, [a - 0.08, a, b, b + 0.2], [1, 0.7, 0.7, 1], left=1, right=1))
mus = bed * duck[:, None]
mix = mus + np.stack([vo, vo], 1) + np.stack([fx, fx], 1) * 0.9
def limit(x, ceil=10 ** (-1.5 / 20), look=0.005, rel=0.06):
    for _ in range(3):
        up = np.abs(resample_poly(x, 4, 1, axis=0)).max(1).reshape(-1, 4).max(1)[:len(x)]
        need = np.minimum(1.0, ceil / np.maximum(up, 1e-9))
        g = minimum_filter1d(need, size=2 * int(look * SR) + 1)
        k = np.exp(-1 / (rel * SR)); o = np.empty_like(g); cur = 1.0
        for i in range(len(g)):
            cur = g[i] if g[i] < cur else k * cur + (1 - k) * g[i]; o[i] = cur
        x = x * o[:, None]
        if np.abs(resample_poly(x, 4, 1, axis=0)).max() <= 10 ** (-1.0 / 20): break
    return x
for _ in range(2):
    L = pyln.Meter(SR).integrated_loudness(mix); mix *= 10 ** ((-16.0 - L) / 20); mix = limit(mix)
f = int(0.3 * SR); mix[-f:] *= np.linspace(1, 0, f)[:, None]
sf.write(f'{out}/full_{voice}.wav', mix, SR, subtype='PCM_24')
for nm, a in [('music', mus), ('vo', np.stack([vo, vo], 1)), ('sfx', np.stack([fx, fx], 1))]: sf.write(f'{out}/stem_full_{nm}_{voice}.wav', a, SR, subtype='PCM_24')
def ts(x): return f'{int(x // 3600):02d}:{int(x % 3600 // 60):02d}:{int(x % 60):02d},{int(round((x % 1) * 1000)) % 1000:03d}'
with open(f'{out}/full_{voice}.srt', 'w') as fh:
    for i, (a, b, s) in enumerate(spans, 1):
        e = max(b + 0.25, a + 0.9)
        if i < len(spans): e = min(e, spans[i][0] - 0.04)          # never overlap the next line
        fh.write(f'{i}\n{ts(a)} --> {ts(e)}\n{s}\n\n')
json.dump([{'start': round(a, 3), 'end': round(b, 3), 'text': s} for a, b, s in spans], open(f'{out}/vo_spans_{voice}.json', 'w'), ensure_ascii=False, indent=1)
print(voice, 'LUFS', round(pyln.Meter(SR).integrated_loudness(mix), 2), 'TP', round(20 * np.log10(np.abs(resample_poly(mix, 4, 1, axis=0)).max()), 2))
