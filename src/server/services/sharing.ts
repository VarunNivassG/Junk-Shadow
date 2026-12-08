import { keys, TTL_SECONDS } from '../storage/records';
import type { Store } from '../storage/store';
import { GameError } from './errors';
import type { GameService, Player } from './game';

/** Reddit operations, injected so the rules around them can be tested. */
export type RedditPort = {
  createStickyComment(postId: string): Promise<string>;
  commentAsUser(parentId: string, text: string): Promise<string>;
  setFlair(username: string, text: string): Promise<void>;
};

export const createSharing = (
  store: Store, game: GameService, port: RedditPort, now: () => number = Date.now,
) => {
  const stickyFor = async (postId: string) => {
    const known = await store.get(keys.sticky(postId));
    if (known) return known;
    const created = await port.createStickyComment(postId);
    await store.set(keys.sticky(postId), created);
    return created;
  };

  /** Posts the player's score as a reply to the pinned thread, only on their explicit request. */
  const comment = async (player: Player | null, postId: string | null, postDate: string | null) => {
    if (!player) throw new GameError(401, 'logged_out', 'Log in to Reddit to comment.');
    if (!postId) throw new GameError(400, 'no_post', 'No post to comment on.');
    const date = game.dateFor(postDate);
    const record = await game.readResult(date, player.userId);
    if (!record) throw new GameError(409, 'no_result', 'Lock in a result before sharing it.');
    if (record.commentId) throw new GameError(409, 'already_shared', 'You already shared this one.');
    // Claim the slot first so a double tap cannot post twice.
    const lock = await store.watch(keys.result(date, player.userId));
    const fresh = await game.readResult(date, player.userId);
    if (!fresh || fresh.commentId) {
      await lock.unwatch();
      throw new GameError(409, 'already_shared', 'This result is already being shared.');
    }
    await lock.multi();
    await lock.set(keys.result(date, player.userId), JSON.stringify({ ...record, commentId: 'pending' }), {
      expiration: new Date(now() + TTL_SECONDS * 1000),
    });
    const locked = await lock.exec();
    if (!Array.isArray(locked) || locked.length === 0) {
      throw new GameError(409, 'already_shared', 'This result is already being shared.');
    }
    const save = (commentId: string | null) =>
      store.set(keys.result(date, player.userId), JSON.stringify({ ...record, commentId }), {
        expiration: new Date(now() + TTL_SECONDS * 1000),
      });
    try {
      const id = await port.commentAsUser(await stickyFor(postId), game.toResult(record).shareText);
      await save(id);
      await store.set(keys.comment(id), JSON.stringify({ date, userId: player.userId }), {
        expiration: new Date(now() + TTL_SECONDS * 1000),
      });
    } catch (error) {
      await save(null);
      console.error('Comment failed', error);
      throw new GameError(502, 'comment_failed', 'Reddit did not accept the comment. Copy your result instead.');
    }
  };

  /** Forget a comment reference when the comment is deleted on Reddit. */
  const commentDeleted = async (commentId: string) => {
    const raw = await store.get(keys.comment(commentId));
    if (!raw) return;
    const ref: unknown = JSON.parse(raw);
    if (typeof ref === 'object' && ref && 'date' in ref && 'userId' in ref) {
      const { date, userId } = ref;
      if (typeof date === 'string' && typeof userId === 'string') {
        const record = await game.readResult(date, userId);
        if (record) {
          await store.set(keys.result(date, userId), JSON.stringify({ ...record, commentId: null }), {
            expiration: new Date(now() + TTL_SECONDS * 1000),
          });
        }
      }
    }
    await store.del(keys.comment(commentId));
  };

  const flair = async (player: Player | null) => {
    if (!player) throw new GameError(401, 'logged_out', 'Log in to Reddit to use flair.');
    const stats = await game.readStats(player.userId);
    if (stats.currentStreak < 1) throw new GameError(409, 'no_streak', 'Finish a daily first.');
    const text = `Shadow streak: ${stats.currentStreak} · best ${stats.bestMatch}%`;
    try {
      await port.setFlair(player.username, text);
    } catch (error) {
      console.error('Flair failed', error);
      throw new GameError(502, 'flair_failed', 'This community did not allow the flair.');
    }
    return text;
  };

  return { comment, commentDeleted, flair };
};

export type Sharing = ReturnType<typeof createSharing>;
