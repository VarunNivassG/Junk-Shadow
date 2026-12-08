# API

All routes are served by the Devvit server under `/api`. Identity comes from Devvit context. Errors are `{ "error": code, "message": text }`.

| Route | Purpose | Notes |
|---|---|---|
| `GET /api/daily` | Today's public challenge, the player's result and stats, tomorrow's scraps | Works logged out. A post created for a date shows that date. |
| `POST /api/submit` | Lock in a result | Body: `{ challengeId, placements[5], moves, adjective, noun }`. 401 logged out, 400 invalid, 409 closed, 503 if the transaction keeps failing. Repeats return the first result with `duplicate: true`. |
| `GET /api/leaderboard` | Top 10 and your own rank | Sculptures are only included for players who already have a result. |
| `POST /api/share-comment` | Reply to the pinned thread as the user | Needs a saved result; once per result. |
| `POST /api/flair` | Set user flair to the current streak | Needs a streak. |
| `POST /api/forget-me` | Delete the player's stored data | |

Internal (not callable by the client): `/internal/menu/daily-post`, `/internal/menu/rolling-post`, `/internal/cron/daily-post`, `/internal/triggers/on-app-install`, `/internal/triggers/on-comment-delete`.

Validation: placements must already be quantised and within limits (x, y 4..96 in 0.1 steps, rotation, pitch and yaw each 0..359, depth 0..100 in 0.1 steps, five distinct known scraps), moves 0..9999, name indices in range. Anything else is rejected rather than clamped.
