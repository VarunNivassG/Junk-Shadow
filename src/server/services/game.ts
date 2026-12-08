import type {
  DailyResponse, GhostRequest, GhostResponse, LeaderboardEntry, LeaderboardResponse, PracticeResponse, Result,
  StartRequest, StartResponse, SubmitRequest, SubmitResponse,
} from '../../shared/api';
import { addDays, dayNumber, hasExactly, scorePlacements, utcDate } from '../../shared/game-engine/puzzle';
import { starsFor } from '../../shared/game-engine/scoring';
import { OBJECTS } from '../../shared/game-engine/objects';
import { sculptureName } from '../../shared/names';
import { formatDuration } from '../../shared/duration';
import type { Store } from '../storage/store';
import {
  keys, parseProfile, parseResult, TTL_SECONDS, type ResultRecord,
} from '../storage/records';
import {
  challengeId, practiceChallenge, practicePuzzle, publicChallenge, puzzleFor, targetMask, tomorrowObjects,
} from './challenge';
import { GameError } from './errors';
import { advanceProfile, statsFor } from './streaks';

export type Player = { userId: string; username: string };

/** A player who started just before UTC midnight can still lock in for this long. */
const GRACE_MS = 10 * 60 * 1000;
const LEADERBOARD_SIZE = 10;
const ATTEMPTS = 4;
/** A clock that has run longer than this is shown as unknown rather than as a silly number. */
const MAX_DURATION_MS = 24 * 60 * 60 * 1000;

