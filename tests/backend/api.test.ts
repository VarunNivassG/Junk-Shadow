import { describe, expect, it, vi } from 'vitest';
import { createMemoryStore } from '../../src/server/storage/memory';
import type { Store } from '../../src/server/storage/store';
import { addDays } from '../../src/shared/game-engine/puzzle';
import { puzzleFor, challengeId } from '../../src/server/services/challenge';
import { alice, body, bob, DAY, setup } from './helpers';

const send = (api: ReturnType<typeof setup>['api'], path: string, payload: unknown = {}) =>
  api.request(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) });

describe('submission', () => {
  it('accepts a valid arrangement and scores it on the server', async () => {
    const { api } = setup();
    const res = await send(api, '/submit', { ...body(), match: 3, userId: 't2_mallory' });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ result: { match: 100, moves: 12 }, stats: { currentStreak: 1, gamesCompleted: 1 }, rank: 1, duplicate: false });
  });
  it.each([
    ['out of range', (b: ReturnType<typeof body>) => { b.placements[0]!.x = 400; }],
    ['not quantised', (b: ReturnType<typeof body>) => { b.placements[0]!.rotation = 1.5; }],
    ['duplicate object', (b: ReturnType<typeof body>) => { b.placements[1] = b.placements[0]!; }],
    ['four objects', (b: ReturnType<typeof body>) => { b.placements.pop(); }],
    ['bad name index', (b: ReturnType<typeof body>) => { b.noun = 99; }],
  ])('rejects %s', async (_name, spoil) => {
    const b = body();
    spoil(b);
    expect((await send(setup().api, '/submit', b)).status).toBe(400);
  });
  it('rejects objects that are not in today’s set', async () => {
    const b = body();
    b.placements = body(addDays(DAY, 1)).placements;
    expect((await send(setup().api, '/submit', b)).status).toBe(400);
  });
  it('rejects malformed JSON', async () => {
    const res = await setup().api.request('/submit', { method: 'POST', body: '{' });
    expect(res.status).toBe(400);
  });
  it('requires a logged-in user', async () => {
    const { api, state } = setup();
    state.player = null;
    expect((await send(api, '/submit', body())).status).toBe(401);
  });
  it('keeps a lower or equal replay out and the first result in place', async () => {
    const { game, store } = setup();
    const first = await game.submit(alice, null, body());
    const worse = await game.submit(alice, null, body(DAY, false));
    expect(worse.duplicate).toBe(true);
    expect(worse.result.match).toBe(first.result.match);
    const same = await game.submit(alice, null, body());
    expect(same.duplicate).toBe(true);
    expect(same.stats.gamesCompleted).toBe(1);
    expect(await store.zCard(`js:v1:board:${DAY}`)).toBe(1);
  });
  it('lets a better replay replace the result, move the rank and lift the best, counting the day once', async () => {
    const { game, store } = setup();
    const low = await game.submit(alice, null, body(DAY, false));
    expect(low.duplicate).toBe(false);
    await game.submit(bob, null, body(DAY, false));
    const better = await game.submit(alice, null, body());
    expect(better.duplicate).toBe(false);
    expect(better.result.match).toBeGreaterThan(low.result.match);
    expect(better.stats).toMatchObject({ gamesCompleted: 1, currentStreak: 1, bestMatch: better.result.match });
    expect(better.rank).toBe(1);
    expect(await store.zCard(`js:v1:board:${DAY}`)).toBe(2);
  });
  it('lets only the best of several concurrent submissions stand', async () => {
    const { game } = setup();
    const all = await Promise.all([game.submit(alice, null, body()), game.submit(alice, null, body(DAY, false)), game.submit(alice, null, body())]);
    const top = Math.max(...all.map((r) => r.result.match));
    const final = await game.submit(alice, null, body(DAY, false));
    expect(final.result.match).toBe(top);
    expect(final.stats.gamesCompleted).toBe(1);
  });
  it('closes past days but allows a short grace after midnight', async () => {
    const { game, state } = setup();
    state.now = Date.parse(`${addDays(DAY, 1)}T00:05:00Z`);
    await expect(game.submit(alice, null, body())).resolves.toMatchObject({ result: { date: DAY } });
    state.now = Date.parse(`${addDays(DAY, 1)}T00:30:00Z`);
    await expect(game.submit(bob, null, body())).rejects.toMatchObject({ status: 409 });
  });
  it('refuses a future or different-post challenge', async () => {
    const { game } = setup();
    await expect(game.submit(alice, null, body(addDays(DAY, 1)))).rejects.toMatchObject({ status: 409 });
    await expect(game.submit(alice, addDays(DAY, -1), body())).rejects.toMatchObject({ status: 409 });
  });
  it('reports a Redis failure without leaking details', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const broken: Store = { ...createMemoryStore(), get: async () => { throw new Error('redis exploded at 10.0.0.1'); } };
    const res = await send(setup(broken).api, '/submit', body());
    expect(res.status).toBe(500);
    expect(await res.text()).not.toContain('10.0.0.1');
    vi.restoreAllMocks();
  });
  it('gives up cleanly if the transaction never applies', async () => {
    const base = createMemoryStore();
    const stuck: Store = { ...base, watch: async (...k) => ({ ...(await base.watch(...k)), exec: async () => null }) };
    await expect(setup(stuck).game.submit(alice, null, body())).rejects.toMatchObject({ status: 503 });
  });
});

