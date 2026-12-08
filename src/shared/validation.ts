import type { GhostRequest, StartRequest, SubmitRequest } from './api';
import { normalizeTransform } from './game-engine/transforms';
import { OBJECT_IDS } from './game-engine/objects';
import type { ObjectId, Placement } from './game-engine/types';
import { ADJECTIVES, NOUNS } from './names';

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const isObjectId = (v: unknown): v is ObjectId => OBJECT_IDS.some((id) => id === v);

const intBetween = (v: unknown, lo: number, hi: number): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi;

/** Returns the placement only if every number is already within limits and quantised. */
export const parsePlacement = (v: unknown): Placement | null => {
  if (!isRecord(v)) return null;
  const { id, x, y, rotation, pitch, yaw, depth } = v;
  if (!isObjectId(id)) return null;
  if (typeof x !== 'number' || typeof y !== 'number' || typeof depth !== 'number') return null;
  if (typeof rotation !== 'number' || typeof pitch !== 'number' || typeof yaw !== 'number') return null;
  if (![x, y, rotation, pitch, yaw, depth].every(Number.isFinite)) return null;
  const given: Placement = { id, x, y, rotation, pitch, yaw, depth };
  const n = normalizeTransform(given);
  const same = n.x === x && n.y === y && n.rotation === rotation && n.pitch === pitch && n.yaw === yaw && n.depth === depth;
  return same ? given : null;
};

export const parseSubmit = (v: unknown): SubmitRequest | null => {
  if (!isRecord(v)) return null;
  const { challengeId, placements, moves, adjective, noun } = v;
  const hints = v.hints ?? 0;
  if (typeof challengeId !== 'string' || challengeId.length > 64) return null;
  if (!Array.isArray(placements) || placements.length !== 5) return null;
  const parsed: Placement[] = [];
  for (const raw of placements) {
    const p = parsePlacement(raw);
    if (!p || parsed.some((q) => q.id === p.id)) return null;
    parsed.push(p);
  }
  if (!intBetween(moves, 0, 9999)) return null;
  if (!intBetween(adjective, 0, ADJECTIVES.length - 1)) return null;
  if (!intBetween(noun, 0, NOUNS.length - 1)) return null;
  if (!intBetween(hints, 0, 3)) return null;
  return { challengeId, placements: parsed, moves, adjective, noun, hints };
};

export const parseStart = (v: unknown): StartRequest | null => {
  if (!isRecord(v)) return null;
  const { challengeId } = v;
  return typeof challengeId === 'string' && challengeId.length <= 64 ? { challengeId } : null;
};

export const parseGhost = (v: unknown): GhostRequest | null => {
  if (!isRecord(v)) return null;
  const { challengeId, piece } = v;
  if (typeof challengeId !== 'string' || challengeId.length > 64 || !isObjectId(piece)) return null;
  return { challengeId, piece };
};
