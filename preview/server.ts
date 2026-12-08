/**
 * Local preview: the real API and game rules over an in-memory store.
 *   npm run preview:local, then open http://localhost:4173/splash.html
 * Query options (development only): ?date=2026-12-07  ?puzzle=cat  ?user=alice  ?user=  (logged out)
 */
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { getCookie, setCookie } from 'hono/cookie';
import { createApi } from '../src/server/routes/api';
import { createGameService } from '../src/server/services/game';
import { createSharing } from '../src/server/services/sharing';
import { createMemoryStore } from '../src/server/storage/memory';
import { PUZZLES } from '../src/server/puzzles/catalog';
import { addDays, EPOCH_DATE, isDate } from '../src/shared/game-engine/puzzle';

const root = fileURLToPath(new URL('./dist', import.meta.url));
const types: Record<string, string> = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.woff': 'font/woff',
};

export const startPreview = (port: number) => {
  const store = createMemoryStore();
  let clock = () => Date.now();
  const game = createGameService(store, () => clock());
  const sharing = createSharing(store, game, {
    createStickyComment: async () => 't1_thread',
    commentAsUser: async (_parent, text) => {
      console.log(`[preview] comment as user:\n${text}`);
      return `t1_${Date.now()}`;
    },
    setFlair: async () => undefined,
  });
  const app = new Hono();
  app.route('/api', createApi({
    game, sharing,
    request: (c) => {
      const user = getCookie(c, 'user') ?? 'preview_player';
      return {
        postId: 't3_preview',
        postDate: null,
        player: async () => (user ? { userId: `t2_${user}`, username: user } : null),
      };
    },
  }));
  app.get('*', async (c) => {
    const url = new URL(c.req.url);
    const puzzle = PUZZLES.findIndex((p) => p.id === url.searchParams.get('puzzle'));
    const date = puzzle >= 0 ? addDays(EPOCH_DATE, puzzle) : url.searchParams.get('date');
    if (date && isDate(date)) clock = () => Date.parse(`${date}T12:00:00Z`);
    const user = url.searchParams.get('user');
    if (user !== null) setCookie(c, 'user', user.replace(/\W/g, ''), { path: '/' });
    const path = normalize(url.pathname === '/' ? '/splash.html' : url.pathname);
    try {
      const body = await readFile(join(root, path));
      return c.body(new Uint8Array(body), 200, { 'content-type': types[extname(path)] ?? 'application/octet-stream' });
    } catch {
      return c.text('Not found', 404);
    }
  });
  return serve({ fetch: app.fetch, port, hostname: '127.0.0.1' });
};

startPreview(Number(process.env.PORT ?? 4173));
console.log('Preview on http://127.0.0.1:4173/splash.html');
