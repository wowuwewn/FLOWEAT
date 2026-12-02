"""FLOWEAT V5 — original instrumental score, composed in code and rendered locally.

Three candidates share one 75 s arrangement map (sections follow the film):
  A  128 BPM  electro-funk / nu-disco   A dorian → C major ending   (default)
  B  126 BPM  bright indie dance        D major
  C  130 BPM  percussive tech pop       F minor
Instruments: FluidR3_GM soundfont (MIT licence, Frank Wen) rendered by FluidSynth, plus drums and sub-bass
synthesised here with numpy. Mixing with Spotify's pedalboard (GPL-3 tool; the audio it produces is ours).
No samples, melodies or recordings from any reference track are used.

usage: python3 compose.py OUT_DIR [A|B|C ...]
"""
import os, sys, subprocess, json
import numpy as np
import pretty_midi as pm
import soundfile as sf
from pedalboard import Pedalboard, Compressor, Reverb, HighpassFilter, LowpassFilter, Chorus, Distortion, Gain, Limiter, LowShelfFilter, HighShelfFilter, PeakFilter

SR = 48000
DUR = 75.0
SF2 = '/usr/share/sounds/sf2/FluidR3_GM.sf2'
rng = np.random.default_rng(7)

# ------------------------------------------------------------------ film sections (seconds) — the score follows these
SECTIONS = [
    # name,        t0,   t1,   energy 0..1, flags
    ('hook',        0.0,  5.6, 0.85, {'stabs', 'lead'}),
    ('rush',        5.6, 10.3, 1.00, {'dense', 'lead'}),
    ('rewind',     10.3, 11.25, 0.0, {'tapestop'}),
    ('reveal',     11.25, 15.0, 1.00, {'stabs', 'lead', 'lift'}),
    ('app',        15.0, 31.9, 0.55, {'thin'}),
    ('scan',       31.9, 50.6, 0.45, {'perc', 'blips'}),
    ('rebuild',    50.6, 61.9, 0.85, {'claps'}),
    ('call',       61.9, 63.75, 0.6, {'thin'}),
    ('stop',       63.75, 64.2, 0.0, {'silence'}),
    ('ready',      64.2, 69.4, 0.8, {'lift'}),
    ('end',        69.4, 75.0, 0.9, {'stabs', 'resolve', 'logo'}),
]


def section_at(t):
    for s in SECTIONS:
        if s[1] <= t < s[2]:
            return s
    return SECTIONS[-1]


# ------------------------------------------------------------------ candidates
CAND = {
    'A': dict(bpm=128, name='electro-funk / nu-disco',
              prog=[['A2', 'm7'], ['D3', '9']],                      # dorian vamp
              lift=[['F2', 'maj7'], ['G2', '6'], ['A2', 'm7'], ['A2', 'm7']],
              end=[['F2', 'maj7'], ['G2', '7'], ['C3', 'maj9'], ['C3', 'maj9']],
              bass_prog=36, keys_prog=7, pad_prog=4, brass_prog=61, gtr_prog=28, lead_prog=81, pluck_prog=None,
              kick='disco', logo=['G5', 'C6', 'E6']),
    'B': dict(bpm=126, name='bright indie dance',
              prog=[['D3', 'maj'], ['A2', 'maj'], ['B2', 'm'], ['G2', 'maj']],
              lift=[['G2', 'maj7'], ['A2', 'maj'], ['B2', 'm7'], ['A2', 'maj']],
              end=[['G2', 'maj7'], ['A2', 'maj'], ['D3', 'maj9'], ['D3', 'maj9']],
              bass_prog=34, keys_prog=1, pad_prog=89, brass_prog=None, gtr_prog=27, lead_prog=None, pluck_prog=82,
              kick='four', logo=['A5', 'D6', 'F#6']),
    'C': dict(bpm=130, name='percussive tech pop',
              prog=[['F2', 'm7'], ['C#3', 'maj7'], ['G#2', 'maj'], ['D#3', 'maj']],
              lift=[['C#3', 'maj7'], ['D#3', 'maj'], ['F2', 'm7'], ['F2', 'm7']],
              end=[['C#3', 'maj7'], ['D#3', 'maj'], ['G#2', 'maj9'], ['G#2', 'maj9']],
              bass_prog=39, keys_prog=None, pad_prog=90, brass_prog=None, gtr_prog=None, lead_prog=84, pluck_prog=85,
              kick='broken', logo=['C6', 'D#6', 'G#6']),
}
QUAL = {'maj': [0, 4, 7], 'm': [0, 3, 7], 'm7': [0, 3, 7, 10], '7': [0, 4, 7, 10], '9': [0, 4, 7, 10, 14], 'maj7': [0, 4, 7, 11],
        'maj9': [0, 4, 7, 11, 14], '6': [0, 4, 7, 9]}


