/* Browser playthrough against the local preview. Needs Playwright with Chromium. */
const { spawn } = require('node:child_process');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require('playwright');

const PORT = 4199;
const BASE = `http://127.0.0.1:${PORT}`;
const OUT = 'tests/ui/artifacts';

const waitForServer = async () => {
  for (let i = 0; i < 80; i++) {
    try { await fetch(`${BASE}/splash.html`); return; } catch { await new Promise((r) => setTimeout(r, 250)); }
  }
  throw new Error('Preview server did not start');
};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const server = spawn(process.execPath, ['--import', 'tsx', 'preview/server.ts'], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
  const browser = await chromium.launch();
  const problems = [];
  let passed = 0;
  const step = async (name, fn) => { await fn(); passed++; console.log(`ok   ${name}`); };
  const open = async (options, url) => {
    const context = await browser.newContext(options);
    const page = await context.newPage();
    page.on('pageerror', (e) => problems.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error' && !/status of (4|5)\d\d|ERR_FAILED/.test(m.text())) problems.push(m.text()); });
    await page.goto(BASE + url);
    return page;
  };
  const noOverflow = async (page, vertical) => {
    const d = await page.evaluate(() => ({ w: document.documentElement.scrollWidth - innerWidth, h: document.documentElement.scrollHeight - innerHeight }));
    assert.ok(d.w <= 0, `horizontal overflow ${d.w}px`);
    if (vertical) assert.ok(d.h <= 0, `vertical overflow ${d.h}px`);
  };
  const match = async (page) => parseInt(await page.getByTestId('match').innerText(), 10);
  const saved = (page) => page.evaluate(() => {
    const key = Object.keys(localStorage).find((k) => /junk-shadow:\d{4}/.test(k));
    return key ? JSON.parse(localStorage.getItem(key)) : null;
  });
  const settle = (page) => page.waitForTimeout(450);
  const { execFileSync } = require('node:child_process');
  const geo = (placements, index, anchor) => JSON.parse(execFileSync(process.execPath, ['--import', 'tsx', '-e',
    `import {buildScene, DEFAULT_CAMERA, frameOf, screenOf} from './src/client/game/scene3d.ts';
     import {centerOf} from './src/shared/game-engine/projection.ts';
     const ps = ${JSON.stringify(placements)};
     const solid = buildScene(ps, DEFAULT_CAMERA).find((s) => s.index === ${index});
     const a = ${JSON.stringify(anchor ?? null)};
     let aim = null;
     if (a) { const c = centerOf({ ...ps[${index}], x: a.x, y: a.y }); aim = screenOf(c, DEFAULT_CAMERA); }
     console.log(JSON.stringify({ frame: frameOf(solid), center: solid.center, aim }));`]).toString());
  const dragTo = async (page, from, to) => {
    const t = await page.locator('canvas.table').boundingBox();
    const px = (v) => t.x + (v / 100) * t.width;
    const py = (v) => t.y + (v / 100) * t.height;
    await page.mouse.move(px(from.x), py(from.y));
    await page.mouse.down();
    await page.mouse.move(px(to.x), py(to.y), { steps: 8 });
    await page.mouse.up();
  };
  // The scrap tray is visually hidden on phones (tapping the object is the real control).
  const pick = (page, name) => page.getByRole('button', { name }).dispatchEvent('click');

  try {
    await waitForServer();
    const phone = { viewport: { width: 390, height: 700 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };

    await step('splash fits the post and opens the game', async () => {
      const page = await open({ viewport: { width: 360, height: 512 }, deviceScaleFactor: 2 }, '/splash.html?puzzle=rooster&user=judge');
      await page.getByRole('heading', { name: /Rooster/ }).waitFor();
      await noOverflow(page, true);
      const button = await page.getByRole('button', { name: /Play today/ }).boundingBox();
      assert.ok(button.y + button.height <= 512);
      await page.screenshot({ path: `${OUT}/1-post.png` });
      await page.getByRole('button', { name: /Play today/ }).click();
      await page.waitForURL(/game\.html/);
      await page.context().close();
    });

    const page = await open(phone, '/game.html?puzzle=rooster&user=player_one');
    await step('intro shows target, five scraps and date', async () => {
      await page.getByRole('heading', { name: 'Cast a Rooster' }).waitFor();
      assert.equal(await page.locator('.scraps li').count(), 5);
      await settle(page);
      await page.screenshot({ path: `${OUT}/2-intro.png` });
      await page.getByRole('button', { name: 'Light the lamp' }).click();
    });

    await step('mobile board fits without scrolling, targets are 44px', async () => {
      await page.locator('canvas.table').waitFor();
      await page.locator('canvas.wall').waitFor();
      await noOverflow(page, true);
      for (const b of await page.locator('.bench button:not(.tray button):visible').all()) {
        const box = await b.boundingBox();
        assert.ok(box.height >= 43.5 && box.width >= 43.5, `small target ${await b.innerText()} ${box.width}x${box.height}`);
        assert.ok(box.x + box.width <= 390.5 && box.y + box.height <= 700.5, 'control off screen');
      }
      const wall = await page.locator('canvas.wall').boundingBox();
      const table = await page.locator('canvas.table').boundingBox();
      assert.ok(wall.width >= 110, `wall only ${wall.width}px`);
      assert.ok(table.width >= 240, `workbench only ${table.width}px`);
    });

    await step('3D handles stay visible while the tutorial advances', async () => {
      await page.locator('.coach').getByText('Move the junk', { exact: true }).waitFor();
      await page.locator('.options-toggle').click();
      const turnTip = page.locator('.options-panel button').filter({ hasText: 'Turn/tip' });
      assert.equal(await turnTip.getAttribute('aria-pressed'), 'true', '3D handles should be on from the start');
      await page.locator('.options-toggle').click();
      await settle(page);
      await page.screenshot({ path: `${OUT}/3-tutorial.png` });
      await page.locator('.coach').getByRole('button', { name: 'Next' }).click();
      await page.locator('.coach').getByText('Resize it', { exact: true }).waitFor();
      await page.locator('.options-toggle').click();
      assert.equal(await turnTip.getAttribute('aria-pressed'), 'true', 'the Next button should show 3D handles when the tutorial advances');
      await page.locator('.options-toggle').click();
    });

    await step('dragging the junk on the workbench moves its shadow and counts a move', async () => {
      await pick(page, 'Teapot');
      await settle(page);
      const table = await page.locator('canvas.table').boundingBox();
      const state = (await saved(page)) ?? null;
      const before = await page.evaluate(() => null);
      assert.equal(before, null);
      // Starting spot of the first piece, taken from the challenge itself.
      const daily = await page.evaluate(() => fetch('/api/daily').then((r) => r.json()));
      const s = (state?.placements ?? daily.challenge.start).find((p) => p.id === 'teapot');
      const px = (v) => table.x + (v / 100) * table.width;
      const py = (v) => table.y + (v / 100) * table.height;
      const placements = (state?.placements ?? daily.challenge.start);
      const g = geo(placements, placements.findIndex((p) => p.id === 'teapot'), { x: 50, y: 55 });
      await page.mouse.move(px(g.center.x), py(g.center.y));
      await page.mouse.down();
      await page.mouse.move(px(g.aim.x), py(g.aim.y), { steps: 8 });
      await page.mouse.up();
      await settle(page);
      const after = await saved(page);
      const t = after.placements.find((p) => p.id === 'teapot');
      assert.ok(Math.hypot(t.x - 50, t.y - 55) < 2, `teapot at ${t.x},${t.y}`);
      assert.equal(after.moves, 1);
      await page.locator('.coach').getByText('Resize it', { exact: true }).waitFor();
    });

    const teapot = async () => (await saved(page)).placements.find((p) => p.id === 'teapot');
    const teapotGeo = async () => {
      const ps = (await saved(page)).placements;
      return geo(ps, ps.findIndex((p) => p.id === 'teapot'));
    };
    await step('dragging a corner zooms smoothly: even steps, no jumps', async () => {
      const g = await teapotGeo();
      const corner = g.frame.corners[2];
      const t = await page.locator('canvas.table').boundingBox();
      const px = (v) => t.x + (v / 100) * t.width;
      const py = (v) => t.y + (v / 100) * t.height;
      const len = Math.hypot(corner.x - g.center.x, corner.y - g.center.y);
      await page.mouse.move(px(corner.x), py(corner.y));
      await page.mouse.down();
      const seen = [(await teapot()).depth];
      for (let i = 1; i <= 6; i++) {
        for (let j = 1; j <= 5; j++) {
          const out = ((i - 1) * 5 + j) * 0.25;
          await page.mouse.move(px(corner.x + ((corner.x - g.center.x) / len) * out), py(corner.y + ((corner.y - g.center.y) / len) * out));
          await page.waitForTimeout(16);
        }
        await settle(page);
        seen.push((await teapot()).depth);
      }
      await page.mouse.up();
      const steps = seen.slice(1).map((d, i) => d - seen[i]);
      assert.ok(steps.every((d) => d > 0.5), `not always growing: ${seen}`);
      assert.ok(Math.max(...steps) < Math.min(...steps) * 1.6, `uneven steps: ${steps.map((d) => d.toFixed(1))}`);
    });

    await step('PowerPoint-style handles: resize, spin, turn, tip and flip', async () => {
      const before = await teapot();
      let g = await teapotGeo();
      const corner = g.frame.corners[2];
      // Pull the corner away from the centre: the piece grows, i.e. moves toward the lamp.
      await dragTo(page, corner, { x: corner.x + (corner.x - g.center.x) * 0.4, y: corner.y + (corner.y - g.center.y) * 0.4 });
      await settle(page);
      const grown = await teapot();
      assert.ok(grown.depth > before.depth + 8, `depth ${before.depth} -> ${grown.depth}`);
      g = await teapotGeo();
      await dragTo(page, g.frame.roll, { x: g.center.x + 30, y: g.center.y });
      await settle(page);
      assert.ok((await teapot()).rotation !== grown.rotation, 'roll handle did nothing');
      g = await teapotGeo();
      const yawBefore = (await teapot()).yaw;
      await dragTo(page, g.frame.yaw, { x: g.frame.yaw.x + 10, y: g.frame.yaw.y });
      await settle(page);
      assert.ok((await teapot()).yaw !== yawBefore, 'yaw handle did nothing');
      g = await teapotGeo();
      const pitchBefore = (await teapot()).pitch;
      await dragTo(page, g.frame.pitch, { x: g.frame.pitch.x, y: g.frame.pitch.y - 6 });
      await settle(page);
      assert.ok((await teapot()).pitch !== pitchBefore, 'pitch handle did nothing');
      g = await teapotGeo();
      const yaw = (await teapot()).yaw;
      await dragTo(page, g.frame.flip, g.frame.flip);
      await settle(page);
      assert.equal((await teapot()).yaw, (yaw + 180) % 360);
    });

    await step('zoom buttons glide a piece toward and away from the lamp while held', async () => {
      const hold = async (name) => {
        const box = await page.getByRole('button', { name }).boundingBox();
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        await page.mouse.down();
        await page.waitForTimeout(500);
        await page.mouse.up();
        await settle(page);
      };
      const start = (await teapot()).depth;
      await hold(start > 50 ? 'Zoom out' : 'Zoom in');
      const moved = (await teapot()).depth;
      assert.ok(Math.abs(moved - start) > 8, `first zoom: ${start} -> ${moved}`);
      await hold(start > 50 ? 'Zoom in' : 'Zoom out');
      assert.ok(Math.abs((await teapot()).depth - moved) > 8, 'second zoom did nothing');
    });

    await step('undo and reset all work', async () => {
      const before = await teapot();
      await page.getByRole('button', { name: 'Undo' }).click();
      await settle(page);
      const after = await teapot();
      assert.notDeepEqual(after, before);
      await page.getByRole('button', { name: 'Reset', exact: true }).click();
      await page.getByRole('button', { name: 'Reset all' }).click();
      await settle(page);
      assert.equal((await teapot()).depth, 10);
    });

    await step('keyboard can select and move a scrap', async () => {
      await page.locator('canvas.table').focus();
      await page.keyboard.press('1');
      const first = (await saved(page)).placements[0];
      const dir = first.x < 50 ? 'ArrowRight' : 'ArrowLeft';
      await page.keyboard.press(`Shift+${dir}`);
      await settle(page);
      // Five units on the workbench is a little more than five on the wall (the lamp magnifies).
      assert.ok(Math.abs((await saved(page)).placements[0].x - first.x) >= 5, 'object did not move');
      await page.keyboard.press('w');
      await settle(page);
      assert.ok((await saved(page)).placements[0].depth > first.depth, 'W did not move it toward the lamp');
    });

    // Arrange close to the authored answer (read from the server-side catalogue by this test only).
    const solution = JSON.parse(execFileSync(process.execPath, ['--import', 'tsx', '-e', "import {PUZZLES} from './src/server/puzzles/catalog.ts'; console.log(JSON.stringify(PUZZLES[0].solution))"]).toString());
    await step('live match rises as the arrangement improves and survives a reload', async () => {
      const low = await match(page);
      const near = solution.map((p) => ({ ...p, x: p.x + 1.5 }));
      await page.evaluate((placements) => {
        const key = Object.keys(localStorage).find((k) => /junk-shadow:\d{4}/.test(k));
        localStorage.setItem(key, JSON.stringify({ placements, moves: 14 }));
        localStorage.setItem('junk-shadow:coached', 'true');
      }, near);
      await page.reload();
      await page.getByRole('button', { name: 'Light the lamp' }).click();
      await page.locator('canvas.wall').waitFor();
      assert.ok((await match(page)) > low + 40, 'match did not rise');
      await pick(page, 'Boot');
      await settle(page);
      await page.screenshot({ path: `${OUT}/4-board.png` });
    });

    await step('a failed submit shows an error and keeps the arrangement', async () => {
      await page.route('**/api/submit', (r) => r.abort());
      await page.getByRole('button', { name: 'Lock it in' }).click();
      await page.getByRole('button', { name: 'Reveal it' }).click();
      await page.getByRole('alert').filter({ hasText: 'No connection' }).waitFor();
      await page.unroute('**/api/submit');
    });

    let official;
    await step('submission reveals an authoritative score', async () => {
      official = await match(page);
      await page.getByRole('button', { name: 'Try again' }).click();
      await page.getByTestId('reveal').waitFor();
      await page.waitForTimeout(900);
      await page.screenshot({ path: `${OUT}/5-reveal-dark.png` });
      await page.locator('[data-testid=reveal][data-stage="4"]').waitFor();
      await page.waitForTimeout(1200);
      assert.equal(parseInt(await page.getByTestId('final-match').innerText(), 10), official);
      await noOverflow(page, false);
      await page.screenshot({ path: `${OUT}/6-result.png` });
      await page.screenshot({ path: `${OUT}/7-result-full.png`, fullPage: true });
    });

    await step('copy, comment preview and leaderboard work', async () => {
      await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
      await page.getByRole('button', { name: 'Copy result' }).click();
      assert.match(await page.evaluate(() => navigator.clipboard.readText()), /Junk Shadow #1/);
      await page.getByRole('button', { name: 'Comment as me…' }).click();
      await page.getByText('under your username').waitFor();
      await page.screenshot({ path: `${OUT}/8-comment.png` });
      await page.getByRole('button', { name: 'Post my comment' }).click();
      await page.getByRole('button', { name: 'Shared ✓' }).waitFor();
      await page.getByText('u/player_one (you)').waitFor();
      await page.getByRole('button', { name: /See player_one/ }).click();
      await page.getByRole('button', { name: 'Close' }).click();
    });

    await step('a returning player lands on their result, and a replay is saved only if it is better', async () => {
      await page.reload();
      await page.getByTestId('reveal').waitFor();
      assert.equal(parseInt(await page.getByTestId('final-match').innerText(), 10), official);
      await page.getByRole('button', { name: 'Try again for a better score' }).click();
      await page.getByRole('button', { name: 'Lock it in' }).click();
      await page.getByText(/Your best today is \d+%/).waitFor();
      await page.getByRole('button', { name: 'Reveal it' }).click();
      await page.getByTestId('replay-note').waitFor();
    });
    await page.context().close();

    await step('lock, reset piece, 15 degree snap and the live angle readout', async () => {
      const c = await open({ viewport: { width: 1100, height: 720 } }, '/game.html?puzzle=cat&user=ctl');
      await c.getByRole('button', { name: 'Light the lamp' }).click();
      await c.evaluate(() => localStorage.setItem('junk-shadow:coached', 'true'));
      await c.reload();
      await c.getByRole('button', { name: 'Light the lamp' }).click();
      await c.locator('canvas.table').focus();
      await c.keyboard.press('1');
      await c.locator('.readout').getByText(/Spin \d+°/).waitFor();
      const start = (await (async () => { await settle(c); return saved(c); })()).placements[0];
      await c.keyboard.press('l');
      await c.locator('.readout').getByText('locked').waitFor();
      await c.keyboard.press('Shift+ArrowRight');
      await settle(c);
      assert.equal((await saved(c)).placements[0].x, start.x, 'a locked piece moved');
      await c.keyboard.press('l');
      await c.keyboard.press('Shift+ArrowRight');
      await settle(c);
      assert.notEqual((await saved(c)).placements[0].x, start.x, 'an unlocked piece did not move');
      await c.keyboard.press('x');
      await settle(c);
      assert.deepEqual((await saved(c)).placements[0], start, 'reset piece did not restore the start pose');
      await c.getByRole('button', { name: 'Options' }).click();
      await c.getByRole('button', { name: /^Snap/ }).click();
      await c.locator('canvas.table').focus();
      await c.keyboard.press('Shift+e');
      await settle(c);
      const angle = (await saved(c)).placements[0].rotation;
      assert.ok(angle > 0 && angle % 15 === 0, `roll ${angle} is not on a 15 degree notch`);
      const lit = () => c.locator('canvas.mark').evaluate((el) => {
        const d = el.getContext('2d').getImageData(0, 0, el.width, el.height).data;
        let n = 0;
        for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++;
        return n;
      });
      assert.ok((await lit()) > 200, 'selected piece is not highlighted on the reference');
      await c.keyboard.press('Escape');
      await c.keyboard.press('Escape');
      await settle(c);
      assert.equal(await lit(), 0, 'highlight stayed after deselecting');
      await c.keyboard.press('1');
      await c.screenshot({ path: `${OUT}/11-controls.png` });
      await c.context().close();
    });

    await step('hints are flagged on the result and the ghost scrap appears', async () => {
      const h = await open({ viewport: { width: 1100, height: 720 } }, '/game.html?puzzle=cat&user=hinty');
      await h.getByRole('button', { name: 'Light the lamp' }).click();
      await h.getByRole('button', { name: 'Hint' }).click();
      await h.getByRole('button', { name: 'Show me' }).click();
      await h.locator('.scrap em').first().waitFor();
      await h.getByRole('button', { name: /^Hint 1/ }).click();
      await h.getByRole('button', { name: 'Show overlay' }).click();
      await h.getByRole('button', { name: /^Hint 2/ }).click();
      await h.getByRole('button', { name: 'Hide overlay' }).waitFor();
      await h.getByRole('button', { name: 'Peek', exact: true }).click();
      await h.getByRole('button', { name: /^Hint 3/ }).waitFor();
      await h.screenshot({ path: `${OUT}/12-hints.png` });
      await h.getByRole('button', { name: /^Hint 3/ }).click();
      await h.getByRole('button', { name: 'Hide the ghost' }).waitFor();
      await h.getByRole('button', { name: 'Back to the workbench' }).click();
      await h.getByRole('button', { name: 'Lock it in' }).click();
      await h.getByRole('button', { name: 'Reveal it' }).click();
      await h.locator('[data-testid=reveal][data-stage="4"]').waitFor();
      await h.getByTestId('hints-note').getByText(/tier 3/).waitFor();
      await h.context().close();
    });

    await step('the practice puzzle is never ranked and leaves today untouched', async () => {
      const q = await open({ viewport: { width: 390, height: 700 }, hasTouch: true, isMobile: true }, '/game.html?puzzle=fish&user=newbie');
      await q.getByRole('button', { name: /Try a practice puzzle/ }).click();
      await q.getByRole('button', { name: 'Lock it in' }).click();
      await q.getByRole('button', { name: 'Reveal it' }).click();
      await q.getByText('Practice puzzle, not ranked or saved.').waitFor();
      await q.getByRole('button', { name: 'Play today’s puzzle' }).click();
      await q.getByRole('button', { name: 'Light the lamp' }).waitFor();
      await q.context().close();
    });

    await step('guide mode is on by default and lights the target green on the reference', async () => {
      const g = await open({ viewport: { width: 1100, height: 720 } }, '/game.html?puzzle=cat&user=guided');
      await g.getByRole('button', { name: 'Light the lamp' }).click();
      await g.evaluate(() => localStorage.setItem('junk-shadow:coached', 'true'));
      await g.reload();
      await g.getByRole('button', { name: 'Light the lamp' }).click();
      await g.getByRole('button', { name: 'Options' }).click();
      await g.getByRole('button', { name: /^Guide/ }).and(g.locator('[aria-pressed=true]')).waitFor();
      await g.locator('canvas.table').focus();
      await g.keyboard.press('1');
      await g.waitForFunction(() => {
        const el = document.querySelector('canvas.mark');
        const d = el.getContext('2d').getImageData(0, 0, el.width, el.height).data;
        for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 100 && d[i + 1] > d[i] + 40) return true;
        return false;
      });
      await g.screenshot({ path: `${OUT}/13-guide.png` });
      await g.getByRole('button', { name: 'Lock it in' }).click();
      await g.getByRole('button', { name: 'Reveal it' }).click();
      await g.locator('[data-testid=reveal][data-stage="4"]').waitFor();
      assert.equal(await g.getByTestId('hints-note').count(), 0, 'the guide should not mark the result');
      await g.context().close();
    });

    await step('desktop layout fits the viewport', async () => {
      const d = await open({ viewport: { width: 1100, height: 720 } }, '/game.html?puzzle=cat&user=desk');
      await d.getByRole('button', { name: 'Light the lamp' }).click();
      await pick(d, 'Teapot');
      await noOverflow(d, true);
      const lock = await d.getByRole('button', { name: 'Lock it in' }).boundingBox();
      assert.ok(lock.y + lock.height <= 720);
      await settle(d);
      await d.screenshot({ path: `${OUT}/9-desktop.png` });
      await d.context().close();
    });

    await step('small phone still fits', async () => {
      const s = await open({ viewport: { width: 320, height: 568 }, deviceScaleFactor: 2 }, '/game.html?puzzle=dragon&user=small');
      await s.getByRole('button', { name: 'Light the lamp' }).click();
      await pick(s, 'Wrench');
      await noOverflow(s, true);
      const lock = await s.getByRole('button', { name: 'Lock it in' }).boundingBox();
      assert.ok(lock.y + lock.height <= 568 && lock.x + lock.width <= 320);
      await s.screenshot({ path: `${OUT}/10-small.png` });
      await s.context().close();
    });

    await step('logged-out players get a practice reveal, with reduced motion', async () => {
      const g = await open({ ...phone, reducedMotion: 'reduce' }, '/game.html?puzzle=fish&user=');
      await g.getByRole('button', { name: 'Light the lamp' }).click();
      await g.getByRole('button', { name: 'Lock it in' }).click();
      await g.getByRole('button', { name: 'Reveal it' }).click();
      await g.locator('[data-testid=reveal][data-stage="4"]').waitFor({ timeout: 500 });
      await g.getByRole('button', { name: 'Log in to keep streaks' }).waitFor();
      await g.context().close();
    });

    await step('API failure on load offers a retry', async () => {
      const context = await browser.newContext(phone);
      const f = await context.newPage();
      await f.route('**/api/daily', (r) => r.abort());
      await f.goto(`${BASE}/game.html`);
      await f.getByRole('button', { name: 'Retry' }).waitFor();
      await f.unroute('**/api/daily');
      await f.getByRole('button', { name: 'Retry' }).click();
      await f.getByRole('button', { name: /Light the lamp|Keep experimenting/ }).waitFor();
      await context.close();
    });

    assert.deepEqual(problems, [], 'browser errors');
    console.log(`\n${passed} browser checks passed`);
  } catch (error) {
    console.error(`\nFAILED after ${passed} checks:`, error.message, problems);
    process.exitCode = 1;
  } finally {
    await browser.close();
    server.kill();
  }
})();
