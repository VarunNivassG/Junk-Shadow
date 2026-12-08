# Contributing

1. `npm install`, then `npm run check` must pass before any change is merged.
2. The game engine (`src/shared/game-engine`) is pure TypeScript with no browser or Devvit imports. Keep it that way; both client and server use it.
3. Adding a puzzle: add an entry to `src/server/puzzles/catalog.ts` with a hand-placed `solution`, run `npm run validate-puzzles`, then `npm run preview-solutions` and look at the picture in `preview/out/solutions.svg`. A puzzle that reads as a blob is not finished.
4. Adding a scrap: add polygons to `src/shared/game-engine/objects.ts`. Prefer a distinctive silhouette over a detailed one.
5. Never import `src/server` from `src/client`. `npm run check-bundle` fails the build if puzzle data reaches the browser.
6. Style: type aliases over interfaces, named exports, no type casts.
