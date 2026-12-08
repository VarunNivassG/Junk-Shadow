import type { ObjectId, Placement } from './game-engine/types';

export type Challenge = {
  challengeId: string;
  date: string;
  number: number;
  title: string;
  description: string;
  difficulty: 'easy' | 'medium' | 'hard';
  hint: string;
  objects: ObjectId[];
  start: Placement[];
  /** 128px bit mask used for scoring. */
  target: string;
  /** 256px bit mask used only for drawing. */
  targetArt: string;
  /** False when an older daily post is opened: playable, but not ranked. */
  ranked: boolean;
};

export type Stats = {
  currentStreak: number;
  longestStreak: number;
  gamesCompleted: number;
  bestMatch: number;
};

export type Result = {
  date: string;
  match: number;
  moves: number;
  completedAt: number;
  placements: Placement[];
  adjective: number;
  noun: number;
  shareText: string;
  commented: boolean;
  /** 0 none, 1 which scrap is off, 2 miss overlay, 3 ghost scrap. Shown beside the result. */
  hints: number;
  /** Time from pressing play to locking in. Timed by the server for ranked results; null when unknown. */
  durationMs: number | null;
};

export type DailyResponse = {
  challenge: Challenge;
  player: { username: string | null; stats: Stats; result: Result | null; rank: number | null };
  tomorrow: ObjectId[];
  players: number;
};

export type SubmitRequest = {
  challengeId: string;
  placements: Placement[];
  moves: number;
  adjective: number;
  noun: number;
  /** Highest hint tier the player opened (0 to 3). The server raises it to 3 if it issued a ghost. */
  hints: number;
};

export type StartRequest = { challengeId: string };
/** `elapsedMs` is how long the clock has already been running, so a reload or a second visit resumes it. */
export type StartResponse = { elapsedMs: number };

export type GhostRequest = { challengeId: string; piece: ObjectId };
export type GhostResponse = { placement: Placement };
export type PracticeResponse = { challenge: Challenge };

export type SubmitResponse = {
  result: Result;
  stats: Stats;
  rank: number | null;
  players: number;
  /** True when an official result already existed and was returned unchanged. */
  duplicate: boolean;
};

export type LeaderboardEntry = {
  rank: number;
  username: string;
  match: number;
  moves: number;
  hints: number;
  durationMs: number | null;
  isYou: boolean;
  /** Only sent to players who have already locked in, so it cannot spoil the puzzle. */
  sculpture: { placements: Placement[]; name: string } | null;
};

export type LeaderboardResponse = {
  date: string;
  players: number;
  entries: LeaderboardEntry[];
  you: LeaderboardEntry | null;
};

export type ApiError = { error: string; message: string };
