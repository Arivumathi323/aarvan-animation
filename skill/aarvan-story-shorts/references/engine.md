# Scene engine

Files: `src/engine/World.tsx`, `src/engine/assets.ts`, `src/models/*`, `src/lib.ts`, example scenes in `src/scenes/round-windows.tsx`.

## Building blocks
| Block | Use |
|---|---|
| `<Cam pos look fov roll>` (`models/Env`) | sets the camera every frame; animate `pos`/`look` with `lerp3(a, b, ramp(t, 0, dur))` |
| `<HDRI file rotY env bg blur ground>` | Poly Haven HDRI as light + background. `ground={{height, radius}}` projects the floor (interiors). `bg`/`env` < 1 to tame bright skies |
| `<FilmLook focus range bokeh bloom sat contrast>` | DOF (world units from camera — use `dist(camPos, target)`), bloom, ACES, grade, vignette, grain. Put it LAST in the scene |
| `<Ocean y t>` | reflective sea with moving waves |
| `<CloudLayer offset …>` | sprite clouds sliding along −x (`offset = t * speed`) to sell speed |
| `<Explosion t at scale>` | fireball + smoke + vapour; `t` = seconds since the blast |
| `CometReal`, `Shrapnel` (`models/CometReal`) | example of a real-looking vehicle: lathe hull in paint/metal bands, extruded wings, `split` 0..1 breakup |
| `SkinPanel`, `Crack` (`models/Panel`) | close-up surface with rivets/seams; jagged crack that grows with `progress` |
| `cue(line, start, 'word')` | seconds into the scene when that word is spoken |
| `ramp(t, a, b, ease)`, `lerp3`, `add3`, `shake(t, at, k, decay)`, `rng(seed)` | timing, motion, deterministic randomness (never `Math.random`) |

## Scene template
```tsx
const MyScene: React.FC<SceneProps> = ({ t, dur, line, start }) => {
  const hit = cue(line, start, 'crashed');           // event on the spoken word
  const p = ramp(t, 0, dur);                          // one slow move across the scene
  const base = lerp3([12, 4, 12], [8, 2.5, 8], p);
  return (
    <>
      <Cam pos={add3(base, shake(t, hit, 0.3))} look={[0, 0, 0]} fov={44} />
      <HDRI file="ph/<hdri>_4k.hdr" rotY={1.2} env={1} />
      <directionalLight position={[10, 18, 8]} intensity={3} castShadow />   {/* match the HDRI sun; shadows need a real light */}
      {/* models … */}
      <FilmLook focus={dist(base)} range={8} bokeh={2.5} />
    </>
  );
};
export const mySlugScenes = { myScene: MyScene };   // then spread into SCENES in src/scenes/index.ts
```

## Look rules (why v2 stopped looking like a cartoon)
- Light from real HDRIs + one shadow-casting light matched to the HDRI sun.
- PBR materials: `MeshPhysicalMaterial` with sensible metalness/roughness/clearcoat; painted parts low metalness, bare metal ~0.9 metalness, glass dark with clearcoat.
- Real shapes: lathe/extrude/RoundedBox, bevels; no plain spheres or boxes standing in for objects at hero size.
- Camera optics every scene: depth of field on the subject, mild bloom, grain, vignette.
- Tame bright HDRIs (`bg`, `env` 0.3–0.6) when looking at the sun or through windows; dusk skies need `contrast`/`sat` up.
- Emissive "science" overlays (stress lines, arrows) use `toneMapped={false}` and colour × 2–4 so bloom makes them glow.
- Hard cuts between lines are fine (Zack style); keep one camera move per shot.
