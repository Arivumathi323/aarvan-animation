"""Replace the estimated word times in public/<slug>/timing.json with faster-whisper word timestamps.

Runs in any Python with faster-whisper (e.g. the ai-editor venv):
  ~/.ai-video-editor/venv/Scripts/python.exe tools/timings.py round-windows
Story words are matched to recognised words in order; a story word with no match keeps its estimate.
"""
import json, re, sys
from pathlib import Path
from faster_whisper import WhisperModel

ROOT = Path(__file__).resolve().parent.parent
norm = lambda s: re.sub(r"[^a-z0-9]", "", s.lower())

def main(slug):
    d = ROOT / "public" / slug
    timing = json.loads((d / "timing.json").read_text(encoding="utf-8"))
    model = WhisperModel("small", device="cpu", compute_type="int8")
    segs, _ = model.transcribe(str(d / "vo.wav"), word_timestamps=True, language="en")
    heard = [(norm(w.word), w.start, w.end) for s in segs for w in s.words if norm(w.word)]
    j = matched = total = 0
    for line in timing["lines"]:
        for w in line["words"]:
            total += 1
            target = norm(w["w"])
            for k in range(j, min(j + 4, len(heard))):  # small look-ahead for split/merged words
                if heard[k][0] == target or heard[k][0].startswith(target[:4]) or target.startswith(heard[k][0][:4]):
                    w["start"], w["end"] = round(heard[k][1], 3), round(heard[k][2], 3)
                    j = k + 1
                    matched += 1
                    break
    (d / "timing.json").write_text(json.dumps(timing, indent=1), encoding="utf-8")
    print(f"aligned {matched}/{total} words -> {d / 'timing.json'}")

if __name__ == "__main__":
    main(sys.argv[1])
