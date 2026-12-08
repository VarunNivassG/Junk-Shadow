import type { Mask } from './types';

/** Intersection over union, 0..1. Two empty masks, or an empty side, score 0. */
export const iou = (shadow: Mask, target: Mask): number => {
  if (shadow.size !== target.size) throw new Error('Masks differ in size');
  let both = 0;
  let either = 0;
  for (let i = 0; i < shadow.data.length; i++) {
    const s = shadow.data[i] ?? 0;
    const t = target.data[i] ?? 0;
    both += s & t;
    either += s | t;
  }
  return either === 0 ? 0 : both / either;
};

/** How far (in mask cells, of 128 across the wall) a shadow edge may miss before it counts against the player. */
export const EDGE_TOLERANCE = 1;

const grow = (mask: Mask, r: number): Uint8Array => {
  const n = mask.size;
  const across = new Uint8Array(n * n);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      let on = 0;
      for (let k = Math.max(0, x - r); k <= Math.min(n - 1, x + r) && !on; k++) on = mask.data[y * n + k] ?? 0;
      across[y * n + x] = on;
    }
  }
  const out = new Uint8Array(n * n);
  for (let x = 0; x < n; x++) {
    for (let y = 0; y < n; y++) {
      let on = 0;
      for (let k = Math.max(0, y - r); k <= Math.min(n - 1, y + r) && !on; k++) on = across[k * n + x] ?? 0;
      out[y * n + x] = on;
    }
  }
  return out;
};

/**
 * Like intersection over union, but a miss that lies within a hair of the other shape's edge is forgiven,
 * so a shadow that visibly overlaps the shape is not marked down for sub-pixel slivers around its outline.
 * Identical shapes still score 100 and a shadow far from the shape still scores near 0.
 */
export const tolerantMatch = (shadow: Mask, target: Mask, r = EDGE_TOLERANCE): number => {
  if (shadow.size !== target.size) throw new Error('Masks differ in size');
  const nearTarget = grow(target, r);
  const nearShadow = grow(shadow, r);
  let wrong = 0;
  let either = 0;
  for (let i = 0; i < shadow.data.length; i++) {
    const s = shadow.data[i] ?? 0;
    const t = target.data[i] ?? 0;
    either += s | t;
    if ((s && !nearTarget[i]) || (t && !nearShadow[i])) wrong++;
  }
  return either === 0 ? 0 : Math.max(0, 1 - wrong / either);
};

const IMPERFECT_MATCH_PENALTY = 3;

export const matchPercent = (shadow: Mask, target: Mask): number => {
  const score = tolerantMatch(shadow, target);
  return score === 1 ? 100 : Math.max(0, Math.round(100 * score) - IMPERFECT_MATCH_PENALTY);
};

export const feedbackFor = (match: number): string => {
  if (match >= 95) return 'Shadow master!';
  if (match >= 80) return 'Brilliant match!';
  if (match >= 60) return 'That’s taking shape!';
  if (match >= 30) return 'You’re onto something.';
  return 'Keep experimenting.';
};

export const starsFor = (match: number): number =>
  match >= 80 ? 3 : match >= 60 ? 2 : match >= 30 ? 1 : 0;
