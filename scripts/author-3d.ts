/**
 * One-off authoring helper: takes each puzzle's flat reference arrangement, tips and turns a
 * couple of pieces, then hill-climbs the rest so the new shadow still looks like the old
 * silhouette. Prints the new solutions; paste them into catalog.ts. Not used at runtime.
 */
import { OBJECTS } from '../src/shared/game-engine/objects';
import { iou } from '../src/shared/game-engine/scoring';
import { shadowMask } from '../src/shared/game-engine/puzzle';
import { normalizeTransform } from '../src/shared/game-engine/transforms';
import type { Placement } from '../src/shared/game-engine/types';
import { PUZZLES } from '../src/server/puzzles/catalog';
import { validatePuzzle } from '../src/server/puzzles/validate';

const rand = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};

const climb = (start: Placement[], goal: ReturnType<typeof shadowMask>, free: (keyof Placement)[]) => {
  let best = start.map((p) => normalizeTransform(p));
  let score = iou(shadowMask(best), goal);
  const steps: Record<string, number> = { x: 1.5, y: 1.5, depth: 4, rotation: 5 };
  for (let round = 0; round < 40; round++) {
    let improved = false;
    for (let i = 0; i < best.length; i++) {
      for (const key of free) {
        for (const dir of [-1, 1]) {
          const cur = best[i];
          if (!cur) continue;
          const trial = best.map((p, k) => (k === i ? normalizeTransform({ ...p, [key]: (p[key] as number) + dir * (steps[key] ?? 1) }) : p));
          const s = iou(shadowMask(trial), goal);
          if (s > score + 1e-6) { best = trial; score = s; improved = true; }
        }
      }
    }
    if (!improved) for (const k of Object.keys(steps)) steps[k] = (steps[k] ?? 1) / 2;
    if (!improved && (steps.x ?? 1) < 0.4) break;
  }
  return { best, score };
};

const out: string[] = [];
PUZZLES.forEach((puzzle, n) => {
  if (process.env.ONLY && puzzle.id !== process.env.ONLY) return;
  const goal = shadowMask(puzzle.solution);
  const r = rand(100 + n * 17);
  const order = [...puzzle.solution].sort((a, b) => OBJECTS[b.id].thickness - OBJECTS[a.id].thickness);
  let chosen: { placements: Placement[]; score: number } | null = null;
  for (let attempt = 0; attempt < 150 && !chosen; attempt++) {
    const picks = new Set([order[0]?.id, order[1 + Math.floor(r() * 2)]?.id]);
    const tilted = puzzle.solution.map((p) => {
      if (!picks.has(p.id)) return p;
      const sign = r() > 0.5 ? 1 : -1;
      const yaw = Math.round(24 + r() * 22) * sign;
      const pitch = r() > 0.5 ? Math.round(14 + r() * 20) * (r() > 0.5 ? 1 : -1) : 0;
      return { ...p, yaw: (p.yaw + yaw + 360) % 360, pitch: (pitch + 360) % 360 };
    });
    const { best, score } = climb(tilted, goal, ['x', 'y', 'depth', 'rotation']);
    const report = validatePuzzle({ ...puzzle, solution: best });
    if (report.problems.length === 0 && score > 0.88) chosen = { placements: best, score };
  }
  if (!chosen) { console.error(`${puzzle.id}: no tilt found`); return; }
  console.error(`${puzzle.id}: similarity to flat reference ${Math.round(chosen.score * 100)}%`);
  out.push(`// ${puzzle.id}\n` + chosen.placements.map((p) =>
    `      { id: '${p.id}', x: ${p.x}, y: ${p.y}, rotation: ${p.rotation}, pitch: ${p.pitch}, yaw: ${p.yaw}, depth: ${p.depth} },`).join('\n'));
});
console.log(out.join('\n'));
