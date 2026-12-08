import { OBJECTS } from './objects';
import { projectObject } from './projection';
import { rasterize, SCORE_SIZE } from './rasterizer';
import { matchPercent } from './scoring';
import type { Mask, ObjectId, Placement } from './types';

export const shadowMask = (placements: readonly Placement[], size = SCORE_SIZE): Mask =>
  rasterize(placements.flatMap((p) => projectObject(OBJECTS[p.id], p)), size);

export const scorePlacements = (placements: readonly Placement[], target: Mask): number =>
  matchPercent(shadowMask(placements, target.size), target);

const DAY_MS = 86_400_000;
/** Day 1 of the rotation. */
export const EPOCH_DATE = '2026-12-05';

export const utcDate = (now: number): string => new Date(now).toISOString().slice(0, 10);

export const isDate = (s: string): boolean =>
  /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && utcDate(Date.parse(s)) === s;

export const addDays = (date: string, days: number): string =>
  utcDate(Date.parse(date) + days * DAY_MS);

export const dayNumber = (date: string): number =>
  Math.round((Date.parse(date) - Date.parse(EPOCH_DATE)) / DAY_MS) + 1;

export const rotationIndex = (date: string, count: number): number =>
  (((dayNumber(date) - 1) % count) + count) % count;

export const hasExactly = (placements: readonly Placement[], ids: readonly ObjectId[]): boolean =>
  placements.length === ids.length && ids.every((id) => placements.some((p) => p.id === id));
