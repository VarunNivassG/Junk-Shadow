# 🔦 Junk Shadow

**Five scraps. One impossible shadow.**

A daily puzzle game for Reddit. A silhouette appears on the wall, say a cat, and you get five unrelated household scraps: a boot, a key, a mug, a pair of scissors and a teapot. Arrange them under a lamp until their combined shadow matches the target. Then the lights come up and you see the ridiculous sculpture you built.

Built with **Devvit Web, React, TypeScript** and a custom 3D shadow engine.

[**Play on Reddit**](https://www.reddit.com/r/junkshadowtest/?playtest=junk-shadow) · [Architecture](docs/) · [Contributing](CONTRIBUTING.md)

<p align="center">
  <img src="assets/screenshot-splash.png" alt="Junk Shadow splash screen showing today's cat silhouette and the five scraps: a boot, a key, a mug, scissors and a teapot" width="560">
</p>

---

## How to play

1. **Look at the silhouette** on the wall.
2. **Drag a scrap** to select it, then use its handles:
   - **Corner squares / + and −** to resize (closer to the lamp means a bigger shadow)
   - **Round handle** to spin
   - **Arrow handles** to turn and tip in 3D (an edge-on fork casts a thin line)
   - **Swap handle** to flip
3. **Watch the match meter.** You never touch the shadow directly, only the junk.
4. **Lock it in** when you're happy. A new puzzle arrives every day at **00:00 UTC**.

A round takes about two minutes and works with one thumb on a phone. Labelled sliders and keyboard controls are available if you prefer them.

## Features

- **Daily ranked puzzle**: one ranked result per player per day, plus unlimited practice runs
- **Gallery wall**: a per-community leaderboard where you can open other players' sculptures after locking in yours
- **Streaks**: current streak, longest streak, days played and best match
- **Server-side timer**: ranked time is measured by the server, and reloading resumes the same clock
- **Three hint tiers**, all marked on your result: which scrap helps or hurts, a miss overlay, and a ghost of one scrap
- **Guide mode**: highlights the part of the target each scrap belongs to (can be switched off for a harder game)
- **Share your score**: an optional "Comment as me" button that shows exactly what will be posted
- **Streak flair** (optional) and **Delete my game data** button
- **Accessible by design**: colour-blind-safe overlay (orange stripes and blue dots), 15° snap, fine-control mode, large touch targets

Nothing is required to play: no commenting, subscribing or voting.

## How scoring works

The wall is a 100 × 100 plane lit by a fixed point lamp. Each scrap is an extruded outline (front face, back face, side walls) that can be rolled, tipped and turned in 3D. Its shadow is the union of its projected faces, so tilting a piece changes the shadow, and moving it toward the lamp enlarges it by similar triangles.

All five shadows are rasterised to a **128 × 128 bitmap** and compared with the target using intersection over union:

```
score = round(100 × overlap / union)
```

Missing part of the target and spilling outside it both cost points. Ties are broken by who locked in first.

**Fair play:** the server recomputes every score from the submitted positions and never trusts a percentage from the browser. Reference solutions stay on the server and are never sent to the client.

## For moderators

1. Install **Junk Shadow** in your community.
2. On install, it creates a first post that always shows the current puzzle.
3. Use the subreddit menu:
   - **Junk Shadow: post today's puzzle** creates a post locked to today's date (one per day)
   - **Junk Shadow: create always-today post** creates a post that always shows the current puzzle
4. A scheduled task also posts the daily puzzle at 00:00 UTC.
5. Each post gets a pinned **Scores thread**. Shared scores appear there as replies, away from regular discussion.

**Data:** stored in Reddit's per-install Redis and expires after 30 days. Deleted comments are forgotten, and players can delete their data in-game.

## Development

Requires Node 22.

```bash
nvm use
npm install
npm run check          # types, lint, unit tests, puzzle validation, build, bundle check
npm run preview:local  # full game at http://127.0.0.1:4173/splash.html (in-memory server)
npm run test:e2e       # browser playthrough (needs Playwright + Chromium)

npx devvit login --copy-paste
npx devvit playtest r/your_test_subreddit
```

Local preview options (development only):

| Query | Effect |
| --- | --- |
| `?puzzle=cat` | Pick a puzzle |
| `?date=2026-12-07` | Set the date |
| `?user=alice` | Switch player |
| `?user=` | Log out |

## Project structure

| Path | Contents |
| --- | --- |
| `src/` | Game client, shadow engine and server |
| `tests/` | Unit and end-to-end tests |
| `scripts/`, `tools/` | Build, validation and puzzle tooling |
| `docs/` | Architecture, game design, API, testing and Devvit setup |
| `devvit.json` | Devvit app configuration |

## Changelog

- **v3**: Labelled Options menu, simpler default handles, colour-blind-safe hints, server-measured timer
- **v2**: Angle readout, snap and fine control, three-tier hints, practice puzzle, win moment at 95%+, optional sound
- **v1**: Core 3D shadow puzzle, daily rotation of 10 hand-authored puzzles, gallery, streaks

## Contributing

Contributions are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md) first.

## License

See [LICENSE](LICENSE).
