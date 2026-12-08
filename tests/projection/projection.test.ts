import { describe, expect, it } from 'vitest';
import { OBJECTS } from '../../src/shared/game-engine/objects';
import { centerOf, LIGHT, magnification, objectPosition, orient, projectFromLight, projectObject, projectVertex } from '../../src/shared/game-engine/projection';
import type { Transform } from '../../src/shared/game-engine/types';

const at = (patch: Partial<Transform> = {}): Transform => ({ x: 50, y: 40, rotation: 0, pitch: 0, yaw: 0, depth: 50, ...patch });
const extent = (t: Transform, axis: 'x' | 'y', id: keyof typeof OBJECTS = 'comb') => {
  const v = projectObject(OBJECTS[id], t).flatMap((c) => c.flatMap((r) => r.map((p) => p[axis])));
  return Math.max(...v) - Math.min(...v);
};
const width = (t: Transform) => extent(t, 'x');

describe('point-light projection', () => {
  it('is bounded between 1.1 and 2', () => {
    expect(magnification(0)).toBeCloseTo(1.1);
    expect(magnification(100)).toBeCloseTo(2);
    expect(magnification(-10)).toBeCloseTo(1.1);
    expect(magnification(Number.NaN)).toBeCloseTo(1.1);
  });
  it('follows light + k (object - light)', () => {
    expect(projectFromLight({ x: 60, y: 68 }, 2)).toEqual({ x: 70, y: 58 });
  });
  it('makes shadows larger nearer the lamp, in proportion to k', () => {
    expect(width(at({ depth: 100 }))).toBeGreaterThan(width(at({ depth: 0 })));
    const ratio = width(at({ depth: 100 })) / width(at({ depth: 0 }));
    expect(ratio).toBeGreaterThan(1.6);
    expect(ratio).toBeLessThan(2.1);
  });
  it('lands the anchor where the transform says', () => {
    const p = projectVertex({ x: 0, y: 0, z: 0 }, at({ x: 20, y: 30, depth: 77 }));
    expect(p.x).toBeCloseTo(20, 2);
    expect(p.y).toBeCloseTo(30, 2);
  });
  it('moves the object along its light ray when depth changes', () => {
    const far = objectPosition(at({ x: 80, y: 20, depth: 0 }));
    const near = objectPosition(at({ x: 80, y: 20, depth: 100 }));
    const slope = (p: { x: number; y: number }) => (p.y - LIGHT.y) / (p.x - LIGHT.x);
    expect(slope(far)).toBeCloseTo(slope(near));
    expect(Math.abs(near.x - LIGHT.x)).toBeLessThan(Math.abs(far.x - LIGHT.x));
  });
  it('mirrors the shadow when turned to its back (yaw 180)', () => {
    const a = projectVertex({ x: 5, y: 0, z: 0 }, at());
    const b = projectVertex({ x: 5, y: 0, z: 0 }, at({ yaw: 180 }));
    expect(a.x - 50).toBeCloseTo(50 - b.x, 2);
  });
  it('puts the centre of a piece at the height its depth implies', () => {
    expect(centerOf(at({ depth: 0 })).z).toBeCloseTo(10, 5);
    expect(centerOf(at({ depth: 100 })).z).toBeCloseTo(55, 5);
  });
  it('rotates about each axis', () => {
    const v = { x: 1, y: 0, z: 0 };
    const roll = orient(v, { rotation: 90, pitch: 0, yaw: 0 });
    expect([roll.x, roll.y, roll.z].map((n) => Math.round(n * 1000) / 1000)).toEqual([0, 1, 0]);
    const yaw = orient(v, { rotation: 0, pitch: 0, yaw: 90 });
    expect([yaw.x, yaw.y, yaw.z].map((n) => Math.round(n * 1000) / 1000)).toEqual([0, 0, -1]);
    const pitch = orient({ x: 0, y: 1, z: 0 }, { rotation: 0, pitch: 90, yaw: 0 });
    expect([pitch.x, pitch.y, pitch.z].map((n) => Math.round(n * 1000) / 1000)).toEqual([0, 0, 1]);
  });
  it('really is 3D: turning a piece edge-on changes its shadow', () => {
    const flat = extent(at(), 'x', 'mug');
    const edgeOn = extent(at({ yaw: 90 }), 'x', 'mug');
    expect(edgeOn).toBeLessThan(flat * 0.6);
    const tipped = extent(at({ pitch: 80 }), 'y', 'mug');
    expect(tipped).toBeLessThan(extent(at(), 'y', 'mug') * 0.8);
  });
  it('gives solids a shadow even when seen edge-on (thickness)', () => {
    expect(extent(at({ yaw: 90 }), 'x', 'boot')).toBeGreaterThan(2);
  });
  it('builds a front face, a back face and side walls for every outline', () => {
    const parts = projectObject(OBJECTS.fork, at());
    const outlineEdges = OBJECTS.fork.components.reduce((n, c) => n + c.reduce((m, r) => m + r.length, 0), 0);
    expect(parts.length).toBe(outlineEdges + OBJECTS.fork.components.length * 2);
  });
});
