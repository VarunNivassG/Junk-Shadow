# Verification status and known limitations

| Area | Status |
|---|---|
| Shadow engine, scoring, puzzles, server rules | **Code-tested**: 70 unit and service tests, 10/10 puzzles validated, bundle leak check. |
| Full game UI | **Locally tested** in Chromium against a local server: 17 browser checks, phone, small phone and desktop. |
| Devvit config | **Schema-validated** against Reddit's published schema; project builds with the Devvit toolchain. |
| Running inside Reddit | **Not verified.** Needs `devvit login` (your account). The real Devvit client effects, Redis, post creation, pinned comment, scheduler and flair have not run. |

Other limitations:
- Ten puzzles; the rotation repeats.
- The in-browser feed card calls the API for the target silhouette, so it shows "Warming the lamp..." briefly; the Play button always works.
- Comment-as-user posts from the app account for non-owners until the app is approved by Reddit (documented platform behaviour).
- Streak flair needs the app to be allowed to set flair in the subreddit.
- Scores are quantised (0.1 wall units, 0.1 depth, whole degrees), so a drag can never reach "between" two scored positions.
- 3D is a small software renderer on canvas (painter's algorithm), chosen so nothing depends on WebGL inside Reddit's webview. Very concave pieces tipped steeply can show slight face-sorting artifacts; scoring is unaffected because it never uses the drawn image.
- Tilting and turning is by dragging frame handles (or keys); there is no numeric angle entry, so very fine adjustments take a few tries on a phone.
- The ten puzzles were re-authored for 3D by a script that tilts pieces and re-fits them, so each silhouette is close to, not identical with, its original flat design.
- Fonts are bundled from `@fontsource` (OFL licensed). All artwork is original vector code.

- Hint tiers 1 and 2 are computed in the browser, so the server cannot verify them; the reported tier is trusted (only the ghost is server-enforced). They are a badge, not a security boundary.
- Sound uses the Web Audio API and may be blocked by the Reddit webview until a tap; it is off by default.
- There is no dedicated high-contrast switch; the app follows the system `prefers-contrast` setting.
