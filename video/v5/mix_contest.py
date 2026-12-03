"""Mix the V5 contest cut (v5 88.32 s, timing_contest.json; VO/effect times are written for v2 and remapped v2 → v3 → v4 → v5): Mixkit 935 bed (music/edit935.py) + temporary M1 narration + action-tied synthesized effects.
Writes the mix, separate stems, and the subtitle file (SRT, muxed as a soft track).
usage: python3 -I mix_full.py BED.wav OPEN_VO_DIR FULL_VO_DIR VOICE OUT_DIR"""
import sys, os, json
import numpy as np, soundfile as sf, pyloudnorm as pyln
from scipy.signal import resample_poly
from scipy.ndimage import minimum_filter1d
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sfx as X
SR = 48000; BEAT = 0.48; BAR = 1.92
TIMING = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'timing_contest.json')))
SKIP_SRC = [53.46]          # v5 match-cut whoosh at the end of the walk (off in this cut)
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
        if any(abs(t - x) < 1e-6 for x in SKIP_SRC): return
        t = s2n(t)                         # effects: source time → film time
        if t is None: return
    i = int(t * SR); m = min(len(s), n - i)
    if m > 0: buf[i:i + m] += s[:m] * g
bed, sr = sf.read(bed_p); bed = bed[:n]

# ---------------------------------------------------------------- narration: (file, start, subtitle)
VO = [   # film time (contest cut). Opening clips from assets/vo, the rest from assets/vo/contest (agent D bank)
    (f'{open_dir}/{voice}_o1.wav', 0.52, '점심시간, 시작!'),
    (f'{open_dir}/{voice}_o2a.wav', 5.90, '줄은 길고…'),
    (f'{open_dir}/{voice}_o2c.wav', 7.80, '앉을 자리는… 없고.'),
    (f'{open_dir}/{voice}_o3.wav', 13.54, '잠깐.'),
    (f'{open_dir}/{voice}_o4.wav', 14.00, '가기 전에, 보면 되잖아?'),
    (f'{full_dir}/{voice}_D03b.wav', 15.44, 'FLOWEAT!'),
    (f'{full_dir}/{voice}_S07.wav', 17.50, '어디 보자.'),
    (f'{full_dir}/{voice}_S08r.wav', 19.35, '늘 가던 오른쪽 정문 쪽은, 11명.'),
    (f'{full_dir}/{voice}_S09.wav', 21.62, '왼쪽 가운데는… 4명?'),
    (f'{full_dir}/{voice}_S10.wav', 23.40, '그럼, 가운데로 가자.'),
    (f'{full_dir}/{voice}_S11c.wav', 25.10, '4인 테이블, 13개가 비어 보이네.'),
    (f'{full_dir}/{voice}_S12.wav', 27.40, '둘이면 충분하지.'),
    (f'{full_dir}/{voice}_S13.wav', 28.95, '좋아, 가자.'),
    (f'{full_dir}/{voice}_S14.wav', 32.80, '역시, 정문 쪽은 길다.'),
    (f'{full_dir}/{voice}_S15.wav', 34.70, '우린, 이쪽.'),
    (f'{full_dir}/{voice}_S16.wav', 36.60, '앞에 4명.'),
    (f'{full_dir}/{voice}_S18.wav', 38.55, '근데… 이건 어떻게 알지?'),
    (f'{full_dir}/{voice}_C01.wav', 40.45, '카메라가 줄을 보고,'),
    (f'{full_dir}/{voice}_C02.wav', 41.70, '주문 중인 사람은 빼고,'),
    (f'{full_dir}/{voice}_C03.wav', 44.20, '대기 4명!'),
    (f'{full_dir}/{voice}_S22c.wav', 46.10, '테이블은, 비었는지, 애매한지도.'),
    (f'{full_dir}/{voice}_S23.wav', 48.00, '애매하면, 빈자리로 안 세.'),
    (f'{full_dir}/{voice}_S24.wav', 50.05, '그 결과가, 앱으로 들어와.'),
    (f'{full_dir}/{voice}_C04.wav', 51.95, '그래서, 가기 전에 알 수 있다.'),
    (f'{full_dir}/{voice}_K01.wav', 53.90, '주문은 평소처럼, 키오스크에서.'),
    (f'{full_dir}/{voice}_K02.wav', 58.70, '번호표는 154번.'),
    (f'{full_dir}/{voice}_S27b.wav', 60.05, '번호표 QR 찍으면,'),
    (f'{full_dir}/{voice}_S28.wav', 61.60, '내 주문 상태가, 앱에 떠.'),
    (f'{full_dir}/{voice}_S29.wav', 63.45, '주문은 키오스크, 확인은 내 폰.'),
    (f'{full_dir}/{voice}_S30.wav', 65.70, '모니터 앞에 서 있는 대신,'),
    (f'{full_dir}/{voice}_S31.wav', 67.35, '앉아서 기다리면 돼.'),
    (f'{full_dir}/{voice}_R01.wav', 69.40, '154번, 준비 완료!'),
    (f'{full_dir}/{voice}_S33.wav', 71.10, '앱을 열어 두면, 화면에 바로.'),
    (f'{full_dir}/{voice}_S34x.wav', 75.10, '맛있겠다!'),
    (f'{full_dir}/{voice}_S35.wav', 78.90, '가기 전에, 알 수 있도록.'),
    (f'{full_dir}/{voice}_E03c.wav', 80.75, 'FLOWEAT!'),
]

