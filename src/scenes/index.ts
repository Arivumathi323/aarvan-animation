import type React from 'react';
import type { SceneProps } from './types';
import { roundWindowsScenes } from './round-windows';
import { molassesFloodScenes } from './molasses-flood';

// Register every story's scenes here, keyed by the story slug. Each story has its own scene
// names (so every story can have its own `owlHook`), looked up with sceneFor(slug, name).
export type { SceneProps };
export const STORY_SCENES: Record<string, Record<string, React.FC<SceneProps>>> = {
  'round-windows': roundWindowsScenes,
  'molasses-flood': molassesFloodScenes,
  'blender-demo': roundWindowsScenes, // round-windows with its skyBreakup swapped for the Blender hero shot
};
export const sceneFor = (slug: string, name: string) => {
  const s = STORY_SCENES[slug]?.[name];
  if (!s) throw new Error(`no scene "${name}" registered for story "${slug}" (src/scenes/index.ts)`);
  return s;
};
