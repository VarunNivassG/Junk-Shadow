import type { Placement } from '../../shared/game-engine/types';

export const TTL_SECONDS = 30 * 24 * 60 * 60;

export const keys = {
  profile: (userId: string) => `js:v1:profile:${userId}`,
  result: (date: string, userId: string) => `js:v1:result:${date}:${userId}`,
  board: (date: string) => `js:v1:board:${date}`,
  comment: (commentId: string) => `js:v1:comment:${commentId}`,
  sticky: (postId: string) => `js:v1:sticky:${postId}`,
  ghost: (date: string, userId: string) => `js:v1:ghost:${date}:${userId}`,
  start: (date: string, userId: string) => `js:v1:start:${date}:${userId}`,
  dailyPost: (date: string) => `js:v1:post:${date}`,
};

export type ProfileRecord = {
  v: 1;
  firstPlayed: string;
  lastPlayed: string;
  currentStreak: number;
  longestStreak: number;
  gamesCompleted: number;
  bestMatch: number;
  /** Dates with stored results, so "delete my data" can find every key. */
  dates: string[];
};

export type ResultRecord = {
  v: 1;
  submissionId: string;
  date: string;
  puzzleId: string;
  username: string;
  match: number;
  moves: number;
  completedAt: number;
  placements: Placement[];
  adjective: number;
  noun: number;
  commentId: string | null;
  /** Absent on results saved before hints existed. */
  hints?: number;
  /** Server-measured play time. Absent on older results or when the clock was never started. */
  durationMs?: number | null;
};

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

const isProfile = (v: unknown): v is ProfileRecord =>
  isObject(v) && v.v === 1 && typeof v.lastPlayed === 'string' && Array.isArray(v.dates);

const isResult = (v: unknown): v is ResultRecord =>
  isObject(v) && v.v === 1 && typeof v.match === 'number' && Array.isArray(v.placements);

const parse = <T>(raw: string | undefined, guard: (v: unknown) => v is T): T | null => {
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    return guard(value) ? value : null;
  } catch {
    return null;
  }
};

export const parseProfile = (raw: string | undefined) => parse(raw, isProfile);
export const parseResult = (raw: string | undefined) => parse(raw, isResult);