def v2_to_v3(t):
    """candidate v2 film time → v3 film time (camera AI moved to 17.28; phone-open, walk and 'how' scenes removed)"""
    if t < 17.28 - 1e-6: return t
    if t < 19.20 - 1e-6: return None              # phone open
    if t < 28.80 - 1e-6: return t + 11.52          # app decision + seats
    if t < 32.64 - 1e-6: return None              # 알고 움직이면 walk
    if t < 38.40 - 1e-6: return t + 7.68           # same hall, walk to the line, in line
    if t < 40.20 - 1e-6: return None              # 어떻게 알지?
    if t < 53.70 - 1e-6: return t - 23.04          # camera AI
    return t - 7.68                                # kiosk onward

def v3_to_v4(t):
    """candidate v3 film time → v4 (hall scenes, ready and recap shown longer)"""
    if t is None: return None
    if t < 40.32 - 1e-6: return t
    if t < 42.24 - 1e-6: return 40.32 + 2 * (t - 40.32)   # line → dots ×0.5
    if t < 44.16 - 1e-6: return 44.16 + 2 * (t - 42.24)   # walk to the line ×0.5
    if t < 46.08 - 1e-6: return 48.00 + 2 * (t - 44.16)   # in line ×0.5
    if t < 65.28 - 1e-6: return t + 5.76                  # kiosk → ready
    if t < 69.12 - 1e-6: return t + 7.68                  # tray, lunch
    if t < 71.04 - 1e-6: return 76.80 + 2 * (t - 69.12)   # recap ×0.5
    return t + 9.60                                       # ring, logo, end card
def v4_to_v5(t):
    """candidate v4 film time → v5 (real-time beat after 대기 4명, proof bar, tray removed, walk back to ×1)"""
    if t is None: return None
    if t < 21.90 - 1e-6: return t                         # camera A up to the 대기 4명 hold
    if t < 26.88 - 1e-6: return t + 1.92                  # whip + tables (after the real-time bar)
    if t < 44.16 - 1e-6: return t + 3.84                  # app link, app use, line → dots (after the proof bar)
    if t < 48.00 - 1e-6: return 48.00 + (t - 44.16) / 2   # walk to the line, back to ×1
    if t < 72.96 - 1e-6: return t + 1.92                  # in line → ready
    if t < 74.88 - 1e-6: return None                      # tray (removed)
    return t
remap = lambda t: v4_to_v5(v3_to_v4(v2_to_v3(t)))
VO = [(p_.replace('_S16.wav', '_S16b.wav'), remap(t_), '앱에서 본 대로, 앞에 4명.' if p_.endswith('_S16.wav') else s_) for p_, t_, s_ in VO if t_ < 15.5 or remap(t_) is not None]
VO = [v for v in VO if not v[0].endswith('_S35.wav')]       # replaced by the recap lines
VO += [(f'{full_dir}/{voice}_RT01.wav', 22.40, '줄이 바뀌면, 앱도 바로 바뀌어요.'), (f'{full_dir}/{voice}_PF01.wav', 28.95, '실제로, 이렇게 돌아가요.'),
       (f'{full_dir}/{voice}_A01.wav', 76.88, '줄도 보고,'), (f'{full_dir}/{voice}_A02.wav', 77.84, '자리도 보고.'),
       (f'{full_dir}/{voice}_R02.wav', 78.80, '내 음식 상태까지.'), (f'{full_dir}/{voice}_E01.wav', 80.02, '오늘 점심은, 여유 있게.')]   # the slogan is on the logo card; no room for S35 before FLOWEAT!
