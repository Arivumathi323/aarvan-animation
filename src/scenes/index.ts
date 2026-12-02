import type React from 'react';
import type { SceneProps } from './types';
import { roundWindowsScenes } from './round-windows';

// Register every story's scenes here. Scene names must be unique across stories.
export type { SceneProps };
export const SCENES: Record<string, React.FC<SceneProps>> = {
  ...roundWindowsScenes,
};
