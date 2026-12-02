import React from 'react';
import { Composition, staticFile } from 'remotion';
import { ZackShort, ZackProps } from './ZackShort';
import { OwlTest, OwlTestProps } from './OwlTest';
import { FPS, Timing } from './lib';

export const Root: React.FC = () => (
  <>
    <Composition
      id="ZackShort"
      component={ZackShort}
      width={1080}
      height={1920}
      fps={FPS}
      durationInFrames={FPS * 40}
      defaultProps={{ slug: 'round-windows', timing: null } as ZackProps}
      calculateMetadata={async ({ props }) => {
        const timing: Timing = await (await fetch(staticFile(`${props.slug}/timing.json`))).json();
        return { durationInFrames: Math.ceil(timing.duration * FPS), props: { ...props, timing } };
      }}
    />
    <Composition
      id="OwlTest"
      component={OwlTest}
      width={1080}
      height={1920}
      fps={FPS}
      durationInFrames={FPS * 7}
      defaultProps={{ slug: 'round-windows', line: null } as OwlTestProps}
      calculateMetadata={async ({ props }) => {
        const line = await (await fetch(staticFile(`${props.slug}/owl-hook.json`))).json();
        return { durationInFrames: 12 + Math.ceil(line.duration * FPS) + 30, props: { ...props, line } };
      }}
    />
  </>
);
