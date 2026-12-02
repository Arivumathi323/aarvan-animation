import React, { useMemo } from 'react';
import { spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { clamp, rng } from '../lib';

// 2.5D owl host rig. Layers baked by tools/owl_rig.py (public/owl/*), all in the same 1182x1330 canvas.
// Coordinates below match public/owl/rig.json.
const CROP = { x: 280, y: 0, w: 620, h: 1310 };
const NECK = { x: 545, y: 345 };
const EYES = [
  { cx: 476, cy: 215, rx: 37, ry: 34 },
  { cx: 610, cy: 191, rx: 39, ry: 34 },
];
const HINGE = { x: 512, y: 258 };

export type OwlLine = { duration: number; fps: number; env: number[]; words: { w: string; start: number; end: number }[] };

export const OwlHost: React.FC<{
  line?: OwlLine | null;         // voice envelope (frame 0 = start of this Sequence)
  talkFrom?: number;             // frame the voice starts inside the Sequence
  height?: number;               // on-screen height in px
  x?: number;                    // left edge in px
  bottom?: number;               // px above the bottom of the frame
  mirror?: boolean;
  enterAt?: number;              // frame
  exitAt?: number | null;        // frame (null = stays)
  seed?: number;
}> = ({ line, talkFrom = 0, height = 900, x = 40, bottom = 0, mirror = false, enterAt = 0, exitAt = null, seed = 1 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  // ---- entrance / exit: springy pop up from below ----
  const inS = spring({ frame: frame - enterAt, fps, config: { damping: 11, stiffness: 120, mass: 0.8 } });
  const outS = exitAt === null ? 0 : spring({ frame: frame - exitAt, fps, config: { damping: 16, stiffness: 140 } });
  const slide = (1 - inS) * 1.05 + outS * 1.1; // in units of height

  // ---- talking ----
  const lf = frame - talkFrom;
  const env = line && lf >= 0 && lf < line.env.length ? line.env[lf] : 0;
  const open = clamp(env * 1.15);
  const talking = line ? clamp((lf + 6) / 8) * clamp((line.env.length - lf + 6) / 10) : 0;

  // ---- idle life ----
  const breathe = 1 + 0.009 * Math.sin(t * 2.1 + seed);
  // calm head: slow sway + a soft nod that follows the smoothed voice level (no per-syllable jitter)
  let smooth = 0;
  if (line) {
    let n = 0;
    for (let k = lf - 8; k <= lf + 2; k++) if (k >= 0 && k < line.env.length) { smooth += line.env[k]; n++; }
    smooth = n ? smooth / 11 : 0;
  }
  const tilt = 1.2 * Math.sin(t * 0.6 + seed) + 1.0 * smooth * talking;
  const nod = -3 * smooth * talking;
  const blinks = useMemo(() => {
    const r = rng(seed * 101);
    const out: number[] = [];
    for (let s = 0.6 + r() * 1.2; s < 120; s += 2.4 + r() * 2.6) out.push(s);
    return out;
  }, [seed]);
  const b = blinks.reduce((acc, s) => {
    const d = t - s;
    return d >= 0 && d < 0.16 ? Math.max(acc, Math.sin((d / 0.16) * Math.PI)) : acc;
  }, 0);

  const scale = height / CROP.h;
  const owl = (p: string) => staticFile(`owl/${p}`);
  return (
    <div style={{
      position: 'absolute', left: x, bottom: bottom - slide * height, width: CROP.w * scale, height,
      transform: mirror ? 'scaleX(-1)' : undefined,
      filter: 'drop-shadow(0 18px 28px rgba(0,0,0,0.55)) drop-shadow(0 0 2px rgba(0,0,0,0.4))',
    }}>
      <svg viewBox={`${CROP.x} ${CROP.y} ${CROP.w} ${CROP.h}`} width="100%" height="100%" style={{ overflow: 'visible' }}>
        <defs>
          {EYES.map((e, i) => (
            <clipPath id={`owl-eye-${seed}-${i}`} key={i}><ellipse cx={e.cx} cy={e.cy} rx={e.rx} ry={e.ry} /></clipPath>
          ))}
          <linearGradient id={`owl-lid-${seed}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#c99b74" /><stop offset="0.7" stopColor="#efe2d3" /><stop offset="1" stopColor="#e6d3bf" />
          </linearGradient>
        </defs>
        <g transform={`translate(0 ${(1 - breathe) * 1310}) scale(1 ${breathe})`} style={{ transformOrigin: '590px 1310px' }}>
          <image href={owl('body.png')} x={0} y={0} width={1182} height={1330} />
          <g transform={`rotate(${tilt} ${NECK.x} ${NECK.y}) translate(0 ${nod})`}>
            <image href={owl('head.png')} x={0} y={0} width={1182} height={1330} />
            <g transform={`rotate(${open * 9} ${HINGE.x} ${HINGE.y}) translate(0 ${open * 9})`}>
              <image href={owl('beak_lower.png')} x={0} y={0} width={1182} height={1330} />
            </g>
            {EYES.map((e, i) => {
              const h = (2 * e.ry + 4) * b;
              return (
                <g key={i} clipPath={`url(#owl-eye-${seed}-${i})`}>
                  <rect x={e.cx - e.rx - 2} y={e.cy - e.ry - 2} width={2 * e.rx + 4} height={h} fill={`url(#owl-lid-${seed})`} />
                  {b > 0.05 && <rect x={e.cx - e.rx - 2} y={e.cy - e.ry - 2 + h - 3} width={2 * e.rx + 4} height={4} fill="#2a1a12" />}
                </g>
              );
            })}
          </g>
        </g>
      </svg>
    </div>
  );
};
