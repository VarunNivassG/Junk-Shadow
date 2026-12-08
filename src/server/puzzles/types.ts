import type { ObjectId, Placement } from '../../shared/game-engine/types';

export type Difficulty = 'easy' | 'medium' | 'hard';

export type Puzzle = {
  id: string;
  title: string;
  description: string;
  difficulty: Difficulty;
  hint: string;
  objects: readonly ObjectId[];
  start: readonly Placement[];
  solution: readonly Placement[];
};
