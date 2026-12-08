import { Hono } from 'hono';
import { serve } from '@hono/node-server';
import { context, createServer, getServerPort, reddit, redis } from '@devvit/web/server';
import { isDate } from '../shared/game-engine/puzzle';
import { redditPort } from './reddit/port';
import { createApi } from './routes/api';
import { createInternal } from './routes/internal';
import { createGameService } from './services/game';
import { createSharing } from './services/sharing';

const game = createGameService(redis);
const sharing = createSharing(redis, game, redditPort);

const api = createApi({
  game,
  sharing,
  // Identity and post come from Devvit's request context, never from the client.
  request: () => {
    const { userId, postId, postData } = context;
    const date = postData?.['date'];
    return {
      postId: postId ?? null,
      postDate: typeof date === 'string' && isDate(date) ? date : null,
      player: async () => {
        if (!userId) return null;
        const username = context.username ?? (await reddit.getCurrentUsername());
        return username ? { userId, username } : null;
      },
    };
  },
});

const app = new Hono();
app.route('/api', api);
app.route('/internal', createInternal(sharing));

serve({ fetch: app.fetch, createServer, port: getServerPort() });
