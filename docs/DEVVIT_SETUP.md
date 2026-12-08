# Devvit setup

Built on Reddit's `devvit-template-react` (Devvit Web, `@devvit/web`, CLI 0.15.x, Node 22). `devvit.json` was validated against Reddit's published JSON schema.

## First time
```bash
nvm use && npm install
npx devvit login                      # opens a browser; needs your Reddit account
```
Create a small private test subreddit (reddit.com/subreddits/create) if you do not have one.

## Playtest on Reddit
```bash
npx devvit playtest r/your_test_subreddit
```
Open the URL it prints. In the subreddit, use the **...** menu: *Junk Shadow: post today's puzzle*.

## Playtest checklist (not yet done; needs your account)
- [ ] Feed card renders and "Play today's puzzle" expands the game.
- [ ] A puzzle loads, dragging and sliders work on desktop and in the mobile app.
- [ ] Lock in saves; reload shows the result; a second device shows the same result.
- [ ] Leaderboard shows your name.
- [ ] "Comment as me" posts to the pinned thread. During playtest this posts from your account only if you are the app owner, otherwise from the app account (documented Devvit behaviour for unapproved apps).
- [ ] Streak flair sets (the app account must be able to set flair in that subreddit).
- [ ] Daily scheduled post appears after 00:00 UTC.

## Upload (private app listing, no publishing)
```bash
npm run deploy      # runs npm run check, then devvit upload
```
Do **not** run `devvit publish`. The hackathon only needs the uploaded app listing and a public demo post. If `junk-shadow` is already taken, change `name` in `devvit.json` (max 16 characters, lowercase, dashes).

## Permissions
`redis: true`; `reddit.enable: true`; `reddit.asUser: ["SUBMIT_COMMENT"]` for the optional score comment. No HTTP fetch, no external services.
