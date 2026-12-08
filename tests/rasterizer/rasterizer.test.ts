import { describe, expect, it } from 'vitest';
import { annulus, poly, rect } from '../../src/shared/game-engine/geometry';
import { countPixels, decodeMask, encodeMask } from '../../src/shared/game-engine/masks';
import { rasterize } from '../../src/shared/game-engine/rasterizer';

// At size 100 one pixel is one wall unit.
const px = (...c: Parameters<typeof rasterize>[0] extends Iterable<infer T> ? T[] : never) => countPixels(rasterize(c, 100));

describe('rasterizer', () => {
  it('fills a single polygon exactly', () => expect(px(rect(10, 10, 20, 30))).toBe(200));
  it('combines separate polygons', () => expect(px(rect(0, 0, 10, 10), rect(50, 50, 60, 60))).toBe(200));
  it('counts overlaps once', () => expect(px(rect(0, 0, 10, 10), rect(5, 0, 15, 10))).toBe(150));
  it('leaves holes empty', () => {
    expect(px(annulus(50, 50, 20, 20, 10, 10))).toBeLessThan(px(annulus(50, 50, 20, 20, 0, 0)) - 250);
  });
  it('ignores polygons completely outside', () => expect(px(rect(200, 200, 220, 220), rect(-40, -40, -10, -10))).toBe(0));
  it('clips polygons crossing the boundary', () => expect(px(rect(-10, -10, 10, 10))).toBe(100));
  it('survives degenerate and invalid geometry', () => {
    expect(px(poly([0, 0], [10, 10]), poly([5, 5], [5, 5], [5, 5]), poly([0, 0], [20, 20], [40, 40]))).toBe(0);
    expect(px(poly([Number.NaN, 0], [10, 0], [10, 10]), poly([0, 0], [Infinity, 0], [10, 10]))).toBe(0);
  });
  it('is deterministic and round-trips through encoding', () => {
    const a = rasterize([annulus(40, 60, 22, 13, 8, 5)]);
    expect(rasterize([annulus(40, 60, 22, 13, 8, 5)]).data).toEqual(a.data);
    expect(decodeMask(encodeMask(a), a.size).data).toEqual(a.data);
    expect(() => decodeMask('AAAA', 128)).toThrow();
  });
});
