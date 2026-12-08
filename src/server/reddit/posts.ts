import { reddit, redis } from '@devvit/web/server';
import { dayNumber, utcDate } from '../../shared/game-engine/puzzle';
import { puzzleFor } from '../services/challenge';
import { keys, TTL_SECONDS } from '../storage/records';
import { redditPort } from './port';

const pinThread = async (postId: string) => {
  try {
    await redis.set(keys.sticky(postId), await redditPort.createStickyComment(postId));
  } catch (error) {
    // The thread is created again on the first share if this fails.
    console.warn('Could not pin the scores thread', error);
  }
};

/** A post locked to one date. Created by the scheduler, at most once per day. */
export const createDailyPost = async (date = utcDate(Date.now())): Promise<string> => {
  const key = keys.dailyPost(date);
  const claimed = await redis.set(key, 'pending', {
    nx: true, expiration: new Date(Date.now() + TTL_SECONDS * 1000),
  });
  const existing = await redis.get(key);
  if (!claimed && existing && existing !== 'pending') return existing;
  if (!claimed) throw new Error('Today’s post is already being created');
  try {
    const title = `Junk Shadow #${dayNumber(date)}: cast a ${puzzleFor(date).title} from five scraps`;
    const post = await reddit.submitCustomPost({
      title,
      entry: 'default',
      postData: { date },
      textFallback: { text: `${title}. Open this post in the Reddit app or on new Reddit to play.` },
    });
    await redis.set(key, post.id, { expiration: new Date(Date.now() + TTL_SECONDS * 1000) });
    await pinThread(post.id);
    return post.id;
  } catch (error) {
    await redis.del(key);
    throw error;
  }
};

/** A post that always shows the current day. Good for a pinned or demo post. */
export const createRollingPost = async (): Promise<string> => {
  const post = await reddit.submitCustomPost({
    title: 'Junk Shadow: five scraps, one impossible shadow (new puzzle daily)',
    entry: 'default',
    textFallback: { text: 'Junk Shadow is a daily shadow puzzle. Open it in the Reddit app or on new Reddit to play.' },
  });
  await pinThread(post.id);
  return post.id;
};