def chord_at(c, bar_idx, t):
    s = section_at(t)
    if 'resolve' in s[4]:
        seq = c['end']; i = int((t - s[1]) / (60 / c['bpm'] * 4)) % len(seq)
        return seq[min(i, len(seq) - 1)]
    if 'lift' in s[4]:
        seq = c['lift']
    else:
        seq = c['prog']
    return seq[bar_idx % len(seq)]


def notes_of(ch, octave_shift=0):
    root = pm.note_name_to_number(ch[0]) + 12 * octave_shift
    return [root + i for i in QUAL[ch[1]]]


# ------------------------------------------------------------------ synthesised drums
def env_exp(n, k):
    return np.exp(-np.arange(n) / SR * k)


def kick(gain=1.0, tight=1.0):
    n = int(0.42 * SR); tt = np.arange(n) / SR
    f = 46 + 120 * np.exp(-tt * 38 * tight)
    ph = 2 * np.pi * np.cumsum(f) / SR
    s = np.sin(ph) * env_exp(n, 7.5 * tight) * 1.1
    s += np.tanh(3 * s) * 0.25
    click = rng.standard_normal(n) * env_exp(n, 900) * 0.35
    return (s + click) * gain


def clap(gain=1.0):
    n = int(0.32 * SR); out = np.zeros(n)
    for d in (0, 0.009, 0.018, 0.026):
        i = int(d * SR); m = n - i
        out[i:] += rng.standard_normal(m) * env_exp(m, 60 if d < 0.026 else 18)
    b = Pedalboard([HighpassFilter(900), PeakFilter(1600, 4, 0.9), LowpassFilter(9000)])
    return b(out.astype(np.float32)[None], SR)[0] * 0.5 * gain


def snare(gain=1.0):
    n = int(0.28 * SR); tt = np.arange(n) / SR
    body = np.sin(2 * np.pi * 190 * tt) * env_exp(n, 30) * 0.6
    nz = rng.standard_normal(n) * env_exp(n, 22) * 0.55
    b = Pedalboard([HighpassFilter(250), LowpassFilter(11000)])
    return (body + b(nz.astype(np.float32)[None], SR)[0]) * gain


def hat(open_=False, gain=1.0):
    n = int((0.32 if open_ else 0.05) * SR)
    nz = rng.standard_normal(n) * env_exp(n, 9 if open_ else 95)
    b = Pedalboard([HighpassFilter(7200), PeakFilter(10500, 3, 0.7)])
    return b(nz.astype(np.float32)[None], SR)[0] * 0.32 * gain


def shaker(gain=1.0):
    n = int(0.07 * SR); a = np.minimum(1, np.arange(n) / (0.02 * SR))
    nz = rng.standard_normal(n) * a * env_exp(n, 50)
    b = Pedalboard([HighpassFilter(5000), LowpassFilter(12000)])
    return b(nz.astype(np.float32)[None], SR)[0] * 0.18 * gain


def blip(freq, gain=1.0, d=0.06):
    n = int(d * SR); tt = np.arange(n) / SR
    return np.sin(2 * np.pi * freq * tt) * env_exp(n, 50) * 0.22 * gain


def tom(freq, gain=1.0):
    n = int(0.3 * SR); tt = np.arange(n) / SR
    f = freq * (1 + 0.6 * np.exp(-tt * 30))
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * env_exp(n, 12) * 0.6 * gain


def place(buf, s, t, g=1.0):
    i = int(t * SR)
    if i >= len(buf) or i < 0:
        return
    m = min(len(s), len(buf) - i)
    buf[i:i + m] += s[:m] * g


