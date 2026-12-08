# Testing

```bash
npm run check      # type-check, lint, unit tests, puzzle validation, build, bundle check
npm run test:e2e   # builds the local preview and drives it with Chromium (17 checks)
```

## Unit and service tests (`tests/`, 65 tests, Vitest)
- **geometry/**: translate, rotate, flip, scale, limits and quantisation (including pitch and yaw), holes, capsules.
- **projection/**: magnification bounds, similar-triangle formula, shadow grows toward the lamp in proportion to k, anchor lands where specified, per-axis rotations, edge-on pieces still cast a shadow (thickness), side walls are built, depth slides along the light ray, flip mirrors.
- **rasterizer/**: single, multiple, overlapping, hole, outside, clipped, degenerate and NaN polygons; determinism; mask encode/decode.
- **scoring/**: exact 100, partial overlap, none, extra spill, empty masks, size mismatch, labels and stars.
- **puzzles/**: every puzzle validates, all 12 scraps are used, public challenge has no solution, deterministic rotation within a UTC day, date validation.
- **backend/**: valid and invalid submissions (range, quantisation, duplicates, wrong count, bad name index, wrong scraps, bad JSON, logged out), duplicate and concurrent submissions, closed days and the 10-minute grace, wrong post date, Redis failure without leaking details, transaction that never applies, leaderboard ranking and tie-break, spoiler protection, UTC streaks, data deletion, pinned-thread comments (once, after a result, failure recovery, deletion handling).

## Browser playthrough (`tests/ui/e2e.cjs`)
Runs against `preview/server.ts`, the real API and game rules on an in-memory store, with `@devvit/web/client` replaced by a stub. It checks: feed card fits and opens the game; intro; phone layout with no overflow and 44px targets; tutorial; dragging; frame handles (resize, turn, flip); undo, reset piece and reset all; keyboard control; match rising and surviving a reload; failed submit keeps your work; reveal score equals the server score; copy, comment preview, gallery; returning player; practice replays; desktop and 320 x 568 layouts; logged-out reduced-motion reveal; API failure with retry. It fails on any console error.

## Not covered
Anything that needs Reddit itself: the real `@devvit/web/client` effects (expanded mode, toasts, `canRunAsUser`), real Redis, `submitCustomPost`, the pinned comment, the scheduler and flair. See `docs/DEVVIT_SETUP.md` for the manual playtest checklist.
