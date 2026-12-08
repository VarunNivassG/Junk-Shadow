import { createApi } from '../../src/server/routes/api';
import { puzzleFor, challengeId } from '../../src/server/services/challenge';
import { createGameService, type Player } from '../../src/server/services/game';
import { createSharing, type RedditPort } from '../../src/server/services/sharing';
import { createMemoryStore } from '../../src/server/storage/memory';
import type { Store } from '../../src/server/storage/store';
import type { SubmitRequest } from '../../src/shared/api';

export const DAY = '2026-12-08';
export const alice: Player = { userId: 't2_alice', username: 'alice' };
export const bob: Player = { userId: 't2_bob', username: 'bob' };

export const setup = (store: Store = createMemoryStore()) => {
  const state = { now: Date.parse(`${DAY}T10:00:00Z`), player: alice as Player | null, postDate: null as string | null, comments: [] as string[], failComment: false };
  const port: RedditPort = {
    createStickyComment: async () => 't1_thread',
    commentAsUser: async (parent, text) => {
      if (state.failComment) throw new Error('nope');
      state.comments.push(`${parent}|${text}`);
      return `t1_c${state.comments.length}`;
    },
    setFlair: async () => undefined,
  };
  const game = createGameService(store, () => state.now);
  const sharing = createSharing(store, game, port, () => state.now);
  const api = createApi({ game, sharing, request: () => ({ postId: 't3_post', postDate: state.postDate, player: async () => state.player }) });
  return { store, state, game, sharing, api };
};

export const body = (date = DAY, exact = true): SubmitRequest => ({
  challengeId: challengeId(date), placements: (exact ? puzzleFor(date).solution : puzzleFor(date).start).map((p) => ({ ...p })),
  moves: 12, adjective: 1, noun: 2, hints: 0,
});
