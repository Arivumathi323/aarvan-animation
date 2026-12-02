# The owl host

Art: `assets/characters/owl-host.webp` (owl, round glasses, black hoodie with orange drawstrings, orange/black sneakers). Our own character — the channel mascot.

## Rig
- `tools/owl_rig.py` bakes `public/owl/body.png`, `head.png` (lower beak replaced by a dark mouth), `beak_lower.png`, `rig.json` from the rembg cutout `assets/characters/owl-cutout.png`.
- `src/characters/Owl.tsx` → `<OwlHost line talkFrom height x bottom enterAt exitAt seed mirror>`: springy pop-up entrance/exit, idle breathing, random blinks (eyelids drawn over the eye ellipses), beak opens with the voice envelope.
- 2.5D limits: one pose, eyes always forward, no walking or hand gestures. New poses need new art (same character, same outfit) re-cut with rembg and re-measured (eye/beak/neck coordinates live in `Owl.tsx` and `owl_rig.py`).

## Voice
- Kokoro `am_puck`, speed 1.05 — keep it for every video. Narrator stays `am_michael`.
- `tools/voice.py` writes a per-frame mouth envelope (`env`) for every `speaker: "owl"` line; `tools/owl_voice.py` makes one-off owl lines (tests, skits).

## Placement (automatic in `ZackShort.tsx` → `OwlOnLine`)
- `owlHook`: presenter, waist-up, `height 1750, x 150, bottom -720`; background blurred, unblurs as he leaves.
- Any other owl line: corner explainer, `height 1250, x 500, bottom -560`; captions lift to 60% so they sit above him. Make sure the scene's subject is in the upper/centre frame so he doesn't cover it.

## Motion rule (Arivu's feedback, 2 Dec 2026)
Keep the head calm: slow sway (~1.2°) and a soft nod from the **smoothed** voice level (~0.3 s window). Never drive the head from frame-to-frame envelope changes or fast sines — that read as head-shaking. The beak does the talking.
