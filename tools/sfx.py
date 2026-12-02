"""Generate all sound effects + a soft music bed in numpy -> public/sfx/*.wav (no downloads, no licences).

usage: .venv/Scripts/python.exe tools/sfx.py
"""
from pathlib import Path
import numpy as np
import soundfile as sf

SR = 44100
OUT = Path(__file__).resolve().parent.parent / "public" / "sfx"
rs = np.random.default_rng(7)

def t(sec): return np.arange(int(sec * SR)) / SR

def lowpass(x, cutoff):
    # one-pole low-pass, run twice for a smoother slope
    a = np.exp(-2 * np.pi * cutoff / SR)
    for _ in range(2):
        y = np.empty_like(x); acc = 0.0
        for i, v in enumerate(x):  # fine for a few seconds of audio
            acc = (1 - a) * v + a * acc; y[i] = acc
        x = y
    return x

def lp_fast(x, cutoff):
    # FFT low-pass with a soft roll-off (fast for long files)
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    X *= 1 / (1 + (f / cutoff) ** 4)
    return np.fft.irfft(X, len(x))

def fade(x, a=0.05, b=0.2):
    n = len(x); x = x.copy()
    na, nb = int(a * SR), int(b * SR)
    if na: x[:na] *= np.linspace(0, 1, na)
    if nb: x[-nb:] *= np.linspace(1, 0, nb)
    return x

def norm(x, peak=0.9): return x / (np.max(np.abs(x)) or 1) * peak

def save(name, x):
    OUT.mkdir(parents=True, exist_ok=True)
    x = np.clip(x, -1, 1).astype(np.float32)
    st = np.stack([x, x], 1) if x.ndim == 1 else x
    sf.write(OUT / name, st, SR)
    print(f"  {name:12s} {len(x) / SR:5.1f}s")

# high-altitude wind / cabin rush: filtered noise with slow swells
def wind(sec=14):
    n = rs.standard_normal(int(sec * SR))
    x = lp_fast(n, 500) * (0.7 + 0.3 * np.sin(2 * np.pi * 0.17 * t(sec))) + lp_fast(n, 140) * 1.5
    return fade(norm(x, 0.7), 0.6, 0.8)

# explosive decompression: noise burst + sub thump + metallic ring
def boom(sec=3.2):
    tt = t(sec)
    n = rs.standard_normal(len(tt))
    burst = lp_fast(n, 2500) * np.exp(-tt * 3.2)
    sub = np.sin(2 * np.pi * (55 * np.exp(-tt * 1.5) + 30) * tt) * np.exp(-tt * 2.2) * 1.4
    ring = sum(np.sin(2 * np.pi * f * tt) * np.exp(-tt * d) for f, d in [(310, 3), (467, 4), (742, 5)]) * 0.15
    debris = lp_fast(n, 900) * np.exp(-tt * 0.9) * 0.35
    return fade(norm(burst + sub + ring + debris, 0.95), 0.003, 0.6)

# hydraulic pump cycles that speed up (matches the tank scene)
def pump(sec=10):
    tt = t(sec)
    phase = 2 * np.pi * (0.7 * tt + 0.16 * tt ** 2)
    env = np.clip(np.sin(phase), 0, 1) ** 2
    n = rs.standard_normal(len(tt))
    hiss = lp_fast(n, 1800) * env * 0.5
    thump = np.sin(2 * np.pi * 70 * tt) * env * 0.8
    groan = np.sin(2 * np.pi * (110 + 15 * np.sin(phase)) * tt) * env * 0.25
    return fade(norm(hiss + thump + groan, 0.8), 0.2, 0.3)

# big hangar room tone
def hum(sec=12):
    tt = t(sec)
    n = rs.standard_normal(len(tt))
    x = np.sin(2 * np.pi * 60 * tt) * 0.3 + np.sin(2 * np.pi * 120 * tt) * 0.12 + lp_fast(n, 300) * 0.8
    return fade(norm(x, 0.6), 0.4, 0.6)

# metal crack: sharp snap + tearing crackle + short ring
def crack(sec=1.6):
    tt = t(sec)
    n = rs.standard_normal(len(tt))
    snap = n * np.exp(-tt * 40)
    tear = lp_fast(n * (rs.random(len(tt)) > 0.985), 5000) * np.exp(-tt * 3) * 6
    ring = (np.sin(2 * np.pi * 1180 * tt) + 0.6 * np.sin(2 * np.pi * 1730 * tt)) * np.exp(-tt * 6) * 0.25
    low = np.sin(2 * np.pi * 90 * tt) * np.exp(-tt * 8) * 0.6
    return fade(norm(snap + tear + ring + low, 0.9), 0.001, 0.3)

