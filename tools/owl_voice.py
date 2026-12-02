"""Owl host lines: Kokoro voice + a per-frame mouth envelope (drives the beak).

usage: .venv/Scripts/python.exe tools/owl_voice.py <slug> <id> "<text>" [voice] [speed]
-> public/<slug>/owl-<id>.wav and public/<slug>/owl-<id>.json {duration, fps, env:[0..1 per frame], words:[...]}
"""
import json, re, sys
from pathlib import Path
import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

ROOT = Path(__file__).resolve().parent.parent
FPS = 30

def main(slug, oid, text, voice="am_puck", speed=1.05):
    kok = Kokoro(str(ROOT / "voice-models/kokoro-v1.0.onnx"), str(ROOT / "voice-models/voices-v1.0.bin"))
    audio, sr = kok.create(text, voice=voice, speed=float(speed), lang="en-us")
    audio = audio.astype(np.float32)
    idx = np.where(np.abs(audio) > 0.01)[0]
    audio = audio[max(0, idx[0] - int(0.02 * sr)): idx[-1] + int(0.08 * sr)]
    audio = audio / (np.max(np.abs(audio)) or 1) * 0.89
    out = ROOT / "public" / slug
    out.mkdir(parents=True, exist_ok=True)
    sf.write(out / f"owl-{oid}.wav", audio, sr)

    hop = sr // FPS
    rms = np.array([np.sqrt(np.mean(audio[i:i + hop] ** 2)) for i in range(0, len(audio), hop)])
    env = np.clip(rms / (np.percentile(rms, 95) or 1), 0, 1)
    # syllable-ish flutter: open/close faster than raw RMS, never fully shut mid-word
    env = np.where(env > 0.12, env, 0)
    env = np.convolve(env, [0.25, 0.5, 0.25], mode="same")
    dur = len(audio) / sr
    words = re.findall(r"\S+", text)
    w = np.array([len(x) + 1.5 for x in words]); b = np.concatenate([[0], np.cumsum(w)]) / w.sum() * dur
    (out / f"owl-{oid}.json").write_text(json.dumps({
        "duration": round(dur, 3), "fps": FPS, "text": text, "voice": voice,
        "env": [round(float(x), 3) for x in env],
        "words": [{"w": x, "start": round(b[i], 3), "end": round(b[i + 1], 3)} for i, x in enumerate(words)],
    }))
    print(f"owl-{oid}: {dur:.2f}s, {len(words)} words, voice {voice} -> {out}")

if __name__ == "__main__":
    main(*sys.argv[1:])
