import type { Challenge } from '../../shared/api';
import { encodeMask } from '../../shared/game-engine/masks';
import { addDays, dayNumber, rotationIndex, shadowMask } from '../../shared/game-engine/puzzle';
import { SCORE_SIZE } from '../../shared/game-engine/rasterizer';
import type { Mask, ObjectId } from '../../shared/game-engine/types';
import { PUZZLES } from '../puzzles/catalog';
import type { Puzzle } from '../puzzles/types';

export const puzzleFor = (date: string): Puzzle => {
  const puzzle = PUZZLES[rotationIndex(date, PUZZLES.length)];
  if (!puzzle) throw new Error('The puzzle catalogue is empty');
  return puzzle;
};

export const targetMask = (puzzle: Puzzle, size = SCORE_SIZE): Mask =>
  shadowMask(puzzle.solution, size);

export const challengeId = (date: string): string => `${date}:${puzzleFor(date).id}`;

/** What the browser is allowed to know. The reference arrangement stays here. */
const describe = (p: Puzzle, id: string, date: string, number: number, ranked: boolean): Challenge => {
  return {
    challengeId: id,
    date,
    number,
    title: p.title,
    description: p.description,
    difficulty: p.difficulty,
    hint: p.hint,
    objects: [...p.objects].sort(),
    start: p.start.map((s) => ({ ...s })),
    target: encodeMask(targetMask(p)),
    targetArt: encodeMask(targetMask(p, SCORE_SIZE * 2)),
    ranked,
  };
};

export const publicChallenge = (date: string, ranked: boolean): Challenge =>
  describe(puzzleFor(date), challengeId(date), date, dayNumber(date), ranked);

export const PRACTICE_PREFIX = 'practice:';

/** The same easy puzzle every time: a safe place to learn the controls. Never ranked. */
export const practiceChallenge = (date: string): Challenge => {
  const p = PUZZLES.find((x) => x.difficulty === 'easy') ?? PUZZLES[0];
  if (!p) throw new Error('The puzzle catalogue is empty');
  return describe(p, `${PRACTICE_PREFIX}${p.id}`, date, 0, false);
};

export const practicePuzzle = (id: string): Puzzle | undefined =>
  id.startsWith(PRACTICE_PREFIX) ? PUZZLES.find((x) => `${PRACTICE_PREFIX}${x.id}` === id) : undefined;

export const tomorrowObjects = (date: string): ObjectId[] =>
  [...puzzleFor(addDays(date, 1)).objects].sort();
