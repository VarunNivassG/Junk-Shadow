import { describe, expect, it } from 'vitest';
import { PUZZLES } from '../../src/server/puzzles/catalog';
import { validateCatalog } from '../../src/server/puzzles/validate';
import { challengeId, publicChallenge, puzzleFor, targetMask } from '../../src/server/services/challenge';
import { decodeMask } from '../../src/shared/game-engine/masks';
import { OBJECT_IDS } from '../../src/shared/game-engine/objects';
import { addDays, isDate, scorePlacements, utcDate } from '../../src/shared/game-engine/puzzle';

describe('daily puzzles', () => {
  it('ships at least ten', () => expect(PUZZLES.length).toBeGreaterThanOrEqual(10));
  it.each(validateCatalog(PUZZLES))('$id is solvable and well formed', (report) => {
    expect(report.problems).toEqual([]);
    expect(report.referenceScore).toBe(100);
  });
  it('uses all twelve scraps somewhere', () => expect(new Set(PUZZLES.flatMap((p) => p.objects)).size).toBe(OBJECT_IDS.length));
  it('sends a target that scores the reference at 100, without the solution', () => {
    const c = publicChallenge('2026-12-08', true);
    expect(scorePlacements(puzzleFor('2026-12-08').solution, decodeMask(c.target, 128))).toBe(100);
    expect(JSON.stringify(c)).not.toContain('solution');
    expect(c.start).not.toEqual(puzzleFor('2026-12-08').solution);
  });
  it('rotates deterministically and holds for a whole UTC day', () => {
    const early = utcDate(Date.parse('2026-12-08T00:00:00Z'));
    const late = utcDate(Date.parse('2026-12-08T23:59:59Z'));
    expect(challengeId(early)).toBe(challengeId(late));
    expect(challengeId(addDays(early, 1))).not.toBe(challengeId(early));
    expect(puzzleFor(addDays(early, PUZZLES.length)).id).toBe(puzzleFor(early).id);
    expect(puzzleFor('2026-12-01')).toBeDefined();
    expect(targetMask(puzzleFor(early)).data).toEqual(targetMask(puzzleFor(late)).data);
  });
  it('validates dates', () => {
    expect(isDate('2026-12-31')).toBe(true);
    expect(isDate('2026-02-30')).toBe(false);
    expect(isDate('tomorrow')).toBe(false);
  });
});
