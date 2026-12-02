// Quality check: bundle once, render start/middle/end stills of every scene + a contact sheet.
// usage: node tools/stills.mjs <slug> [extraSec,...]
import path from 'node:path';
import fs from 'node:fs';
import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';

const slug = process.argv[2] || 'round-windows';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '..');
const timing = JSON.parse(fs.readFileSync(path.join(root, 'public', slug, 'timing.json'), 'utf8'));
const outDir = path.join(root, 'out', slug, 'stills');
fs.mkdirSync(outDir, { recursive: true });

const times = [];
timing.lines.forEach((l, i) => {
  const s = i === 0 ? 0 : l.start;
  const e = i + 1 < timing.lines.length ? timing.lines[i + 1].start : timing.duration;
  times.push([`s${i + 1}a`, s + 0.2], [`s${i + 1}b`, (s + e) / 2], [`s${i + 1}c`, e - 0.25]);
});
(process.argv[3] || '').split(',').filter(Boolean).forEach((x) => times.push([`x${x}`, Number(x)]));

const serveUrl = await bundle({ entryPoint: path.join(root, 'src/index.ts'), publicDir: path.join(root, 'public') });
const inputProps = { slug };
const composition = await selectComposition({ serveUrl, id: 'ZackShort', inputProps, chromiumOptions: { gl: 'angle' } });
for (const [name, sec] of times) {
  const frame = Math.min(composition.durationInFrames - 1, Math.round(sec * 30));
  await renderStill({ serveUrl, composition, inputProps, frame, output: path.join(outDir, `${name}.png`), chromiumOptions: { gl: 'angle' }, scale: 0.5 });
  console.log(`${name} @ ${sec.toFixed(2)}s`);
}
console.log('->', outDir);