describe('hints', () => {
  const ghost = (api: ReturnType<typeof setup>['api'], piece: string, date = DAY) =>
    send(api, '/ghost', { challengeId: challengeId(date), piece });

  it('stores the hint tier a player reports, and rejects an invalid one', async () => {
    const { api } = setup();
    expect((await send(api, '/submit', { ...body(), hints: 7 })).status).toBe(400);
    const res = await send(api, '/submit', { ...body(), hints: 2 });
    expect(await res.json()).toMatchObject({ result: { hints: 2 } });
  });
  it('gives one ghost per ranked day and marks the result as hinted whatever the browser says', async () => {
    const { api } = setup();
    const [first, second] = puzzleFor(DAY).objects;
    const one = await ghost(api, first!);
    expect(one.status).toBe(200);
    expect(await one.json()).toMatchObject({ placement: { id: first } });
    expect((await ghost(api, first!)).status).toBe(200);
    expect((await ghost(api, second!)).status).toBe(409);
    const res = await send(api, '/submit', { ...body(), hints: 0 });
    expect(await res.json()).toMatchObject({ result: { hints: 3 } });
  });
  it('guide mode shows any scrap for free, leaves the result unmarked, and the target is never in the daily payload', async () => {
    const { api } = setup();
    expect(JSON.stringify(await (await api.request('/daily')).json())).not.toContain('"solution"');
    for (const piece of puzzleFor(DAY).objects) {
      const res = await send(api, '/guide', { challengeId: challengeId(DAY), piece });
      expect(res.status).toBe(200);
      expect(await res.json()).toMatchObject({ placement: { id: piece } });
    }
    const res = await send(api, '/submit', { ...body(), hints: 0 });
    expect(await res.json()).toMatchObject({ result: { hints: 0 } });
  });
  it('refuses a scrap that is not in the puzzle or a closed challenge', async () => {
    const { api } = setup();
    expect((await send(api, '/ghost', { challengeId: challengeId(DAY), piece: 'nonsense' })).status).toBe(400);
    expect((await ghost(api, puzzleFor(DAY).objects[0]!, addDays(DAY, -3))).status).toBe(400);
  });
  it('serves a practice puzzle that is never ranked and allows unlimited peeks', async () => {
    const { api } = setup();
    const practice = await (await api.request('/practice')).json();
    expect(practice.challenge).toMatchObject({ ranked: false, number: 0 });
    expect(JSON.stringify(practice)).not.toContain('solution');
    const [a, b] = practice.challenge.objects;
    expect((await send(api, '/ghost', { challengeId: practice.challenge.challengeId, piece: a })).status).toBe(200);
    expect((await send(api, '/ghost', { challengeId: practice.challenge.challengeId, piece: b })).status).toBe(200);
  });
});

