import type { Line } from '../lib';

/** every scene gets: t = seconds since its line's scene started, dur = scene length, the line (words for cues), start = scene start (s) */
export type SceneProps = { t: number; dur: number; line: Line; start: number };