VO = sorted(VO, key=lambda v: v[1])
vo = track(); spans = []
for p, t, sub in VO:
    w, r = sf.read(p)
    if w.ndim > 1: w = w.mean(1)
    w = resample_poly(w, SR, r)
    place(vo, w, t); spans.append((t, t + len(w) / SR, sub))
vo *= 10 ** ((-17.0 - pyln.Meter(SR).integrated_loudness(np.stack([vo, vo], 1))) / 20)
for i in range(1, len(spans)):
    if spans[i][0] > 15.0: assert spans[i][0] >= spans[i - 1][1] - 0.01, ('narration overlap', spans[i - 1], spans[i])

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

# contest scenes — film time (placed with placef, not mapped)
def placef(s, t, g=1.0):
    t = v4_to_v5(v3_to_v4(v2_to_v3(t)))
    if t is None: return
    i = int(t * SR); m = min(len(s), n - i)
    if m > 0: fx[i:i + m] += s[:m] * g
placef(X.whoosh(0.4, False, 0.3, 300, 6000), 17.28); placef(X.pop(900, 0.3), 17.76); placef(X.swipe(0.3), 18.24)   # logo → his phone → POV
placef(X.swipe(0.2), 19.20); placef(X.click(2400, 0.16), 19.68); placef(X.pop(560, 0.3), 19.92); placef(X.tok(520, 0.34), 20.16)  # 정문 쪽 11명
placef(X.click(2400, 0.16), 21.60); placef(X.click(1900, 0.24), 22.08); placef(X.pop(980, 0.3), 22.56); placef(X.tok(880, 0.34), 22.56)  # tap 가운데 4명
placef(X.boing(520, 0.3), 23.04); placef(X.tok(700, 0.2), 23.52); placef(X.whoosh(0.3, True, 0.2), 24.0)                       # decision
placef(X.swipe(0.22), 25.08); placef(X.click(2400, 0.14), 26.40); placef(X.pop(820, 0.3), 26.64); placef(X.tok(760, 0.3), 26.88); placef(X.boing(600, 0.24), 27.86)  # seats
placef(X.hit(0.5), 28.80)
for i in range(11): placef(X.tok(220 + 20 * (i % 2), 0.18), 30.0 + i * BEAT / 2)                                               # walking up
for gi in range(11): placef(X.pop(420 + 24 * gi, 0.12), 32.88 + gi * BEAT / 4 + 0.3)                                            # people → dots
placef(X.click(2600, 0.16), 34.08); placef(X.pop(560, 0.3), 34.10)                                                              # the app's cell
placef(X.click(1500, 0.16), 36.72)
for i in range(1, 5): placef(X.tok(600 + 120 * i, 0.36), 36.72 + i * BEAT / 2)                                                  # 1 2 3 4
placef(X.whoosh(0.5, False, 0.25), 38.88); placef(X.pop(700, 0.3), 39.12)                                                       # 어떻게 알았을까?
# camera AI v2 (40.32–53.76)
placef(X.whoosh(0.36, False, 0.3, 300, 5000), 40.20); placef(X.thump(0.45), 40.50)                                   # ceiling camera drops in
placef(X.shimmer(0.16), 40.80); placef(X.whoosh(0.45, True, 0.25, 600, 9000), 40.82)                                 # its view opens onto the line
placef(X.whoosh(0.4, True, 0.3, 300, 8000), 41.20); placef(X.click(2600, 0.16), 41.44); placef(X.blip(1760, 0.12), 41.44)   # zoom + focus
placef(X.tok(300, 0.4), 41.76); placef(X.click(1500, 0.16), 41.78)                                                    # ordering: excluded
for i in range(4): placef(X.tok(640 + 140 * i, 0.46), 42.24 + i * BEAT); placef(X.blip(1320 + 180 * i, 0.12), 42.26 + i * BEAT)   # 1 2 3 4
placef(X.impact(0.6), 44.16); placef(X.shimmer(0.2), 44.22)                                                           # 대기 4명
placef(X.whoosh(0.5, True, 0.42, 200, 9000), 45.02)                                                                   # whip to the seats
for j in range(10): placef(X.pop(520 + 30 * j, 0.1), 45.14 + (j % 5) * 0.06 + (j // 5) * 0.03 + 0.3)                    # tables land top-down
placef(X.whir(1.4, 0.16), 45.96)
for c in range(5):
    for r in range(2): placef(X.tok(520 + 90 * c + 50 * r, 0.32), 45.60 + 0.48 + c * 0.288 + r * 0.07 + 0.15)          # each table flips
placef(X.whoosh(0.35, True, 0.28), 47.60); placef(X.boing(340, 0.3), 47.94); placef(X.click(1200, 0.2), 47.95)         # '비어 보임?' bounces off
placef(X.hit(0.42), 48.06)                                                                                              # 빈자리로 안 셈
placef(X.whoosh(0.4, False, 0.25), 48.48); placef(X.pop(900, 0.28), 48.60)                                              # result
placef(X.swipe(0.3), 49.92); placef(X.whoosh(0.6, True, 0.28), 50.22); placef(X.whoosh(0.6, True, 0.24), 50.34)      # phone rises, results travel
placef(X.pop(980, 0.3), 50.84); placef(X.pop(820, 0.28), 50.96); placef(X.click(2400, 0.14), 51.00)                   # they land on the real screen
placef(X.pop(700, 0.3), 51.86); placef(X.thump(0.45), 53.76)                                                            # 그래서, 가기 전에 알 수 있다 → kiosk
placef(X.pop(900, 0.28), 63.50); placef(X.pop(700, 0.26), 69.20)                                                                                                  # 주문은 키오스크, 확인은 내 폰
placef(X.boing(560, 0.26), 71.28)                                                                                                # his reaction
placef(X.whoosh(0.35, False, 0.24), 72.96)
for i in range(5): placef(X.tok(230 + 20 * (i % 2), 0.16), 73.56 + i * BEAT / 2)                                               # carrying the tray
placef(X.pop(760, 0.24), 75.06); placef(X.click(3200, 0.1), 75.70); placef(X.click(2700, 0.08), 75.76)                         # lunch
for i in range(4): placef(X.hit(0.42), 76.80 + i * BEAT)                                                                        # 줄 보고 / 자리 알고 / 앉아서 / 맛있게.
placef(X.shimmer(0.16), 82.56)

# v5 additions, film time (not remapped)
def placev5(s_, t, g=1.0):
    i = int(t * SR); m = min(len(s_), n - i)
    if m > 0: fx[i:i + m] += s_[:m] * g
placev5(X.whoosh(0.45, False, 0.24), 22.10)                                                     # one more person walks in
placev5(X.click(2200, 0.16), 22.56); placev5(X.tok(1300, 0.44), 22.56); placev5(X.blip(2100, 0.14), 22.58)   # box 5 + count
placev5(X.pop(980, 0.3), 23.04); placev5(X.blip(1568, 0.14), 23.06); placev5(X.blip(2093, 0.12), 23.14)     # the app card updates
placev5(X.hit(0.38), 23.20)                                                                       # 줄이 바뀌면, 앱도 바로.
placev5(X.whoosh(0.4, True, 0.3, 300, 8000), 28.70); placev5(X.thump(0.42), 28.80); placev5(X.shimmer(0.16), 28.92)   # proof bar
placev5(X.swipe(0.2), 30.60)

# ---------------------------------------------------------------- duck music under narration (gentle, ×0.7), recover after
duck = np.ones(n); tt = np.arange(n) / SR
for a, b, _ in spans:
    duck = np.minimum(duck, np.interp(tt, [a - 0.08, a, b, b + 0.2], [1, 0.7, 0.7, 1], left=1, right=1))
mus = bed * duck[:, None]
mix = mus + np.stack([vo, vo], 1) + np.stack([fx, fx], 1) * 0.9
def limit(x, ceil=10 ** (-3.0 / 20), look=0.005, rel=0.06):   # −3.0 dBTP: AAC encoding can add 1–2 dB on transients (measured −0.8 dBTP at −2.0 in v3)
    for _ in range(3):
        up = np.abs(resample_poly(x, 4, 1, axis=0)).max(1).reshape(-1, 4).max(1)[:len(x)]
        need = np.minimum(1.0, ceil / np.maximum(up, 1e-9))
        g = minimum_filter1d(need, size=2 * int(look * SR) + 1)
        k = np.exp(-1 / (rel * SR)); o = np.empty_like(g); cur = 1.0
        for i in range(len(g)):
            cur = g[i] if g[i] < cur else k * cur + (1 - k) * g[i]; o[i] = cur
        x = x * o[:, None]
        if np.abs(resample_poly(x, 4, 1, axis=0)).max() <= 10 ** (-2.8 / 20): break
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
