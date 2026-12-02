"""Story voice: Kokoro TTS per line -> public/<slug>/vo.wav + public/<slug>/timing.json.

Each line is generated separately so its exact start/end is known; a short pause sits
between lines. Word timings inside a line are spread by character length (good enough
for 2-4 word captions; faster-whisper alignment can replace this later).

usage: .venv/Scripts/python.exe tools/voice.py stories/<slug>.json
"""
import json, sys, re
from pathlib import Path
import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

ROOT = Path(__file__).resolve().parent.parent
GAP = 0.28        # seconds of silence between lines
LEAD = 0.15       # silence before the first line

def main(story_path):
    story = json.loads(Path(story_path).read_text(encoding="utf-8"))
    kok = Kokoro(str(ROOT / "voice-models/kokoro-v1.0.onnx"), str(ROOT / "voice-models/voices-v1.0.bin"))
    out_dir = ROOT / "public" / story["slug"]
    out_dir.mkdir(parents=True, exist_ok=True)

    sr = 24000
    chunks = [np.zeros(int(LEAD * sr), dtype=np.float32)]
    t = LEAD
    lines = []
    for i, line in enumerate(story["lines"]):
        owl = line.get("speaker") == "owl"
        voice = story.get("owlVoice", "am_puck") if owl else story.get("voice", "am_michael")
        speed = story.get("owlSpeed", 1.05) if owl else story.get("speed", 1.1)
        audio, sr = kok.create(line["text"], voice=voice, speed=speed, lang="en-us")
        audio = audio.astype(np.float32)
        # trim leading/trailing near-silence so the line timing is tight
        idx = np.where(np.abs(audio) > 0.01)[0]
        if len(idx):
            audio = audio[max(0, idx[0] - int(0.03 * sr)): idx[-1] + int(0.06 * sr)]
        dur = len(audio) / sr
        words = re.findall(r"\S+", line["text"])
        # distribute word times by character weight (+1 for the gap after each word)
        weights = np.array([len(w) + 1.5 for w in words], dtype=float)
        bounds = np.concatenate([[0], np.cumsum(weights)]) / weights.sum() * dur
        env = None
        if owl:  # per-frame mouth envelope for the owl's beak (frame 0 = line start)
            hop = sr // 30
            rms = np.array([np.sqrt(np.mean(audio[k:k + hop] ** 2)) for k in range(0, len(audio), hop)])
            e = np.clip(rms / (np.percentile(rms, 95) or 1), 0, 1)
            e = np.convolve(np.where(e > 0.12, e, 0), [0.25, 0.5, 0.25], mode="same")
            env = [round(float(x), 3) for x in e]
        lines.append({
            "i": i, "scene": line["scene"], "text": line["text"], "speaker": line.get("speaker", "narrator"), "env": env, "sfx": line.get("sfx", []), "render": line.get("render"),
            "start": round(t, 3), "end": round(t + dur, 3),
            "words": [{"w": w, "start": round(t + bounds[k], 3), "end": round(t + bounds[k + 1], 3)}
                      for k, w in enumerate(words)],
        })
        chunks.append(audio)
        t += dur
        if i < len(story["lines"]) - 1:
            chunks.append(np.zeros(int(GAP * sr), dtype=np.float32))
            t += GAP
    tail = 1.2
    chunks.append(np.zeros(int(tail * sr), dtype=np.float32))
    total = t + tail
    vo = np.concatenate(chunks)
    peak = np.max(np.abs(vo)) or 1
    vo = vo / peak * 0.89
    sf.write(out_dir / "vo.wav", vo, sr)
    nwords = sum(len(l["words"]) for l in lines)
    speech = sum(l["end"] - l["start"] for l in lines)
    (out_dir / "timing.json").write_text(json.dumps({"slug": story["slug"], "duration": round(total, 3), "music": story.get("music"),
                                                     "lines": lines}, indent=1), encoding="utf-8")
    print(f"vo.wav {total:.1f}s, {nwords} words, {nwords / speech * 60:.0f} wpm speaking -> {out_dir}")

if __name__ == "__main__":
    main(sys.argv[1])
