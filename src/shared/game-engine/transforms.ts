import type { Point, Transform } from './types';

export const LIMITS = {
  minXY: 4,
  maxXY: 96,
  positionStep: 0.1,
  depthStep: 0.1,
  minDepth: 0,
  maxDepth: 100,
} as const;

export const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

export const wrapDegrees = (d: number): number => ((Math.round(d) % 360) + 360) % 360;

/** Rounds to a multiple of `step` as the nearest decimal, so the same number comes out on any machine. */
const snap = (v: number, step: number): number => {
  const per = Math.round(1 / step);
  return Math.round(v * per) / per;
};

/** Quantises a transform so client and server score exactly the same numbers. */
export const normalizeTransform = <T extends Transform>(t: T): T => ({
  ...t,
  x: clamp(snap(t.x, LIMITS.positionStep), LIMITS.minXY, LIMITS.maxXY),
  y: clamp(snap(t.y, LIMITS.positionStep), LIMITS.minXY, LIMITS.maxXY),
  depth: clamp(snap(t.depth, LIMITS.depthStep), LIMITS.minDepth, LIMITS.maxDepth),
  rotation: wrapDegrees(t.rotation),
  pitch: wrapDegrees(t.pitch),
  yaw: wrapDegrees(t.yaw),
});

export const flipPoint = (p: Point): Point => ({ x: -p.x, y: p.y });

export const rotatePoint = (p: Point, degrees: number): Point => {
  const a = (degrees * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return { x: p.x * c - p.y * s, y: p.x * s + p.y * c };
};

export const scalePoint = (p: Point, f: number): Point => ({ x: p.x * f, y: p.y * f });

export const translatePoint = (p: Point, by: Point): Point => ({ x: p.x + by.x, y: p.y + by.y });
