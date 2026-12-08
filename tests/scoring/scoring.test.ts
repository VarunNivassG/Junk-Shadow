import { describe, expect, it } from 'vitest';
import { rect } from '../../src/shared/game-engine/geometry';
import { emptyMask, rasterize } from '../../src/shared/game-engine/rasterizer';
import { feedbackFor, matchPercent, starsFor } from '../../src/shared/game-engine/scoring';

const m = (...c: ReturnType<typeof rect>[]) => rasterize(c, 100);

describe('tolerant shadow match', () => {
  const target = m(rect(0, 0, 20, 10));
  it('scores an exact match 100', () => expect(matchPercent(m(rect(0, 0, 20, 10)), target)).toBe(100));
  it('scores a 98% imperfect match at 95%', () => {
    const target = emptyMask(100);
    const shadow = emptyMask(100);
    for (let i = 0; i < 100; i++) {
      const x = 2 + (i % 10) * 5;
      const y = 2 + Math.floor(i / 10) * 5;
      if (i < 99) target.data[y * 100 + x] = 1;
      if (i < 98 || i === 99) shadow.data[y * 100 + x] = 1;
    }
    expect(matchPercent(shadow, target)).toBe(95);
  });
  it('forgives edge-sized slivers but penalises imperfect matches', () => expect(matchPercent(m(rect(10, 0, 30, 10)), target)).toBe(37));
  it('scores no overlap 0', () => expect(matchPercent(m(rect(50, 50, 60, 60)), target)).toBe(0));
  it('penalises extra shadow', () => expect(matchPercent(m(rect(0, 0, 20, 10), rect(40, 0, 60, 10)), target)).toBe(47));
  it('is safe with empty masks', () => {
    expect(matchPercent(emptyMask(100), emptyMask(100))).toBe(0);
    expect(matchPercent(emptyMask(100), target)).toBe(0);
  });
  it('rejects mismatched sizes', () => expect(() => matchPercent(emptyMask(64), target)).toThrow());
  it('labels every band', () => {
    expect([0, 30, 60, 80, 95].map(feedbackFor)).toEqual(['Keep experimenting.', 'You’re onto something.', 'That’s taking shape!', 'Brilliant match!', 'Shadow master!']);
    expect([29, 30, 60, 80].map(starsFor)).toEqual([0, 1, 2, 3]);
  });
});
