import { Hono } from 'hono';
import type { Context } from 'hono';
import type { ApiError } from '../../shared/api';
import { parseGhost, parseStart, parseSubmit } from '../../shared/validation';
import { GameError } from '../services/errors';
import type { GameService, Player } from '../services/game';
import type { Sharing } from '../services/sharing';

export type RequestInfo = {
  player(): Promise<Player | null>;
  postId: string | null;
  postDate: string | null;
};

export type ApiDeps = { game: GameService; sharing: Sharing; request(c: Context): RequestInfo };

export const createApi = ({ game, sharing, request }: ApiDeps) => {
  const api = new Hono();

  api.onError((error, c) => {
    if (error instanceof GameError) {
      return c.json<ApiError>({ error: error.code, message: error.message }, error.status);
    }
    console.error('Unexpected API error', error);
    return c.json<ApiError>(
      { error: 'server', message: 'The workshop lights flickered. Please try again.' }, 500,
    );
  });

  api.get('/daily', async (c) => {
    const r = request(c);
    return c.json(await game.daily(await r.player(), r.postDate));
  });

  api.post('/submit', async (c) => {
    if (Number(c.req.header('content-length') ?? 0) > 4096) {
      throw new GameError(400, 'too_large', 'That submission is too large.');
    }
    const body = parseSubmit(await c.req.json().catch(() => null));
    if (!body) throw new GameError(400, 'invalid', 'That arrangement is outside the workshop limits.');
    const r = request(c);
    return c.json(await game.submit(await r.player(), r.postDate, body));
  });

  api.post('/start', async (c) => {
    const body = parseStart(await c.req.json().catch(() => null));
    if (!body) throw new GameError(400, 'invalid', 'That start request is not valid.');
    const r = request(c);
    return c.json(await game.start(await r.player(), r.postDate, body));
  });

  api.get('/practice', (c) => c.json(game.practice()));

  api.post('/ghost', async (c) => {
    const body = parseGhost(await c.req.json().catch(() => null));
    if (!body) throw new GameError(400, 'invalid', 'That peek request is not valid.');
    const r = request(c);
    return c.json(await game.ghost(await r.player(), r.postDate, body));
  });

  api.post('/guide', async (c) => {
    const body = parseGhost(await c.req.json().catch(() => null));
    if (!body) throw new GameError(400, 'invalid', 'That guide request is not valid.');
    const r = request(c);
    return c.json(await game.ghost(await r.player(), r.postDate, body, true));
  });

  api.get('/leaderboard', async (c) => {
    const r = request(c);
    return c.json(await game.leaderboard(await r.player(), r.postDate));
  });

  api.post('/share-comment', async (c) => {
    const r = request(c);
    await sharing.comment(await r.player(), r.postId, r.postDate);
    return c.json({ ok: true });
  });

  api.post('/flair', async (c) => c.json({ text: await sharing.flair(await request(c).player()) }));

  api.post('/forget-me', async (c) => {
    const player = await request(c).player();
    if (!player) throw new GameError(401, 'logged_out', 'Log in to Reddit first.');
    await game.forget(player.userId);
    return c.json({ ok: true });
  });

  return api;
};
