import { OBJECTS } from '../../shared/game-engine/objects';
import { countPixels } from '../../shared/game-engine/masks';
import { projectObject } from '../../shared/game-engine/projection';
import { hasExactly, scorePlacements, shadowMask } from '../../shared/game-engine/puzzle';
import { parsePlacement } from '../../shared/validation';
import type { Puzzle } from './types';

export type Report = {
  id: string; referenceScore: number; startScore: number; targetPixels: number; problems: string[];
};

export const validatePuzzle = (p: Puzzle): Report => {
  const problems: string[] = [];
  if (p.objects.length !== 5 || new Set(p.objects).size !== 5) problems.push('needs five different objects');
  for (const id of p.objects) if (!(id in OBJECTS)) problems.push(`unknown object ${id}`);
  for (const [name, list] of [['start', p.start], ['solution', p.solution]] as const) {
    if (!hasExactly(list, p.objects)) problems.push(`${name} does not place exactly the five objects`);
    for (const s of list) if (!parsePlacement(s)) problems.push(`${name}: ${s.id} is outside the limits`);
  }
  if (!p.title || !p.description || !p.hint) problems.push('missing text');

  const target = shadowMask(p.solution);
  const targetPixels = countPixels(target);
  const referenceScore = scorePlacements(p.solution, target);
  const startScore = scorePlacements(p.start, target);
  if (targetPixels < 1500) problems.push('target is empty or too small');
  if (referenceScore !== 100) problems.push(`reference scores ${referenceScore}, expected 100`);
  if (startScore > 35) problems.push(`starting layout already scores ${startScore}`);
  const offWall = p.solution.some((s) =>
    projectObject(OBJECTS[s.id], s).some((c) => c.some((r) => r.some((q) => q.x < 0 || q.x > 100 || q.y < 0 || q.y > 100))));
  if (offWall) problems.push('solution shadow leaves the wall');
  // Every scrap must matter: removing any one has to lower the score.
  for (const s of p.solution) {
    if (scorePlacements(p.solution.filter((o) => o !== s), target) > 96) problems.push(`${s.id} barely contributes`);
  }
  return { id: p.id, referenceScore, startScore, targetPixels, problems };
};

export const validateCatalog = (puzzles: readonly Puzzle[]): Report[] => {
  const reports = puzzles.map(validatePuzzle);
  reports.forEach((r, i) => {
    if (puzzles.findIndex((p) => p.id === r.id) !== i) r.problems.push('duplicate id');
  });
  return reports;
};