export const createGameService = (store: Store, now: () => number = Date.now) => {
  const isRanked = (date: string) => {
    const today = utcDate(now());
    return date === today || (date === addDays(today, -1) && utcDate(now() - GRACE_MS) === date);
  };

  /** A post made for one date shows that date; a rolling post always shows today. */
  const dateFor = (postDate: string | null) => {
    const today = utcDate(now());
    return postDate && postDate <= today ? postDate : today;
  };

  const shareText = (r: ResultRecord) =>
    [
      `**Junk Shadow #${dayNumber(r.date)}** · ${puzzleFor(r.date).title}`,
      `${r.match}% match ${'★'.repeat(starsFor(r.match))}${'☆'.repeat(3 - starsFor(r.match))} in ${r.moves} moves${
        r.durationMs ? ` · ⏱ ${formatDuration(r.durationMs)}` : ''}${r.hints ? ` · used hints (${r.hints}/3)` : ' · no hints'}`,
      `I call it “${sculptureName(r.adjective, r.noun)}”`,
      `Scraps: ${r.placements.map((p) => OBJECTS[p.id].name.toLowerCase()).sort().join(', ')}`,
    ].join('\n\n');

  const toResult = (r: ResultRecord): Result => ({
    date: r.date, match: r.match, moves: r.moves, completedAt: r.completedAt,
    placements: r.placements, adjective: r.adjective, noun: r.noun,
    shareText: shareText(r), commented: r.commentId !== null, hints: r.hints ?? 0, durationMs: r.durationMs ?? null,
  });

  const readResult = async (date: string, userId: string) =>
    parseResult(await store.get(keys.result(date, userId)));

  const readStats = async (userId: string | null) =>
    statsFor(userId ? parseProfile(await store.get(keys.profile(userId))) : null, utcDate(now()));

  const rankOf = async (date: string, userId: string) => {
    const [ascending, total] = await Promise.all([
      store.zRank(keys.board(date), userId), store.zCard(keys.board(date)),
    ]);
    return ascending === undefined ? null : total - ascending;
  };

  const daily = async (player: Player | null, postDate: string | null): Promise<DailyResponse> => {
    const date = dateFor(postDate);
    const record = player ? await readResult(date, player.userId) : null;
    const [stats, rank, players] = await Promise.all([
      readStats(player?.userId ?? null),
      player ? rankOf(date, player.userId) : Promise.resolve(null),
      store.zCard(keys.board(date)),
    ]);
    return {
      challenge: publicChallenge(date, isRanked(date)),
      player: { username: player?.username ?? null, stats, result: record ? toResult(record) : null, rank },
      tomorrow: tomorrowObjects(utcDate(now())),
      players,
    };
  };

  const respond = async (
    player: Player, record: ResultRecord, duplicate: boolean,
  ): Promise<SubmitResponse> => ({
    result: toResult(record),
    stats: await readStats(player.userId),
    rank: await rankOf(record.date, player.userId),
    players: await store.zCard(keys.board(record.date)),
    duplicate,
  });

  const submit = async (
    player: Player | null, postDate: string | null, body: SubmitRequest,
  ): Promise<SubmitResponse> => {
    if (!player) throw new GameError(401, 'logged_out', 'Log in to Reddit to save a ranked result.');
    const date = body.challengeId.slice(0, 10);
    const allowedPost = postDate === null || postDate === date;
    if (!allowedPost || !isRanked(date) || body.challengeId !== challengeId(date)) {
      throw new GameError(409, 'challenge_closed', 'This challenge is closed. Open today’s post to be ranked.');
    }
    const puzzle = puzzleFor(date);
    if (!hasExactly(body.placements, puzzle.objects)) {
      throw new GameError(400, 'wrong_objects', 'Those are not today’s five scraps.');
    }

    // A ghost is issued by the server, so it counts even if the browser under-reports it.
    const peeked = (await store.get(keys.ghost(date, player.userId))) !== undefined;
    const resultKey = keys.result(date, player.userId);
    const profileKey = keys.profile(player.userId);
    const completedAt = now();
    const startedAt = Number(await store.get(keys.start(date, player.userId)));
    const elapsed = completedAt - startedAt;
    const durationMs = Number.isFinite(startedAt) && startedAt > 0 && elapsed >= 0 && elapsed <= MAX_DURATION_MS ? elapsed : null;
    const record: ResultRecord = {
      v: 1,
      submissionId: `${completedAt}-${Math.random().toString(36).slice(2, 10)}`,
      date,
      puzzleId: puzzle.id,
      username: player.username,
      match: scorePlacements(body.placements, targetMask(puzzle)),
      moves: body.moves,
      completedAt,
      placements: body.placements,
      adjective: body.adjective,
      noun: body.noun,
      commentId: null,
      hints: peeked ? 3 : body.hints,
      durationMs,
    };
    // The best match of the day counts. A replay only replaces it if it is higher; ties go to whoever got there first.
    const secondOfDay = Math.floor((completedAt % 86_400_000) / 1000);
    const rankScore = record.match * 1_000_000 + (199_999 - secondOfDay - (utcDate(completedAt) > date ? 86_400 : 0));

    for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
      const tx = await store.watch(resultKey, profileKey);
      const existing = await readResult(date, player.userId);
      if (existing && record.match <= existing.match) {
        await tx.unwatch();
        return respond(player, existing, true);
      }
      // A better replay keeps the comment link; its time is not measured, since the clock began with the first try.
      const next: ResultRecord = existing ? { ...record, commentId: existing.commentId, durationMs: null } : record;
      const profile = advanceProfile(parseProfile(await store.get(profileKey)), date, record.match);
      const expiration = new Date(completedAt + TTL_SECONDS * 1000);
      await tx.multi();
      await tx.set(resultKey, JSON.stringify(next), { expiration });
      await tx.set(profileKey, JSON.stringify(profile), { expiration });
      await tx.zAdd(keys.board(date), { member: player.userId, score: rankScore });
      await tx.expire(keys.board(date), TTL_SECONDS);
      try {
        await tx.exec();
      } catch (error) {
        console.warn('Submission transaction did not apply, retrying', error);
      }
      // Trust what is stored, not the shape of exec()'s reply.
      const stored = await readResult(date, player.userId);
      if (stored && stored.match >= record.match) return respond(player, stored, stored.submissionId !== record.submissionId);
    }
    throw new GameError(503, 'busy', 'The workshop is busy. Please try locking in again.');
  };

  const leaderboard = async (
    player: Player | null, postDate: string | null,
  ): Promise<LeaderboardResponse> => {
    const date = dateFor(postDate);
    const own = player ? await readResult(date, player.userId) : null;
    const top = await store.zRange(keys.board(date), 0, LEADERBOARD_SIZE - 1, { by: 'rank', reverse: true });
    const entry = (r: ResultRecord, rank: number, isYou: boolean): LeaderboardEntry => ({
      rank, isYou, username: r.username, match: r.match, moves: r.moves, hints: r.hints ?? 0, durationMs: r.durationMs ?? null,
      sculpture: own ? { placements: r.placements, name: sculptureName(r.adjective, r.noun) } : null,
    });
    const rows = await Promise.all(
      top.map(async ({ member }, i) => {
        const r = await readResult(date, member);
        return r ? entry(r, i + 1, member === player?.userId) : null;
      }),
    );
    const rank = player && own ? await rankOf(date, player.userId) : null;
    return {
      date,
      players: await store.zCard(keys.board(date)),
      entries: rows.filter((r): r is LeaderboardEntry => r !== null),
      you: own && rank ? entry(own, rank, true) : null,
    };
  };

  /**
   * Starts the player's clock for a ranked day, once. Asking again (a reload, leaving and coming back) resumes it,
   * so the time is always measured by the server and cannot be reset or made up by the browser.
   */
  const start = async (player: Player | null, postDate: string | null, body: StartRequest): Promise<StartResponse> => {
    if (!player) throw new GameError(401, 'logged_out', 'Log in to Reddit to play a timed, ranked game.');
    const date = body.challengeId.slice(0, 10);
    if ((postDate !== null && postDate !== date) || !isRanked(date) || body.challengeId !== challengeId(date)) {
      throw new GameError(409, 'challenge_closed', 'This challenge is closed. Open today’s post to be ranked.');
    }
    const key = keys.start(date, player.userId);
    const stamp = now();
    await store.set(key, String(stamp), { expiration: new Date(stamp + TTL_SECONDS * 1000), nx: true });
    const first = Number(await store.get(key));
    return { elapsedMs: Number.isFinite(first) ? Math.max(0, stamp - first) : 0 };
  };

  const practice = (): PracticeResponse => ({ challenge: practiceChallenge(utcDate(now())) });

  /**
   * Reveals where one scrap sits in the reference. A ranked player gets one per day, and it is marked on their result.
   * Practice runs and replays are unlimited because nothing is at stake.
   */
  const ghost = async (player: Player | null, postDate: string | null, body: GhostRequest, guide = false): Promise<GhostResponse> => {
    const tutorial = practicePuzzle(body.challengeId);
    const date = tutorial ? utcDate(now()) : body.challengeId.slice(0, 10);
    const puzzle = tutorial ?? puzzleFor(date);
    if (!tutorial && (body.challengeId !== challengeId(date) || (postDate !== null && postDate !== date))) {
      throw new GameError(400, 'invalid', 'That is not an open challenge.');
    }
    const placement = puzzle.solution.find((p) => p.id === body.piece);
    if (!placement) throw new GameError(400, 'wrong_objects', 'That scrap is not in this puzzle.');
    // Guide mode is a free, always-on aid; only the single ghost peek is limited and marked.
    if (!guide && !tutorial && player && isRanked(date) && !(await readResult(date, player.userId))) {
      const key = keys.ghost(date, player.userId);
      const used = await store.get(key);
      if (used !== undefined && used !== body.piece) {
        throw new GameError(409, 'one_ghost', 'You have already peeked at one scrap today.');
      }
      await store.set(key, body.piece, { expiration: new Date(now() + TTL_SECONDS * 1000) });
    }
    return { placement: { ...placement } };
  };

  const forget = async (userId: string): Promise<void> => {
    const profile = parseProfile(await store.get(keys.profile(userId)));
    for (const date of profile?.dates ?? []) {
      const record = await readResult(date, userId);
      if (record?.commentId) await store.del(keys.comment(record.commentId));
      await store.zRem(keys.board(date), [userId]);
      await store.del(keys.result(date, userId));
      await store.del(keys.start(date, userId));
    }
    // A clock can be running for a day with no result yet.
    for (const date of [utcDate(now()), addDays(utcDate(now()), -1)]) await store.del(keys.start(date, userId));
    await store.del(keys.profile(userId));
  };

  return { daily, submit, start, leaderboard, practice, ghost, forget, dateFor, readResult, readStats, toResult };
};

export type GameService = ReturnType<typeof createGameService>;
