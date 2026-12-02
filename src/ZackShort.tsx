import React from 'react';
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { ThreeCanvas } from '@remotion/three';
import * as THREE from 'three';
import { Captions } from './Captions';
import { SCENES } from './scenes';
import { cue, FPS, Timing } from './lib';
import { usePreload } from './engine/assets';
import { OwlHost } from './characters/Owl';

export type ZackProps = { slug: string; timing: Timing | null };

const SceneHost: React.FC<{ name: string; line: Timing['lines'][number]; start: number; dur: number }> = ({ name, line, start, dur }) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const Scene = SCENES[name];
  const ready = usePreload();
  if (!ready) return null;
  const hookBlur = name === 'owlHook' ? 7 * Math.min(1, Math.max(0, (dur - 0.15 - frame / FPS) / 0.45)) : 0;
  return (
    <AbsoluteFill style={{ filter: hookBlur > 0.05 ? `blur(${hookBlur}px) brightness(0.85)` : undefined }}>
    <ThreeCanvas
      width={width}
      height={height}
      shadows
      flat
      gl={{ antialias: false, toneMapping: THREE.NoToneMapping, powerPreference: 'high-performance' }}
    >
      <Scene t={frame / FPS} dur={dur} line={line} start={start} />
    </ThreeCanvas>
    </AbsoluteFill>
  );
};

/** the owl host on screen for his own lines: big presenter for the hook, smaller corner explainer later */
const OwlOnLine: React.FC<{ line: Timing['lines'][number]; start: number; len: number }> = ({ line, start, len }) => {
  if (!line.env) return null;
  const talkFrom = Math.round((line.start - start) * FPS);
  const hook = line.scene === 'owlHook';
  return hook
    ? <OwlHost line={{ duration: 0, fps: FPS, env: line.env, words: [] }} talkFrom={talkFrom} height={1750} x={150} bottom={-720} enterAt={0} exitAt={len - 9} seed={1} />
    : <OwlHost line={{ duration: 0, fps: FPS, env: line.env, words: [] }} talkFrom={talkFrom} height={1250} x={500} bottom={-560} enterAt={0} exitAt={len - 9} seed={2} />;
};

/** sound effects come from story.json: each line's "sfx": [{src, cue?, offset?, vol?, until?, dur?}]
 *  cue = first word that starts with it (else the scene start); until = a scene name or "end" (this line's end + 0.3 s) */
const sfxPlan = (timing: Timing) =>
  timing.lines.flatMap((l, i) =>
    (l.sfx ?? []).map((s) => {
      const sceneStart = i === 0 ? 0 : l.start;
      const at = (s.cue ? l.start + cue(l, l.start, s.cue) : sceneStart) + (s.offset ?? 0);
      const untilT = s.until === 'end' ? l.end + 0.3 : s.until ? timing.lines.find((x) => x.scene === s.until)?.start : undefined;
      return { src: `sfx/${s.src}.wav`, at, vol: s.vol ?? 0.5, dur: untilT !== undefined ? untilT - at : s.dur };
    }),
  );

export const ZackShort: React.FC<ZackProps> = ({ slug, timing }) => {
  if (!timing) return null;
  const lines = timing.lines;
  const total = Math.ceil(timing.duration * FPS);
  return (
    <AbsoluteFill style={{ backgroundColor: '#000' }}>
      {lines.map((line, i) => {
        const start = i === 0 ? 0 : line.start;
        const end = i + 1 < lines.length ? lines[i + 1].start : timing.duration;
        const from = Math.round(start * FPS);
        const len = Math.round(end * FPS) - from;
        return (
          <Sequence key={i} from={from} durationInFrames={i + 1 < lines.length ? len : total - from} name={line.scene}>
            <SceneHost name={line.scene} line={line} start={start} dur={end - start} />
            {line.speaker === 'owl' && <OwlOnLine line={line} start={start} len={len} />}
          </Sequence>
        );
      })}
      <Captions timing={timing} />
      <Audio src={staticFile(`${slug}/vo.wav`)} />
      {timing.music && <Audio src={staticFile(`sfx/${timing.music.src}.wav`)} volume={timing.music.vol ?? 0.16} />}
      {sfxPlan(timing).map((s, i) => (
        <Sequence key={i} from={Math.max(0, Math.round(s.at * FPS))} durationInFrames={s.dur ? Math.round(s.dur * FPS) : undefined}>
          <Audio src={staticFile(s.src)} volume={s.vol} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