describe('daily, leaderboard and streaks', () => {
  it('serves the same challenge all day and returns a returning player’s result', async () => {
    const { game, state } = setup();
    const first = await game.daily(alice, null);
    await game.submit(alice, null, body());
    state.now += 8 * 3_600_000;
    const later = await game.daily(alice, null);
    expect(later.challenge.challengeId).toBe(first.challenge.challengeId);
    expect(later.player.result?.match).toBe(100);
  });
  it('shows an old daily post as unranked practice', async () => {
    const d = await setup().game.daily(alice, addDays(DAY, -3));
    expect(d.challenge).toMatchObject({ date: addDays(DAY, -3), ranked: false });
  });
  it('ranks by match, then by who locked in first, and hides sculptures until you submit', async () => {
    const { game, state } = setup();
    expect((await game.leaderboard(null, null)).entries).toEqual([]);
    await game.submit(bob, null, body(DAY, false));
    state.now += 1000;
    await game.submit(alice, null, body());
    state.now += 1000;
    await game.submit({ userId: 't2_cara', username: 'cara' }, null, body());
    const spectator = await game.leaderboard({ userId: 't2_dan', username: 'dan' }, null);
    expect(spectator.entries.map((e) => e.username)).toEqual(['alice', 'cara', 'bob']);
    expect(spectator.entries.every((e) => e.sculpture === null)).toBe(true);
    const own = await game.leaderboard(bob, null);
    expect(own.you).toMatchObject({ rank: 3, isYou: true });
    expect(own.entries[0]?.sculpture?.placements).toHaveLength(5);
  });
  it('counts streaks by UTC date', async () => {
    const { game, state } = setup();
    const play = async (offset: number) => {
      const date = addDays(DAY, offset);
      state.now = Date.parse(`${date}T12:00:00Z`);
      return (await game.submit(alice, null, body(date))).stats;
    };
    expect((await play(0)).currentStreak).toBe(1);
    expect((await play(1)).currentStreak).toBe(2);
    expect((await play(1)).currentStreak).toBe(2);
    expect(await play(3)).toMatchObject({ currentStreak: 1, longestStreak: 2, gamesCompleted: 3 });
    state.now = Date.parse(`${addDays(DAY, 6)}T12:00:00Z`);
    expect((await game.daily(alice, null)).player.stats.currentStreak).toBe(0);
  });
  it('deletes a player’s data on request', async () => {
    const { game, store } = setup();
    await game.submit(alice, null, body());
    await game.forget(alice.userId);
    expect(await store.zCard(`js:v1:board:${DAY}`)).toBe(0);
    expect((await game.daily(alice, null)).player).toMatchObject({ result: null, stats: { gamesCompleted: 0 } });
  });
});

describe('sharing', () => {
  it('replies to the pinned thread once, only after a result exists', async () => {
    const { api, game, state, sharing } = setup();
    expect((await send(api, '/share-comment')).status).toBe(409);
    await game.submit(alice, null, body());
    const both = await Promise.allSettled([sharing.comment(alice, 't3_post', null), sharing.comment(alice, 't3_post', null)]);
    expect(both.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(state.comments).toHaveLength(1);
    expect(state.comments[0]).toContain('t1_thread|');
    expect(state.comments[0]).toContain('100% match');
    expect((await game.daily(alice, null)).player.result?.commented).toBe(true);
  });
  it('recovers when Reddit refuses, and forgets deleted comments', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { game, state, sharing, store } = setup();
    await game.submit(alice, null, body());
    state.failComment = true;
    await expect(sharing.comment(alice, 't3_post', null)).rejects.toMatchObject({ status: 502 });
    state.failComment = false;
    await sharing.comment(alice, 't3_post', null);
    await sharing.commentDeleted('t1_c1');
    expect(await store.get('js:v1:comment:t1_c1')).toBeUndefined();
    expect((await game.daily(alice, null)).player.result?.commented).toBe(false);
    vi.restoreAllMocks();
  });
});

describe('timer', () => {
  const start = (api: ReturnType<typeof setup>['api']) => send(api, '/start', { challengeId: challengeId(DAY) });

  it('times a ranked game on the server, from the first start to the lock-in', async () => {
    const { api, game, state } = setup();
    expect(await (await start(api)).json()).toEqual({ elapsedMs: 0 });
    state.now += 83_000;
    const res = await game.submit(alice, null, body());
    expect(res.result.durationMs).toBe(83_000);
    expect(res.result.shareText).toContain('⏱ 1:23');
    expect((await game.leaderboard(alice, null)).entries[0]?.durationMs).toBe(83_000);
  });

  it('resumes the same clock when asked again, so a reload cannot reset it', async () => {
    const { api, state } = setup();
    await start(api);
    state.now += 20_000;
    expect(await (await start(api)).json()).toEqual({ elapsedMs: 20_000 });
  });

  it('records no time when the clock was never started, and ignores a time sent by the browser', async () => {
    const { game } = setup();
    const res = await game.submit(alice, null, { ...body(), durationMs: 1 } as ReturnType<typeof body>);
    expect(res.result.durationMs).toBeNull();
    expect(res.result.shareText).not.toContain('⏱');
  });

  it('does not start a clock for a closed day or a logged-out player', async () => {
    const { api, state } = setup();
    expect((await send(api, '/start', { challengeId: challengeId(addDays(DAY, -3)) })).status).toBe(409);
    expect((await send(api, '/start', {})).status).toBe(400);
    state.player = null;
    expect((await start(api)).status).toBe(401);
  });

  it('forgets a running clock along with the rest of a player’s data', async () => {
    const { api, game, store } = setup();
    await start(api);
    await game.forget(alice.userId);
    expect(await store.get(`js:v1:start:${DAY}:${alice.userId}`)).toBeUndefined();
  });
});
