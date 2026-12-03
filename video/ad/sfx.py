"""Synthesised sound effects for V5 (ours). Each is tied to an on-screen action."""
import numpy as np
from pedalboard import Pedalboard, HighpassFilter, LowpassFilter, Reverb, PeakFilter
SR = 48000
rng = np.random.default_rng(11)
T = lambda d: np.arange(int(d * SR)) / SR
env = lambda n, k: np.exp(-np.arange(n) / SR * k)
def fx(chain, x): return chain(x.astype(np.float32)[None], SR)[0]

def tok(f=900, g=0.5):            # digit lands: woody knock
    t = T(0.12); s = np.sin(2 * np.pi * f * t) * env(len(t), 45) + 0.4 * np.sin(2 * np.pi * f * 2.7 * t) * env(len(t), 80)
    return s * g
def thump(g=0.7):                  # weight landing
    t = T(0.25); f = 70 + 90 * np.exp(-t * 30); return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(len(t), 14) * g
def pop(f=600, g=0.4):             # bubble pop (dots → characters)
    t = T(0.1); f2 = f * (1 + 1.5 * t / 0.1); return np.sin(2 * np.pi * np.cumsum(f2) / SR) * env(len(t), 40) * g
def boing(f=420, g=0.3):           # step hop
    t = T(0.16); f2 = f * (1 + 0.8 * np.sin(np.pi * t / 0.16)); return np.sin(2 * np.pi * np.cumsum(f2) / SR) * env(len(t), 22) * g
def whoosh(d=0.45, up=True, g=0.4, lo=300, hi=6000):
    n = int(d * SR); x = rng.standard_normal(n); tt = np.linspace(0, 1, n); out = np.zeros(n)
    for k in range(0, n, 512):
        f = lo + (hi - lo) * (tt[k] if up else 1 - tt[k]); seg = x[k:k + 512]
        out[k:k + 512] = fx(Pedalboard([HighpassFilter(max(60, f * 0.6)), LowpassFilter(min(18000, f * 1.6))]), seg)
    return out * np.sin(np.pi * tt) ** 1.4 * g
def blip(f, g=0.25):
    t = T(0.07); return (np.sin(2 * np.pi * f * t) + 0.3 * np.sin(4 * np.pi * f * t)) * env(len(t), 55) * g
def click(f=2500, g=0.18):
    t = T(0.025); return (np.sin(2 * np.pi * f * t) * env(len(t), 200) + rng.standard_normal(len(t)) * env(len(t), 900) * 0.3) * g
def hit(g=0.6):                    # word slam: low thump + noise crack
    t = T(0.3); body = np.sin(2 * np.pi * np.cumsum(60 + 120 * np.exp(-t * 40)) / SR) * env(len(t), 12)
    crack = fx(Pedalboard([HighpassFilter(1800)]), rng.standard_normal(len(t)) * env(len(t), 60))
    return (body * 0.8 + crack * 0.35) * g
def impact(g=0.8):                 # reveal: sub drop + crack + air
    t = T(1.4); sub = np.sin(2 * np.pi * np.cumsum(38 + 80 * np.exp(-t * 8)) / SR) * env(len(t), 3.5)
    air = fx(Pedalboard([HighpassFilter(3000), Reverb(0.6, 0.5, 0.4, 0.6)]), rng.standard_normal(len(t)) * env(len(t), 9))
    return (sub * 0.9 + air * 0.35) * g
def shimmer(g=0.25):
    out = np.zeros(int(1.2 * SR))
    for i, f in enumerate([1568, 2093, 2637, 3136, 3951]):
        t = T(0.8); s = np.sin(2 * np.pi * f * t) * env(len(t), 5) * (0.6 ** i)
        j = int(i * 0.05 * SR); out[j:j + len(s)] += s
    return fx(Pedalboard([Reverb(0.5, 0.5, 0.35, 0.7)]), out) * g
def whir(d=0.5, g=0.25):           # tape rewind whir
    t = T(d); f = 900 + 1400 * t / d
    return (np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.3 + fx(Pedalboard([PeakFilter(2400, 6, 2)]), rng.standard_normal(len(t))) * 0.25) * np.sin(np.pi * t / d) * g
def swipe(g=0.3): return whoosh(0.22, True, g, 800, 9000)
