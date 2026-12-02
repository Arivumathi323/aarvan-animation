---
name: aarvan-story-shorts
description: Make a finished 9:16 YouTube Short in the Aarvan "cinematic 3D story + owl host" style (Zack D Films–style true twist stories in real-lit 3D, with the owl in the black hoodie as a Peekaboo-style explainer), built fully in code with the aarvan-animation repo (Remotion + three.js, Kokoro voices, Poly Haven HDRIs). Use this whenever Arivu/Tony asks for a new story short, a "Zack-style" or "owl" video, a "why does X happen / hidden reason / true story" short, the next video for the channel, or to remake/fix one of these videos, even if he only names a topic ("make one about the Titanic rivets", "next video da").
---

# Aarvan story shorts (cinematic 3D + owl host)

One true, surprising story, told in 35–50 s: the owl asks the hook, a narrator tells the story in cinematic 3D (Zack D Films pacing), the owl comes back at "You see," to explain the science, and the narrator lands the twist so the video loops. Everything is code: no paid AI video, no stock footage, ₹0 per video.

Repo: `D:\STICKMAN.VIDEOS\aarvan-animation` (GitHub `Arivumathi323/aarvan-animation`). Finished videos are saved next to it in `D:\STICKMAN.VIDEOS\`.
The first finished example is `stories/round-windows.json` + `src/scenes/round-windows.tsx` — open both before writing a new one; copying their shape is the fastest way to a good result.

## 0. Check the setup (once per machine/session)

Run from the repo. If the folder is missing: `git clone https://github.com/Arivumathi323/aarvan-animation.git`.

| Need | Check / fix |
|---|---|
| node deps | `npm install` |
| Kokoro voice | `.venv\Scripts\python.exe -c "import kokoro_onnx"`; else `py -m venv .venv` + `pip install kokoro-onnx soundfile numpy`, model files in `voice-models\` (see README) |
| Whisper timings | `~/.ai-video-editor/venv/Scripts/python.exe` with faster-whisper (ai-editor setup). Without it timings are estimated — say so |
| HDRIs/textures | `py tools\fetch_assets.py` (CC0 Poly Haven → `public\ph\`) |
| Owl rig | `public\owl\{body,head,beak_lower}.png`; else `.venv\Scripts\python.exe tools\owl_rig.py` (needs `assets\characters\owl-cutout.png`) |

## 1. Topic and script — get Arivu's OK before building

**Pick topics that are true and checkable.** Research with web search, keep 2+ sources for each fact, and never invent numbers, dates or quotes. The story is ours: never reuse Zack D Films or Peekaboo Kidz scripts, characters or scenes — only the format.

Topic buckets that hit 10M+ in the teardowns: freak real accidents, hidden reasons behind everyday objects, moral/test stories, animal science, absurd "how to" hacks. Indian/Tamil angles are an open lane.

**Script formula** (measured, see `references/format.md`):
1. **Owl hook** (speaker `owl`, scene `owlHook`, ≤ 16 words): a question + a tease. "Ever wondered why…? The answer is darker than you think."
2. **Narrator story**, 4–6 lines, one action per line, 5–9 s each, third person. Line 1 drops straight into the action. Turn words: "But…", "So…", "Until finally…".
3. **Owl reveal** (speaker `owl`): starts with **"You see,"** — the hidden reason in plain words.
4. **Narrator twist/payoff**, one short line. No "subscribe", no CTA: the end loops into the start.

Total 100–140 words. Show Arivu the script (line, scene idea, the fact source) and wait for his OK — scripts are cheap to change, renders are not.

## 2. Write `stories/<slug>.json`

```json
{ "slug": "titanic-rivets", "title": "...", "voice": "am_michael", "speed": 1.12,
  "owlVoice": "am_puck", "owlSpeed": 1.05, "music": { "src": "music", "vol": 0.16 },
  "lines": [
    { "text": "...", "scene": "owlHook", "speaker": "owl", "sfx": [{ "src": "wind", "vol": 0.3, "until": "<sceneName>" }] },
    { "text": "...", "scene": "<sceneName>", "sfx": [{ "src": "boom", "cue": "<word>", "offset": -0.05, "vol": 0.7 }] }
  ] }
