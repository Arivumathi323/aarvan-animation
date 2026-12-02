import React from 'react';
import { AbsoluteFill, Audio, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { OwlHost, OwlLine } from './characters/Owl';
import { FPS } from './lib';

// Rig test: the owl pops up over the cinematic v2 video and delivers the hook.
export type OwlTestProps = { slug: string; line: OwlLine | null };
const LEAD = 12; // frames before he talks

const OwlCaption: React.FC<{ line: OwlLine }> = ({ line }) => {
  const t = (useCurrentFrame() - LEAD) / FPS;
  const chunks: { text: string; start: number; end: number }[] = [];
  for (let i = 0; i < line.words.length; i += 3) {
    const ws = line.words.slice(i, i + 3);
    chunks.push({ text: ws.map((w) => w.w).join(' '), start: ws[0].start, end: ws[ws.length - 1].end });
  }
  const c = chunks.find((x, i) => t >= x.start && t < (chunks[i + 1]?.start ?? x.end + 0.3));
  if (!c) return null;
  return (
    <div style={{ position: 'absolute', top: '78.2%', width: '100%', textAlign: 'center', transform: 'translateY(-50%)',
      fontFamily: '"Helvetica Neue", Arial, sans-serif', fontWeight: 700, fontSize: 82, color: '#fff',
      textShadow: '0 2px 10px rgba(0,0,0,0.55), 0 0 2px rgba(0,0,0,0.6)' }}>{c.text}</div>
  );
};

export const OwlTest: React.FC<OwlTestProps> = ({ slug, line }) => {
  const frame = useCurrentFrame();
  if (!line) return null;
  const end = LEAD + Math.round(line.duration * FPS);
  return (
    <AbsoluteFill style={{ backgroundColor: '#000' }}>
      <OffthreadVideo src={staticFile('test/round-windows-v2.mp4')} muted style={{ filter: `blur(${frame < end ? 6 : 0}px) brightness(0.8)` }} />
      <OwlHost line={line} talkFrom={LEAD} height={1750} x={150} bottom={-720} enterAt={0} exitAt={end + 4} />
      <OwlCaption line={line} />
      <Sequence from={LEAD}><Audio src={staticFile(`${slug}/owl-hook.wav`)} /></Sequence>
    </AbsoluteFill>
  );
};
