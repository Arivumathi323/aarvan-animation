# aarvan-animation

Zack D Films–style 3D story Shorts, built entirely in code (Remotion + three.js). No paid AI video, no downloads per video, no stock footage.

```powershell
.\make.ps1 stories\round-windows.json
```
→ `out\round-windows\round-windows.mp4` (1080×1920, 30 fps)

## The format (measured from @zackdfilms, 12 shorts, median 4.85M views)
- Line 1 drops straight into the action. No intro, no title, no CTA.
- 5–8 lines, 70–140 words, 25–50 s. One action per line = one scene.
- Turn words: "But…", "So…", "Until…"; the reveal starts with **"You see,"**; end on the twist (the video loops).
- Narrator ~170–180 wpm. Long continuous shots with slow push-in camera; shake on impacts.
- Captions: ~3 words, one line, white, bold 700, centred 78% down, no entrance animation.

## How it works
| Step | File | What |
|---|---|---|
| Story | `stories/<slug>.json` | `lines[]`: text + scene name |
| Voice | `tools/voice.py` | Kokoro TTS (free, local) → `public/<slug>/vo.wav` + `timing.json` |
| Timings | `tools/timings.py` | faster-whisper word timestamps (captions + scene events land on the spoken word) |
| Sound | `tools/sfx.py` | wind, boom, pump, crack, hum, cabin + music bed, generated in numpy |
| Scenes | `src/scenes.tsx` | one React-three scene per `scene` name; events cue off words via `cue(line, start, 'word')` |
| Models | `src/models/` | clay-style Comet airliner (can split apart), sky/sea/clouds, fuselage panel + crack |
| Check | `tools/stills.mjs` + `tools/sheet.sh` | start/middle/end still of every scene → `out/<slug>/sheet.png` |

## Making a new video
1. Write `stories/<new>.json` in the format above (true story, fresh script).
2. Add any new scene components to `src/scenes.tsx` and register them in `SCENES`.
3. Add their sound cues in `sfxPlan()` in `src/ZackShort.tsx`.
4. `.\make.ps1 stories\<new>.json -StillsOnly`, look at the sheet, fix, then run without `-StillsOnly`.

## Setup (once)
```powershell
npm install
py -m venv .venv; .\.venv\Scripts\python.exe -m pip install kokoro-onnx soundfile numpy
# Kokoro model files -> voice-models\ (kokoro-v1.0.onnx, voices-v1.0.bin) from github.com/thewh1teagle/kokoro-onnx releases
py tools\fetch_assets.py   # CC0 Poly Haven HDRIs + textures -> public\ph\ (make.ps1 also does this)
```

## Cinematic engine (v2)
- `src/engine/assets.ts`: preloads HDRIs/textures before the 3D canvas mounts (so frame 1 has them).
- `src/engine/World.tsx`: `HDRI` (real sky/hangar lighting + background), `FilmLook` (depth of field, bloom, ACES, grade, vignette, grain), `Ocean`, `CloudLayer`, `Explosion`.
- `src/models/CometReal.tsx`: lathe-turned hull with painted/polished-metal bands, torn-skin break, shrapnel.
- Host character art: `assets/characters/owl-host.webp` (owl rig is the next step).
Remotion is free for individuals and companies of up to 3 people.