# calm airliner cabin: soft engine drone + air
def cabin(sec=6):
    tt = t(sec)
    n = rs.standard_normal(len(tt))
    x = lp_fast(n, 380) * 1.2 + np.sin(2 * np.pi * 98 * tt) * 0.08 + np.sin(2 * np.pi * 196 * tt) * 0.04
    return fade(norm(x, 0.6), 0.3, 1.2)

# soft, slightly mysterious pad: A minor -> F -> C -> E, slow swells, low-passed
def music(sec=44):
    tt = t(sec)
    chords = [[220.0, 261.63, 329.63], [174.61, 220.0, 261.63], [130.81, 196.0, 261.63], [164.81, 207.65, 246.94]]
    seg = sec / 8
    x = np.zeros_like(tt)
    for k in range(8):
        a, b = k * seg, (k + 1) * seg + 1.5
        m = (tt >= a) & (tt < b)
        lt = tt[m] - a
        env = np.minimum(1, lt / 1.4) * np.minimum(1, np.maximum(0, (b - a - lt) / 1.5))
        for f in chords[k % 4]:
            for det in (-0.6, 0.6):
                x[m] += env * (np.sin(2 * np.pi * (f + det) * lt) + 0.3 * np.sin(2 * np.pi * 2 * (f + det) * lt)) / 6
        x[m] += env * np.sin(2 * np.pi * chords[k % 4][0] / 2 * lt) * 0.35  # bass
    x = lp_fast(x, 1200)
    return fade(norm(x, 0.7), 2.0, 3.0)

# steel tank groan: slow pitch-wandering low tones + faint metal ticks
def creak(sec=3.5):
    tt = t(sec)
    f = 62 + 9 * np.sin(2 * np.pi * 0.35 * tt) + 5 * np.sin(2 * np.pi * 0.9 * tt)
    ph = 2 * np.pi * np.cumsum(f) / SR
    groan = (np.sin(ph) + 0.5 * np.sin(2.01 * ph) + 0.25 * np.sin(3.02 * ph)) * (0.5 + 0.5 * np.sin(2 * np.pi * 0.28 * tt) ** 2)
    n = rs.standard_normal(len(tt))
    ticks = lp_fast(n * (rs.random(len(tt)) > 0.9995), 3000) * 8
    return fade(norm(lp_fast(groan, 400) + ticks, 0.8), 0.4, 0.8)

# rivets popping out like a machine gun: a fast rattle of sharp metal pings
def rivets(sec=1.8):
    tt = t(sec)
    x = np.zeros_like(tt)
    k, at = 0, 0.0
    while at < sec - 0.3:
        i = int(at * SR); lt = tt[i:] - at
        f = 1400 + 900 * rs.random()
        x[i:] += (rs.standard_normal(len(lt)) * np.exp(-lt * 90) + np.sin(2 * np.pi * f * lt) * np.exp(-lt * 30) * 0.5) * (0.6 + 0.4 * rs.random())
        at += 0.045 + 0.05 * rs.random(); k += 1
    return fade(norm(x, 0.9), 0.001, 0.25)

# rushing wave: heavy low rumble + wet roar, swelling then fading
def roar(sec=8):
    tt = t(sec)
    n = rs.standard_normal(len(tt))
    env = np.minimum(1, tt / 0.6) * np.exp(-np.maximum(0, tt - 3) * 0.35)
    x = (lp_fast(n, 90) * 3 + lp_fast(n, 700) * 0.6) * env + np.sin(2 * np.pi * 38 * tt) * env * 0.4
    return fade(norm(x, 0.85), 0.05, 1.5)

# warm summer evening: soft air + a few distant bird chirps
def summer(sec=8):
    tt = t(sec)
    n = rs.standard_normal(len(tt))
    x = lp_fast(n, 600) * 0.5
    for at in [0.8, 1.1, 2.9, 3.15, 3.4, 5.6, 6.0]:
        i = int(at * SR); lt = tt[i:i + int(0.12 * SR)] - at
        x[i:i + len(lt)] += np.sin(2 * np.pi * (3200 + 1800 * lt / 0.12) * lt) * np.sin(np.pi * lt / 0.12) * 0.25
    return fade(norm(x, 0.6), 0.6, 1.5)

if __name__ == "__main__":
    print("making sfx ->", OUT)
    for name, fn in [("wind.wav", wind), ("boom.wav", boom), ("pump.wav", pump), ("hum.wav", hum),
                     ("crack.wav", crack), ("cabin.wav", cabin), ("music.wav", music),
                     ("creak.wav", creak), ("rivets.wav", rivets), ("roar.wav", roar), ("summer.wav", summer)]:
        save(name, fn())
