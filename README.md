# Junk Shadow

**Five scraps. One impossible shadow.**

Junk Shadow is a daily puzzle game for Reddit. Every day a silhouette appears on the wall, say a rooster, and the player gets five unrelated household scraps: a fork, a boot, a teapot, a comb and a wrench. A lamp shines on the scraps. The junk is real and three-dimensional: thick, lit solids floating in a little room between the lamp and the wall. Drag a piece, then use the handles on its frame like shapes in PowerPoint: corner squares, the + and − zoom buttons (hold to glide) or a two-finger pinch zoom it toward or away from the lamp (closer means a bigger shadow), a round handle spins it, two arrow handles turn it about its vertical axis and tip it forward or back, and a swap handle flips it. Labelled sliders under the workbench do the same, so you can use whichever you prefer. Drag empty space to look around. The wall shows the shadow of the 3D shape, so turning a fork edge-on really does give a thin line. You never touch the shadow directly. A live percentage shows how close you are. When you lock in, the lights come up and you see the ridiculous sculpture that made the shadow.

It takes about two minutes, works with a thumb on a phone, and a new puzzle arrives at 00:00 UTC.

## Who it is for

Any community that likes a daily ritual: puzzle, art and "weird DIY" subreddits, friend groups, and game communities. Moderators install it, post today's puzzle, and members play inside the post. Nobody has to leave Reddit or sign up elsewhere.

## What players get

- A new puzzle every day, hand-authored so that it is always solvable (10 puzzles rotate; the order repeats).
- One ranked result per player per day, and unlimited practice runs.
- A per-community gallery wall (leaderboard) where you can open other players' sculptures after you have locked in yours.
- Streaks, longest streak, days played and best match.
- An optional "Comment as me" button that posts your result as a reply in the pinned scores thread, after showing you exactly what will be posted.
- An optional streak flair button.
- A "Delete my game data" button.

Nothing is required to play: no commenting, subscribing or voting.

## How scoring works

The wall is a 100 x 100 plane with a fixed point lamp in front of it. Each scrap is an extruded outline (a front face, a back face and side walls) that can be rolled, tipped and turned in 3D. Its shadow is the union of the projections of all those faces from the lamp, so tilting a piece changes the shadow. Moving a scrap toward the lamp makes its shadow larger, by similar triangles. All five shadows are rasterised to a 128 x 128 bitmap and compared with the target using intersection over union (IoU). The percentage is `round(100 x overlap / union)`, so missing part of the reference shape and spilling outside it both cost points.

The server recomputes the score from the submitted positions. It never trusts a percentage sent by the browser. The reference solution for each puzzle stays on the server and is never sent to the client.

## Operational notes for moderators

- Install the app in your community. On install it creates a first post that always shows the current day's puzzle.
- Menu, subreddit: **Junk Shadow: post today's puzzle** creates a post locked to today's date (at most one per day).
- Menu, subreddit: **Junk Shadow: create always-today post** creates a post that always shows the current puzzle.
- A scheduled task creates the daily post at 00:00 UTC.
- Each post gets a pinned "Scores thread". Shared scores appear as replies to it, so they stay out of the way of discussion.
- Data is stored in Reddit's per-install Redis and expires after 30 days. Deleted comments are forgotten. Players can delete their data in-game.

## Developing

```bash
nvm use                      # Node 22
npm install
npm run check                # types, lint, 65 unit tests, puzzle validation, build, bundle check
npm run preview:local        # full game on http://127.0.0.1:4173/splash.html with an in-memory server
npm run test:e2e             # 17-step browser playthrough (needs Playwright + Chromium)
npx devvit login --copy-paste
npx devvit playtest r/your_test_subreddit
```

Local preview query options (development only): `?puzzle=cat` picks a puzzle, `?date=2026-12-07` sets the date, `?user=alice` switches player, `?user=` logs out.

See `docs/` for architecture, game design, API, testing, Devvit setup and hackathon submission notes.


## Controls, hints and polish (v2)

- **Angle readout** while a piece is selected, **15° snap**, **fine control** (drags move a quarter as far), **lock piece** (L), **reset piece** (X). Bigger touch targets on phones.
- **Hints, three tiers, all marked on the result** (and the leaderboard): 1) which scrap is helping or in the way, 2) red/blue overlay of misses on the wall, 3) a ghost of one scrap from the server (one per ranked day; the server records it, so it counts even if the browser says otherwise). The free clue is not marked.
- **Practice puzzle** from the intro: a fixed easy puzzle, never ranked or saved, unlimited peeks.
- **Win moment** at 95%+ (light burst, chime, haptic), optional **sound** (off by default, synthesised in the browser, nothing downloaded).
- Streaks and best match were already tracked server-side and shown on the result.

Still unverified: all of this has only run in a local Chromium preview, not inside Reddit.

**Guide mode** (target button on the workbench, on by default): select a scrap and the part of the reference it belongs to lights up green, with its current position in amber. It is free and does not mark the result; switch it off for a harder game. The server supplies each target on request, so the daily payload still holds no solution. The separate ghost-scrap hint stays limited and marked.

## UX upgrade (v3)

- **Options menu**: the six unlabeled round buttons are now one labeled **Options** menu (Guide, Turn/tip, Snap 15°, Fine, Sound, Lock, Reset), with On/Off states.
- **Simpler handles by default**: selected pieces show resize, spin and flip handles; the 3D **turn and tip** handles are one toggle away (the tutorial switches them on at its 3D step). Keyboard turning always works.
- **Colour-blind-safe hints**: the overlay uses orange stripes (spill) and blue dots (missing) instead of red and blue fills. Helping / in-the-way tags carry ✓ / ✕.
- **Readability**: labels are at least 12px on darker chips, disabled controls are less faint, and the workbench is brighter.
- **Friendlier start**: below 20% the meter suggests placing the biggest scrap first; on phones the tutorial card floats over the workbench instead of shrinking it; the readout says "Spin" to match the tutorial.

## Timer (v3)

- A clock runs from **Light the lamp** to **Lock it in**, shown beside the match meter (hide it in Options → Timer).
- Ranked time is measured **by the server**: `POST /api/start` stores the first start per player and day, and `/api/submit` computes the duration from it. The browser's own clock is never trusted. Reloading or leaving and coming back **resumes** the same clock.
- The time shows on the result card, the gallery wall and the copied/commented share text. Practice runs are timed in the browser and never ranked.
- Ranking is unchanged: match first, then whoever locked in first. Sorting ties by time instead is a one-line change in `submit` (`rankScore`).
