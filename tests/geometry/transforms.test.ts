import { describe, expect, it } from 'vitest';
import { annulus, capsule, pointInComponent, pt, rect } from '../../src/shared/game-engine/geometry';
import { flipPoint, normalizeTransform, rotatePoint, scalePoint, translatePoint } from '../../src/shared/game-engine/transforms';

describe('geometry and transforms', () => {
  it('translates', () => expect(translatePoint(pt(1, 2), pt(3, -4))).toEqual({ x: 4, y: -2 }));
  it('rotates clockwise on a y-down wall', () => {
    const p = rotatePoint(pt(1, 0), 90);
    expect(p.x).toBeCloseTo(0);
    expect(p.y).toBeCloseTo(1);
  });
  it('flips horizontally', () => expect(flipPoint(pt(3, 2))).toEqual({ x: -3, y: 2 }));
  it('scales', () => expect(scalePoint(pt(3, 2), 2)).toEqual({ x: 6, y: 4 }));
  it('clips transforms to the limits and quantises them', () => {
    expect(normalizeTransform({ x: -50, y: 500, rotation: -90, pitch: 361, yaw: -1, depth: 140.6 }))
      .toEqual({ x: 4, y: 96, rotation: 270, pitch: 1, yaw: 359, depth: 100 });
    expect(normalizeTransform({ x: 10.26, y: 10.2, rotation: 359.6, pitch: 0.4, yaw: 180, depth: -3 }))
      .toEqual({ x: 10.3, y: 10.2, rotation: 0, pitch: 0, yaw: 180, depth: 0 });
    expect(normalizeTransform({ x: 20, y: 20, rotation: 0, pitch: 0, yaw: 0, depth: 33.349 }).depth).toBe(33.3);
  });
  it('treats ring holes as empty', () => {
    const ring = annulus(0, 0, 5, 5, 2, 2);
    expect(pointInComponent(pt(0, 0), ring)).toBe(false);
    expect(pointInComponent(pt(3.5, 0), ring)).toBe(true);
    expect(pointInComponent(pt(6, 0), ring)).toBe(false);
  });
  it('builds capsules and rectangles', () => {
    expect(pointInComponent(pt(5, 0), capsule(0, 0, 10, 0, 2))).toBe(true);
    expect(pointInComponent(pt(5, 2), capsule(0, 0, 10, 0, 2))).toBe(false);
    expect(pointInComponent(pt(1, 1), rect(0, 0, 2, 2))).toBe(true);
  });
});
