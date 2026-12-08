# Architecture

```
Reddit post (inline)  ->  splash.html  --requestExpandedMode-->  game.html (React, canvas)
                                                  |  fetch /api/*
                                                  v
                          Devvit Web server (Hono)  -- redis (per install)
                                                  \-- reddit (posts, comments, flair)
```

## Layers

| Layer | Path | Responsibility |
|---|---|---|
| Game engine | `src/shared/game-engine/` | Geometry, transforms, projection, rasteriser, masks, IoU scoring, date rotation. Pure functions, used by both client and server. |
| Shared contracts | `src/shared/api.ts`, `validation.ts`, `names.ts` | Request/response types, strict payload parsing, word lists for sculpture names. |
| Puzzles | `src/server/puzzles/` | Hand-authored catalogue with reference solutions, plus the validator. Server only. |
| Services | `src/server/services/` | `game.ts` (daily, submit, leaderboard, forget), `streaks.ts`, `sharing.ts`, `challenge.ts`. They depend on small `Store` and `RedditPort` interfaces, so they are tested without Reddit. |
| Storage | `src/server/storage/` | Versioned record types and an in-memory `Store` with optimistic locking for tests and local preview. |
| Routes | `src/server/routes/` | `api.ts` (client API), `internal.ts` (menu items, scheduler, triggers). |
| Reddit | `src/server/reddit/` | The only code that calls `reddit.*`: post creation and the pinned thread. |
| Client | `src/client/` | `splash.tsx` (feed card), `game.tsx` (game), screens, canvas drawing, pointer handling. |

## Shadow engine

Coordinates: the wall is the plane z = 0, a 100 x 100 square (x right, y down). A point lamp stands at `(50, 78, 110)`. A point at height z throws its shadow to `LIGHT + k (p - LIGHT)` with `k = 110 / (110 - z)`. The player-facing `depth` 0..100 puts a piece's centre at z = 10..55, so `k` runs from 1.1 to 2.0 at the centre. Each piece is an outline extruded to a `thickness`; `rotation` (roll), `pitch` and `yaw` are whole degrees applied in that order. A `Transform` stores where the piece's centre casts its shadow, so changing depth makes the shadow grow in place.

Pipeline: local outline -> extrude (front, back, side walls) -> roll, pitch, yaw -> scale -> translate to the centre -> project from the lamp -> even-odd scanline fill of every face at pixel centres, OR-ed into one bit mask -> IoU. The play screen draws the same solids with a small software 3D renderer on canvas (`src/client/game/scene3d.ts`: perspective camera, painter-ordered lit faces, hit-testing and drags by ray-plane intersection), so no WebGL is needed; it is display only and never feeds scoring. Positions and depth are quantised (0.1 units, whole degrees) so client and server get identical masks.

## Authority and data flow

1. `GET /api/daily` returns the public challenge: title, five scrap ids, starting positions, and the target as a bit mask. No solution.
2. The player arranges scraps locally; the client scores live with the same engine.
3. `POST /api/submit` sends placements only. The server validates every number, checks the five scraps match today's set, recomputes the score, and writes the result, profile and leaderboard entry in one Redis transaction (`watch`/`multi`/`exec`, retried). A second submission returns the first result unchanged.
4. Identity (`userId`, username) and the post's date come from Devvit's request context, never from the request body.

## Redis keys (all per installation, all expire after 30 days)

| Key | Content |
|---|---|
| `js:v1:profile:{userId}` | streaks, counts, best, list of dates with results |
| `js:v1:result:{date}:{userId}` | the official result |
| `js:v1:board:{date}` | sorted set of userId by rank score |
| `js:v1:comment:{commentId}` | back-reference for deletion handling |
| `js:v1:sticky:{postId}` | the pinned scores thread |
| `js:v1:post:{date}` | the daily post id, used as a creation lock |

Rank score = match x 1,000,000 + a time bonus, so ties go to whoever locked in first.

## Deletion

`onCommentDelete` clears the comment reference. `POST /api/forget-me` removes the player's profile, results and leaderboard entries. Everything also expires on its own after 30 days.
