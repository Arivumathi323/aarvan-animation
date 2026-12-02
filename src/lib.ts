// Shared helpers: easing, seeded randomness, word cue lookups.

export type Word = { w: string; start: number; end: number };
export type Sfx = { src: string; cue?: string; offset?: number; vol?: number; until?: string; dur?: number };
export type Line = { i: number; scene: string; text: string; start: number; end: number; words: Word[]; speaker?: 'owl' | 'narrator'; env?: number[] | null; sfx?: Sfx[]; render?: 'blender' };
export type Timing = { slug: string; duration: number; lines: Line[]; music?: { src: string; vol?: number } | null };

export const FPS = 30;

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeOut = (t: number) => 1 - Math.pow(1 - clamp(t), 3);
export const easeIn = (t: number) => Math.pow(clamp(t), 3);
/** 0 before a, 1 after b, eased in between */
export const ramp = (t: number, a: number, b: number, ease = easeInOut) => ease(clamp((t - a) / (b - a)));
export const lerp3 = (a: number[], b: number[], t: number): [number, number, number] => [
  lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t),
];

export const add3 = (a: number[], b: number[]): [number, number, number] => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

/** deterministic pseudo random (mulberry32) */
export const rng = (seed: number) => () => {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** seconds (relative to the scene start) when the first word starting with `prefix` is spoken */
export const cue = (line: Line, sceneStart: number, prefix: string, fallback = 0.5) => {
  const w = line.words.find((x) => x.w.toLowerCase().replace(/[^a-z']/g, '').startsWith(prefix.toLowerCase()));
  return w ? w.start - sceneStart : fallback * (line.end - sceneStart);
};

/** small deterministic camera shake that decays after `at` */
export const shake = (t: number, at: number, strength = 0.15, decay = 2.5): [number, number, number] => {
  if (t < at) return [0, 0, 0];
  const k = strength * Math.exp(-(t - at) * decay);
  return [Math.sin(t * 61) * k, Math.sin(t * 47 + 1) * k, Math.sin(t * 53 + 2) * k * 0.5];
};
