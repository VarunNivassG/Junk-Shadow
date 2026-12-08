import { WALL } from './projection';
import type { Component, Mask } from './types';

export const SCORE_SIZE = 128;

export const emptyMask = (size = SCORE_SIZE): Mask => ({ size, data: new Uint8Array(size * size) });

const isValid = (c: Component): boolean =>
  c.every((ring) => ring.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)));

/** ORs one component into the mask, sampling pixel centres with the even-odd rule. */
export const fillComponent = (mask: Mask, component: Component): void => {
  if (!isValid(component)) return;
  const { size, data } = mask;
  const toPx = size / WALL;
  let top = Infinity;
  let bottom = -Infinity;
  for (const ring of component) {
    if (ring.length < 3) continue;
    for (const p of ring) {
      top = Math.min(top, p.y * toPx);
      bottom = Math.max(bottom, p.y * toPx);
    }
  }
  const first = Math.max(0, Math.ceil(top - 0.5));
  const last = Math.min(size - 1, Math.floor(bottom - 0.5));
  const hits: number[] = [];
  for (let row = first; row <= last; row++) {
    const y = row + 0.5;
    hits.length = 0;
    for (const ring of component) {
      if (ring.length < 3) continue;
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const a = ring[i];
        const b = ring[j];
        if (!a || !b) continue;
        const ay = a.y * toPx;
        const by = b.y * toPx;
        if (ay > y !== by > y) hits.push(a.x * toPx + ((y - ay) / (by - ay)) * (b.x - a.x) * toPx);
      }
    }
    hits.sort((p, q) => p - q);
    for (let h = 0; h + 1 < hits.length; h += 2) {
      const from = Math.max(0, Math.ceil((hits[h] ?? 0) - 0.5));
      const to = Math.min(size - 1, Math.ceil((hits[h + 1] ?? 0) - 0.5) - 1);
      if (to >= from) data.fill(1, row * size + from, row * size + to + 1);
    }
  }
};

export const rasterize = (components: Iterable<Component>, size = SCORE_SIZE): Mask => {
  const mask = emptyMask(size);
  for (const c of components) fillComponent(mask, c);
  return mask;
};
