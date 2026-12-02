import React from 'react';
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { ThreeCanvas } from '@remotion/three';
import * as THREE from 'three';
import { Captions } from './Captions';
import { SCENES } from './scenes';
import { cue, FPS, Timing } from './lib';

export type ZackProps = { slug: string; timing: Timing | null };

const SceneHost: React.FC<{ name: string; line: Timing['lines'][number]; start: number; dur: number }> = ({ name, line, start, dur }) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const Scene = SCENES[name];
  return (
    <ThreeCanvas
      width={width}
      height={height}
      shadows
      gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05 }}
    >
      <Scene t={frame / FPS} dur={dur} line={line} start={start} />
    </ThreeCanvas>
  );
};

/** where each sound effect fires, from word cues in the timing */
const sfxPlan = (timing: Timing) => {
  const L = (s: string) => timing.lines.find((l) => l.scene === s)!;
  const abs = (s: string, w: string) => L(s).start + cue(L(s), L(s).start, w) - (L(s).i === 0 ? 0 : 0);
  return [
    { src: 'sfx/wind.wav', at: 0, vol: 0.35, dur: timing.lines[2].start },
    { src: 'sfx/boom.wav', at: abs('skyBreakup', 'tore') - 0.05, vol: 0.7 },
    { src: 'sfx/boom.wav', at: abs('secondComet', 'broke') - 0.05, vol: 0.6 },
    { src: 'sfx/pump.wav', at: abs('waterTank', 'pumped'), vol: 0.45, dur: L('waterTank').end - abs('waterTank', 'pumped') + 0.3 },
    { src: 'sfx/hum.wav', at: L('waterTank').start, vol: 0.25, dur: L('crackCorner').start - L('waterTank').start },
    { src: 'sfx/crack.wav', at: abs('crackCorner', 'split') - 0.03, vol: 0.8 },
    { src: 'sfx/crack.wav', at: abs('stressCorners', 'gave') - 0.03, vol: 0.6 },
    { src: 'sfx/cabin.wav', at: L('roundWindow').start, vol: 0.3 },
  ];
};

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
          </Sequence>
        );
      })}
      {/* soft vignette like a film lens */}
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.38) 100%)' }} />
      <Captions timing={timing} />
      <Audio src={staticFile(`${slug}/vo.wav`)} />
      <Audio src={staticFile('sfx/music.wav')} volume={0.16} />
      {sfxPlan(timing).map((s, i) => (
        <Sequence key={i} from={Math.max(0, Math.round(s.at * FPS))} durationInFrames={s.dur ? Math.round(s.dur * FPS) : undefined}>
          <Audio src={staticFile(s.src)} volume={s.vol} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