```
- `scene` names are unique across all stories (prefix them if unsure, e.g. `titanicDeck`).
- `sfx`: `cue` = first word starting with it (else scene start), `until` = a scene name or `"end"`. Available: wind, boom, pump, hum, crack, cabin (+ music). New sounds go in `tools/sfx.py` (numpy, no downloads).
- Keep the narrator voice `am_michael` and owl voice `am_puck` for every video — they are the channel's voices.

## 3. Build the scenes — `src/scenes/<slug>.tsx`

One React-three component per scene name, registered in `src/scenes/index.ts`. Read `references/engine.md` for the building blocks (HDRI, FilmLook, Ocean, CloudLayer, Explosion, Cam, cue/ramp/shake) and the look rules. In short:
- Every scene: `<HDRI>` (real light + background) + `<FilmLook focus=… />` + `<Cam>` with **one** slow move (push-in/orbit, Zack measures ~5.5 push-ins/min); shake only on impacts.
- Time events to the spoken word: `const at = cue(line, start, 'tore')`.
- Realistic materials (metal/paint/glass PBR), real scale, real HDRIs. Reuse `CometReal`/`Panel` patterns for models built from lathes/extrusions. Avoid flat colours, spheres-as-props and toy proportions — that is what made v1 look like a kids' cartoon.
- New HDRIs/textures: add to `tools/fetch_assets.py` AND `ASSETS` in `src/engine/assets.ts` (assets are preloaded before the canvas mounts; anything not listed throws).
- The owl appears automatically on `speaker: "owl"` lines (big presenter on `owlHook`, corner explainer elsewhere; captions lift to 60% while he's in the corner). Keep the owl's head calm — see `references/owl.md`.

### Blender hero shots (optional, 1–2 per video)
When a moment needs real smoke/fire/fluid, destruction, people or ray-traced glass, mark that line `"render": "blender"` and write `blender/shots/<slug>.py` (a function per scene, timed with `ctx.cue`). It renders in Blender Eevee (~1 h per 6 s shot on this laptop), so keep it to the hero moments and tell Arivu the time. Read `references/blender.md` first.

## 4. Voice, timings, stills — then look

```powershell
.\make.ps1 stories\<slug>.json -StillsOnly
bash tools/sheet.sh <slug>      # -> out\<slug>\sheet.png (start/middle/end of every scene)
```
Open `out/<slug>/sheet.png` and check like a viewer: subject readable and in frame, nothing blown out or black, captions not covering the subject, the owl not covering the action, events landing on their words. Fix and re-run until it's clean. Show Arivu the sheet if anything is a judgement call.

## 5. Render and deliver

```powershell
.\make.ps1 stories\<slug>.json
```
Render runs at `--concurrency=2` (4 lost the WebGL context on this PC) and takes ~10–20 min — run it in the background. The MP4 is copied to `D:\STICKMAN.VIDEOS\<slug>.mp4`. Verify duration/resolution with ffprobe, make a frame sheet (`ffmpeg -vf "fps=1/2.5,scale=216:384,tile=8x2"`), look at it, then send the file. Commit/push only when Arivu says so; `public/ph`, `out/`, `public/test` stay out of git.

## Known problems on this PC
- `Cannot read properties of null (reading 'alpha')` during render → WebGL context lost; lower `--concurrency`.
- Black backgrounds/reflections in stills → an asset wasn't preloaded (add it to `ASSETS`).
- Poly Haven `metal_plate` is diamond tread-plate — don't use it on aircraft skin.
- Windows Application Control blocks scikit-image DLLs → rembg without `alpha_matting`.
- Kids-channel YouTube downloads failing → `py -m pip install -U yt-dlp` (also in `~/.ai-video-editor/venv`).

## References
- `references/format.md` — measured numbers from the @zackdfilms and @peekaboo_kidz teardowns, captions, pacing.
- `references/engine.md` — scene building blocks and look rules, with a scene template.
- `references/owl.md` — owl rig, voice, placement and motion rules.
- `references/blender.md` — Blender hero shots: when, how, timings, lessons.
