import React, { useMemo } from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { FPS, Timing } from './lib';

// Zack-style captions, measured from the teardown (creator-teardowns/zackdfilms/look.md):
// ~3 words, one line, white, weight 700, no box/stroke, centre ~78% down, ~4% of frame height, no entrance.
type Chunk = { text: string; start: number; end: number };

const chunk = (timing: Timing): Chunk[] => {
  const out: Chunk[] = [];
  for (const line of timing.lines) {
    let cur: typeof line.words = [];
    const flush = () => {
      if (cur.length) out.push({ text: cur.map((w) => w.w).join(' ').replace(/[.,]$/, ''), start: cur[0].start, end: cur[cur.length - 1].end });
      cur = [];
    };
    line.words.forEach((w) => {
      cur.push(w);
      if (cur.length >= 3 || /[,.!?]$/.test(w.w)) flush();
    });
    flush();
  }
  // hold each chunk until the next one starts (short gaps only)
  return out.map((c, i) => ({ ...c, end: i + 1 < out.length && out[i + 1].start - c.end < 0.45 ? out[i + 1].start : c.end + 0.15 }));
};

export const Captions: React.FC<{ timing: Timing }> = ({ timing }) => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const chunks = useMemo(() => chunk(timing), [timing]);
  const c = chunks.find((x) => t >= x.start - 0.03 && t < x.end);
  if (!c) return null;
  // lift captions above the owl when he explains in the corner
  const cur = timing.lines.find((l) => t >= l.start - 0.05 && t <= l.end + 0.3);
  const top = cur && cur.speaker === 'owl' && cur.scene !== 'owlHook' ? '60%' : '78.2%';
  return (
    <AbsoluteFill style={{ justifyContent: 'flex-start', alignItems: 'center' }}>
      <div
        style={{
          position: 'absolute',
          top,
          transform: 'translateY(-50%)',
          width: '90%',
          textAlign: 'center',
          fontFamily: '"Helvetica Neue", Arial, sans-serif',
          fontWeight: 700,
          fontSize: 82,
          lineHeight: 1.1,
          color: '#ffffff',
          textShadow: '0 2px 10px rgba(0,0,0,0.55), 0 0 2px rgba(0,0,0,0.6)',
          whiteSpace: 'nowrap',
        }}
      >
        {c.text}
      </div>
    </AbsoluteFill>
  );
};
