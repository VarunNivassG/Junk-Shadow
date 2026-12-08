# Hackathon submission: Reddit's Game of the Day Hackathon

Deadline: **9 Dec 2026, 07:30 IST** (= 9 Dec 02:00 UTC = 8 Dec 6:00 pm US Pacific). Leave a buffer: finish the upload by the evening of 7 Dec IST.

## What to submit on Devpost
1. **App listing link**: from `developers.reddit.com/apps/<your-app-name>` after `npm run deploy`.
2. **Demo post link**: a public post in a public subreddit you moderate, running the game. Judges score from this post.
3. Optional: the developer satisfaction survey (Best Feedback prize).

## Suggested copy
**Name:** Junk Shadow
**Tagline:** Five scraps. One impossible shadow.
**Short description:** A daily puzzle where you arrange five pieces of household junk under a lamp so their combined shadow becomes today's silhouette. The junk is real and 3D: turn it, tip it, flip it and slide it toward the lamp, and watch its shadow change on the wall. Lock in to see the ridiculous sculpture you built, compare it on your community's gallery wall, and come back tomorrow for a new shadow.
**Built with:** Devvit Web, React, TypeScript, canvas, Redis. Custom 3D shadow-projection engine and software 3D renderer on canvas (no WebGL, no game library).

**Demo post title:** `Junk Shadow #N: cast a Rooster from five scraps (new shadow daily)`
**Demo post body (first comment, optional):** "Daily shadow puzzle. Drag the junk until its shadow matches the reference shape, lock in, and see what you built. Tell us what you named your sculpture."

## Before submitting
- [ ] `npm run check` and `npm run test:e2e` pass.
- [ ] Playtest checklist in `docs/DEVVIT_SETUP.md` completed on Reddit, on desktop and on the phone app.
- [ ] App uploaded privately (not published, not sent to review).
- [ ] Demo post is public, shows the game on first load, and you can play it logged in as a second account.
- [ ] Screenshots from `docs/screenshots/` attached to the Devpost project.
- [ ] README present (the hackathon and Devvit rules both look at it).

## Why it fits the judging criteria
- **Delightful UX:** one-screen mechanic, understood in seconds; four-step coach that reacts to what the player does; the reveal.
- **Polish:** 44px touch targets, reduced-motion support, keyboard controls, error and retry states, 320px phones, validated config.
- **Reddit-y:** a gallery wall of weird sculptures, replies in a pinned thread, streak flair, one shared puzzle per community. Reddit is not the theme.
- **Daily content:** ten hand-validated puzzles, deterministic UTC rotation, scheduled daily post, tomorrow's scraps teased without the answer.

## Known gaps to tell judges honestly
Only ten puzzles are authored, so the rotation repeats every ten days.
