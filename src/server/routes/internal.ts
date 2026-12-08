import { Hono } from 'hono';
import { context } from '@devvit/web/server';
import type { OnCommentDeleteRequest, TriggerResponse, UiResponse } from '@devvit/web/shared';
import { createDailyPost, createRollingPost } from '../reddit/posts';
import type { Sharing } from '../services/sharing';

export const createInternal = (sharing: Sharing) => {
  const internal = new Hono();

  const menu = (create: () => Promise<string>) => async () => {
    try {
      const id = await create();
      return Response.json({
        navigateTo: `https://reddit.com/r/${context.subredditName}/comments/${id.replace('t3_', '')}`,
      } satisfies UiResponse);
    } catch (error) {
      console.error('Could not create post', error);
      return Response.json({ showToast: 'Could not create the post. Check the app logs.' } satisfies UiResponse);
    }
  };

  internal.post('/menu/daily-post', menu(() => createDailyPost()));
  internal.post('/menu/rolling-post', menu(createRollingPost));

  internal.post('/cron/daily-post', async (c) => {
    await createDailyPost();
    return c.json({ status: 'ok' });
  });

  internal.post('/triggers/on-app-install', async (c) => {
    try {
      await createRollingPost();
      return c.json<TriggerResponse>({ status: 'success' });
    } catch (error) {
      console.error('Install post failed', error);
      return c.json<TriggerResponse>({ status: 'error', message: 'Could not create the first post' }, 500);
    }
  });

  internal.post('/triggers/on-comment-delete', async (c) => {
    const body = await c.req.json<OnCommentDeleteRequest>();
    if (body.commentId) await sharing.commentDeleted(body.commentId);
    return c.json<TriggerResponse>({ status: 'success' });
  });

  return internal;
};