# ------------------------------------------------------------------ composition
def compose(cid):
    c = CAND[cid]
    bpm = c['bpm']; beat = 60 / bpm; s16 = beat / 4; bar = beat * 4
    nbars = int(np.ceil(DUR / bar)) + 1
    insts = {}

    def inst(key, prog, drum=False):
        if prog is None:
            return None
        if key not in insts:
            insts[key] = pm.Instrument(program=prog, is_drum=drum, name=key)
        return insts[key]

    def note(key, prog, pitch, t0, dur, vel):
        if t0 >= DUR - 0.05:
            return
        i = inst(key, prog)
        if i is not None:
            i.notes.append(pm.Note(velocity=int(np.clip(vel, 1, 127)), pitch=int(pitch), start=t0, end=min(DUR, t0 + dur)))

    drums = {k: np.zeros(int(DUR * SR) + SR) for k in ('kick', 'snare', 'hat', 'perc', 'fx')}
    sub = np.zeros(int(DUR * SR) + SR)
    markers = []
    for b in range(nbars):
        tb = b * bar
        if tb >= DUR:
            break
        for k16 in range(16):
            t = tb + k16 * s16
            if t >= DUR:
                break
            sec = section_at(t)
            name, e, fl = sec[0], sec[3], sec[4]
            if 'silence' in fl or 'tapestop' in fl:
                continue
            ch = chord_at(c, b, t)
            root = pm.note_name_to_number(ch[0])
            beat_i, sub_i = divmod(k16, 4)
            swing = s16 * 0.08 if sub_i % 2 else 0  # light 16th swing
            tt = t + swing
            # ---- kick
            kick_on = False
            if c['kick'] in ('disco', 'four'):
                kick_on = sub_i == 0
                if name in ('app', 'scan') and beat_i in (1, 3) and e < 0.6:
                    kick_on = sub_i == 0 and beat_i != 3 if name == 'scan' else kick_on
            else:  # broken
                kick_on = k16 in (0, 3, 6, 10) or (k16 == 14 and b % 2)
            if name == 'hook' and t < bar and k16 not in (0, 6, 8, 11):
                kick_on = False  # first bar: hooky, sparse
            if kick_on:
                place(drums['kick'], kick(0.95 if sub_i == 0 else 0.7), tt)
                markers.append(('kick', round(tt, 3)))
                # sub-bass sidechain marker handled in mix
            # ---- backbeat
            if sub_i == 0 and beat_i in (1, 3):
                if name in ('app', 'scan') and e < 0.5:
                    place(drums['snare'], clap(0.55), tt)
                else:
                    place(drums['snare'], clap(0.9), tt); place(drums['snare'], snare(0.45), tt)
                markers.append(('snare', round(tt, 3)))
            # ---- hats
            if sub_i == 2:
                place(drums['hat'], hat(True, 0.8 if e > 0.6 else 0.45), tt)
            elif 'dense' in fl or (e >= 0.8 and sub_i % 2 == 0) or name == 'rebuild':
                place(drums['hat'], hat(False, 0.55 + 0.25 * (sub_i == 0)), tt)
            elif name in ('app',) and sub_i in (1, 3):
                place(drums['hat'], shaker(0.8), tt)
            # ---- scan: percussive electronic detection layer
            if 'blips' in fl:
                pat = [0, 3, 6, 10, 12, 13]
                if k16 in pat:
                    place(drums['perc'], blip([1568, 1976, 2349, 1760, 2637, 3136][pat.index(k16)], 0.9), tt)
                if k16 in (8,) and b % 2:
                    place(drums['perc'], tom(140, 0.7), tt)
            if cid == 'C' and k16 in (5, 13) and e > 0.5:
                place(drums['perc'], tom(110 + 30 * (k16 == 13), 0.8), tt)
            # ---- bass (16th funk line built on chord tones)
            bp = c['bass_prog']
            line = {
                'A': [(0, 0, 0.18, 110), (3, 0, 0.1, 70), (4, 12, 0.12, 100), (7, 10, 0.1, 85), (8, 0, 0.18, 105), (10, 3, 0.1, 80), (11, 5, 0.1, 85), (12, 7, 0.14, 95), (14, 12, 0.1, 90), (15, 10, 0.08, 75)],
                'B': [(0, 0, 0.12, 100), (2, 12, 0.1, 85), (4, 0, 0.12, 95), (6, 12, 0.1, 85), (8, 0, 0.12, 100), (10, 12, 0.1, 85), (12, 0, 0.12, 95), (14, 12, 0.1, 85)],
                'C': [(0, 0, 0.3, 112), (3, 0, 0.12, 90), (6, 0, 0.15, 100), (10, 7, 0.12, 90), (12, 12, 0.1, 85), (14, 10, 0.1, 80)],
            }[cid]
            for pos, iv, d, v in line:
                if pos == k16:
                    if name == 'scan' and pos not in (0, 6, 8, 12):
                        continue
                    if name == 'app' and pos in (3, 15):
                        continue
                    note('bass', bp, root - 12 + iv + 12, tt, d * bar / 1.875, v * (0.75 + 0.25 * e))
                    # sub sine under the root hits
                    if iv in (0, 12) and pos in (0, 8, 4, 12):
                        n = int(d * 1.3 * SR); ts = np.arange(n) / SR
                        f = pm.note_number_to_hz(root - 12)
                        place(sub, np.sin(2 * np.pi * f * ts) * np.minimum(1, ts / 0.004) * env_exp(n, 6) * 0.42, tt)
            # ---- keys: funk chops on the off-16ths (A: clav, B: piano stabs, C: none)
            if c['keys_prog'] is not None and name not in ('scan',):
                chops = {'A': [2, 6, 10, 13], 'B': [2, 6, 10, 14]}[cid]
                if k16 in chops and not ('thin' in fl and k16 in (6, 13)):
                    for p in notes_of(ch, 1)[1:]:
                        note('keys', c['keys_prog'], p, tt, 0.07 if cid == 'A' else 0.12, 78 + 18 * e)
            # ---- guitar chicken-scratch on 2 and 4 (muted), and offbeat plucks
            if c['gtr_prog'] is not None and e >= 0.8 and k16 in (4, 12, 7, 15):
                for p in notes_of(ch, 2)[:3]:
                    note('gtr', c['gtr_prog'], p, tt, 0.05, 70 if k16 in (7, 15) else 92)
            # ---- pads in the thin / scan sections: sustained, wide
            if c['pad_prog'] is not None and k16 == 0 and name in ('app', 'scan', 'call', 'end'):
                for p in notes_of(ch, 1):
                    note('pad', c['pad_prog'], p, tt, bar * 0.98, 52 if name != 'end' else 64)
            # ---- brass / pluck stabs on the hook accents
            if 'stabs' in fl and k16 in (0, 14) and (b % 2 == 0 or k16 == 14):
                prog = c['brass_prog'] or c['pluck_prog']
                for p in notes_of(ch, 2)[:4]:
                    note('stab', prog, p, tt, 0.11, 110)
            if c['pluck_prog'] is not None and name in ('hook', 'rush', 'reveal', 'rebuild', 'ready') and k16 % 2 == 0 and k16 % 4 != 0:
                arp = notes_of(ch, 2)
                note('pluck', c['pluck_prog'], arp[(k16 // 2 + b) % len(arp)], tt, 0.09, 80)
        # ---- 2-bar lead hook (hook / rush / reveal / end)
        sec = section_at(tb + 0.01)
        if c['lead_prog'] is not None and 'lead' in sec[4] or (c['lead_prog'] is not None and sec[0] in ('end', 'ready')):
            ch = chord_at(c, b, tb + 0.01)
            r = pm.note_name_to_number(ch[0]) + 24
            motif = [(0, 7, 2), (3, 10, 1), (4, 12, 2), (7, 10, 1), (8, 7, 3), (12, 3, 1), (14, 5, 2)] if b % 2 == 0 else \
                    [(0, 7, 2), (3, 5, 1), (4, 3, 2), (6, 0, 2), (10, 3, 1), (12, 5, 2), (14, 7, 2)]
            for pos, iv, ln in motif:
                note('lead', c['lead_prog'], r + iv, tb + pos * s16, ln * s16 * 0.9, 96)
    # ---- sonic logo: three notes, last one held (FLOW · E · AT)
    tl = 73.15
    for i, nn in enumerate(c['logo']):
        p = pm.note_name_to_number(nn)
        for prog in (11, 98):  # vibraphone + crystal
            note('logo', prog, p, tl + i * 0.16, 1.6 if i == 2 else 0.22, 110)
        insts.setdefault('logo2', pm.Instrument(program=98, name='logo2'))
    return c, insts, drums, sub, markers


def render_midi(insts, out_dir, cid):
    stems = {}
    for k, ins in insts.items():
        if not ins.notes:
            continue
        mid = pm.PrettyMIDI(initial_tempo=CAND[cid]['bpm'])
        mid.instruments.append(ins)
        p = f'{out_dir}/{cid}_{k}.mid'
        mid.write(p)
        w = p.replace('.mid', '.wav')
        subprocess.run(['fluidsynth', '-ni', '-g', '0.7', '-r', str(SR), '-F', w, SF2, p], check=True, capture_output=True)
        a, sr = sf.read(w, dtype='float32')
        if a.ndim == 1:
            a = np.stack([a, a], 1)
        a = a[: int(DUR * SR)]
        if len(a) < int(DUR * SR):
            a = np.pad(a, ((0, int(DUR * SR) - len(a)), (0, 0)))
        stems[k] = a.T  # (2, n)
        os.remove(w)
    return stems


def tape_stop(x, t0, t1):
    """slow the mix to a halt between t0 and t1 (pitch falls with speed), then silence"""
    i0, i1 = int(t0 * SR), int(t1 * SR)
    seg = x[:, i0:i1]
    n = seg.shape[1]
    # read position advances with decreasing speed
    sp = np.linspace(1, 0, n) ** 1.6
    pos = np.cumsum(sp)
    pos = np.clip(pos, 0, n - 1)
    out = np.stack([np.interp(pos, np.arange(n), seg[c]) for c in range(seg.shape[0])])
    fade = np.linspace(1, 0, n) ** 0.5
    x[:, i0:i1] = out * fade
    return x


def lookahead_limit(x, ceil, look=0.004, rel=0.08):
    a = np.abs(x).max(0)
    L = int(look * SR)
    need = np.minimum(1.0, ceil / np.maximum(a, 1e-9))
    # running minimum over the look-ahead window, then smooth release
    from scipy.ndimage import minimum_filter1d
    g = minimum_filter1d(need, size=2 * L + 1)
    out = np.empty_like(g); cur = 1.0; k = np.exp(-1 / (rel * SR))
    for i in range(len(g)):
        cur = g[i] if g[i] < cur else k * cur + (1 - k) * g[i]
        out[i] = cur
    return x * out


def mixdown(cid, out_dir):
    c, insts, drums, sub, markers = compose(cid)
    stems = render_midi(insts, out_dir, cid)
    n = int(DUR * SR)
    st = lambda a: np.stack([a[:n], a[:n]]).astype(np.float32)
    D = {k: st(v) for k, v in drums.items()}
    S = st(sub)
    # sidechain envelope from kicks
    sc = np.ones(n, np.float32)
    for kind, t in markers:
        if kind != 'kick':
            continue
        i = int(t * SR); m = min(int(0.22 * SR), n - i)
        if m > 0:
            sc[i:i + m] = np.minimum(sc[i:i + m], 1 - 0.55 * np.exp(-np.arange(m) / SR * 14))
    chains = {
        'kick': Pedalboard([Compressor(-14, 4, 1, 60), Gain(1.5)]),
        'snare': Pedalboard([Compressor(-16, 3, 2, 80), Reverb(0.18, 0.6, 0.12, 0.88, 1.0)]),
        'hat': Pedalboard([HighpassFilter(6000), Gain(-1)]),
        'perc': Pedalboard([Reverb(0.25, 0.5, 0.18, 0.85, 1.0), Gain(-2)]),
        'bass': Pedalboard([HighpassFilter(40), Compressor(-18, 4, 3, 90), Distortion(6), LowpassFilter(4200), Gain(3)]),
        'keys': Pedalboard([HighpassFilter(300), Chorus(0.6, 0.15, 7, 0.2), Compressor(-18, 3), Reverb(0.2, 0.4, 0.15, 0.9), Gain(1)]),
        'gtr': Pedalboard([HighpassFilter(400), Compressor(-20, 4), Reverb(0.15, 0.4, 0.1, 0.9)]),
        'pad': Pedalboard([HighpassFilter(200), Chorus(0.3, 0.4, 9, 0.3), Reverb(0.7, 0.6, 0.35, 0.75, 1.0), Gain(-4)]),
        'stab': Pedalboard([HighpassFilter(180), Compressor(-16, 4, 1, 60), Reverb(0.35, 0.5, 0.22, 0.85), Gain(1)]),
        'pluck': Pedalboard([HighpassFilter(300), Reverb(0.3, 0.5, 0.2, 0.85), Gain(-1)]),
        'lead': Pedalboard([HighpassFilter(250), Chorus(0.8, 0.2, 7, 0.25), Compressor(-18, 3), Reverb(0.35, 0.5, 0.22, 0.85), Gain(-3)]),
        'logo': Pedalboard([Reverb(0.55, 0.5, 0.35, 0.8), Gain(2)]),
    }
    groups = {'drums': np.zeros((2, n), np.float32), 'music': np.zeros((2, n), np.float32), 'bass': np.zeros((2, n), np.float32)}
    for k in ('kick', 'snare', 'hat', 'perc'):
        groups['drums'] += chains[k](D[k], SR)[:, :n]
    groups['drums'] += D['fx']
    for k, a in stems.items():
        y = chains.get(k, Pedalboard([]))(a.astype(np.float32), SR)[:, :n]
        if k == 'bass':
            groups['bass'] += y * sc
        elif k == 'logo':
            groups['music'] += y
        else:
            groups['music'] += y * (0.55 + 0.45 * sc)
    groups['bass'] += Pedalboard([LowpassFilter(160)])(S, SR)[:, :n] * sc
    # section energy: thin the music bed under app / scan (room for UI reading and narration)
    tt = np.arange(n) / SR
    eg = np.interp(tt, [s[1] for s in SECTIONS] + [DUR], [s[3] for s in SECTIONS] + [SECTIONS[-1][3]])
    musicg = 0.55 + 0.45 * eg
    mix = groups['drums'] * 0.5 * (0.45 + 0.55 * eg) + groups['bass'] * 1.6 * (0.7 + 0.3 * eg) + groups['music'] * 1.9 * (0.5 + 0.5 * eg)
    # rewind: tape stop into a beat of silence, then a reverse swell into the reveal downbeat
    rw = [s for s in SECTIONS if s[0] == 'rewind'][0]
    mix = tape_stop(mix, rw[1] - 0.6, rw[1] + 0.25)
    i0, i1 = int((rw[1] + 0.25) * SR), int(rw[2] * SR)
    mix[:, i0:i1] = 0
    sw = np.zeros(i1 - i0); m = len(sw)
    sw[:] = rng.standard_normal(m) * np.linspace(0, 1, m) ** 2.5 * 0.25
    mix[:, i0:i1] += Pedalboard([HighpassFilter(1500), Reverb(0.4, 0.5, 0.3, 0.8)])(np.stack([sw, sw]).astype(np.float32), SR)
    # call stop: a hard one-beat break
    st_ = [s for s in SECTIONS if s[0] == 'stop'][0]
    j0, j1 = int(st_[1] * SR), int(st_[2] * SR)
    mix[:, j0:j1] *= np.linspace(1, 0, j1 - j0) ** 8
    # gentle tail
    mix[:, -int(0.6 * SR):] *= np.linspace(1, 0, int(0.6 * SR))
    master = Pedalboard([HighpassFilter(28), LowShelfFilter(90, 1.0), HighShelfFilter(9000, 1.5), Compressor(-18, 1.6, 15, 150)])
    mix = master(mix.astype(np.float32), SR).astype(np.float64)
    import pyloudnorm as pyln
    L = pyln.Meter(SR).integrated_loudness(mix.T)
    mix *= 10 ** ((-14.0 - L) / 20)            # music bed at -14 LUFS (the final mix sets the programme level)
    mix = lookahead_limit(mix, 10 ** (-1.5 / 20))
    sf.write(f'{out_dir}/music_{cid}.wav', mix.T, SR, subtype='PCM_24')
    # also keep stems
    for g, a in groups.items():
        sf.write(f'{out_dir}/music_{cid}_{g}.wav', a.T, SR, subtype='PCM_24')
    beats = [round(i * 60 / c['bpm'], 4) for i in range(int(DUR / (60 / c['bpm'])) + 1)]
    json.dump({'cand': cid, 'bpm': c['bpm'], 'style': c['name'], 'beats': beats, 'markers': markers, 'sections': SECTIONS}, open(f'{out_dir}/music_{cid}.json', 'w'), default=list)
    print(cid, 'done')


if __name__ == '__main__':
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    for cid in (sys.argv[2:] or ['A', 'B', 'C']):
        mixdown(cid, out)
