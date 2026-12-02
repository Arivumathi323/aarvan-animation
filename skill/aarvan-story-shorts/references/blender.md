# Blender hero shots

Decision (2 Dec 2026): Blender only for **1–2 hero shots per video**, the moments three.js can't sell: real smoke/fire/fluid, destruction, rigged humans, ray-traced close-ups. Everything else stays on the fast three.js engine.

Measured on this laptop (i5-10310U, Intel UHD, 16 GB, Blender 5.3):
| | per frame | 6 s shot (180 frames) |
|---|---|---|
| three.js engine | ~0.7 s | seconds |
| Blender Eevee, full 1080×1920 | ~18–25 s | ~1–1.3 h |
| Blender Eevee preview (`--preview`) | ~8 s, every 6th frame, half size | ~4 min |
| Blender Cycles (CPU) | ~157 s | ~8 h. Only on a cloud GPU / future NVIDIA PC |

## How it plugs in
1. In `stories/<slug>.json`, mark the line: `"render": "blender"`.
2. Write `blender/shots/<slug with - → _>.py` with a function named after the scene: `def wreck(ctx): ...` (example: `blender/shots/round_windows.py` → `skyBreakup`).
3. `ctx.frames` = exact shot length from the voice timing; `ctx.cue("word")` = frame (1-based) when that word is spoken; `ctx.line` / `ctx.dur`.
4. `make.ps1 … -StillsOnly` renders a quick **preview**; the full `make.ps1` renders the final shot (only when missing or still a preview). Output: `public/<slug>/blender/<scene>.mp4` + `.json` (preview flag, timings). Remotion plays it in place of the three.js scene; the owl, captions and audio go on top as usual.
5. Run full shot renders in the background (~1 h each) and tell Arivu the time first.

**On the RTX 3050 laptop** (setup: `docs/rtx-laptop-setup.md`): add `-Gpu` to `make.ps1` → hero shots render in **Cycles on the NVIDIA card** (OptiX + OptiX denoiser, 96 samples) and the Remotion render uses 4 tabs. Estimated ~8–20 s/frame; replace with the real number from the speed test (step 6 of that doc). Prefer that laptop for any video with hero shots. Without an NVIDIA card `--gpu` falls back to the CPU and says so.

Manual run: `"C:/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b --factory-startup -P blender/render_shot.py -- <slug> <scene> [--preview] [--engine CYCLES] [--samples 64]`

## Helpers (`blender/lib.py`)
`hdri(name, strength, rot_z)` (Poly Haven files from `public/ph`), `sun()`, `material(name, color, metal, rough, coat, emit)`, `smooth(obj, bevel)`, `camera(loc, target, lens, fstop)`, `key(obj, frame, location=…, rotation_euler=…, scale=…)`, `ease_all()`, `volume_cloud(...)` (soft volumetric smoke/fire with edge falloff; animate its noise `W` to billow), `ocean(z)`.

## Lessons from the first shot
- Build real shapes with bmesh (lathe hulls, extruded slabs with bevels), not cubes. The lathe Comet looked far better than the three.js one.
- Keep the sea far below aircraft (`ocean(z=-420)`): close sea shows a crisp plane shadow that's wrong at altitude.
- One big volume sphere reads as a dark ball: use a plume of several clouds with different seeds/sizes that grow and drift.
- Eevee volumes: set `volumetric_tile_size="2"`, more `volumetric_samples` (see the shot's end).
- In Blender 5.x the noise node's `W` socket only exists after `noise_dimensions = "4D"`.
- Look at the preview frames before any full render; the full render costs an hour.
