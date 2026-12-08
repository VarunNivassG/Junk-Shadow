import { context, reddit } from '@devvit/web/server';
import type { RedditPort } from '../services/sharing';

const isPostId = (id: string): id is `t3_${string}` => id.startsWith('t3_');
const isCommentId = (id: string): id is `t1_${string}` => id.startsWith('t1_');

export const redditPort: RedditPort = {
  createStickyComment: async (postId) => {
    if (!isPostId(postId)) throw new Error('Not a post id');
    const comment = await reddit.submitComment({
      id: postId,
      text: 'Scores thread. If you choose to share a result from the game, it appears as a reply here.',
    });
    await comment.distinguish(true);
    return comment.id;
  },
  commentAsUser: async (parentId, text) => {
    if (!isCommentId(parentId)) throw new Error('Not a comment id');
    const comment = await reddit.submitComment({ id: parentId, text, runAs: 'USER' });
    return comment.id;
  },
  setFlair: async (username, text) => {
    await reddit.setUserFlair({ subredditName: context.subredditName, username, text });
  },
};
