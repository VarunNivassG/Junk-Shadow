// Development only. Renders every authored solution to preview/out/solutions.svg for inspection.
import { mkdirSync, writeFileSync } from 'node:fs';
import { PUZZLES } from '../src/server/puzzles/catalog';
import { OBJECTS } from '../src/shared/game-engine/objects';
import { projectObject } from '../src/shared/game-engine/projection';
import type { Component } from '../src/shared/game-engine/types';

const colour = process.argv.includes('--colour');
const path = (c: Component) =>
  c.map((r) => `M${r.map((p) => `${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join('L')}Z`).join('');

const cells = PUZZLES.map((p, i) => {
  const shapes = p.solution
    .flatMap((s) => projectObject(OBJECTS[s.id], s).map((c) => `<path fill-rule="evenodd" fill="${colour ? OBJECTS[s.id].color : '#171717'}" d="${path(c)}"/>`))
    .join('');
  return `<g transform="translate(${(i % 5) * 104},${Math.floor(i / 5) * 114})"><rect width="100" height="110" fill="#f3ebdd"/>${shapes}<text x="50" y="107" text-anchor="middle" font-size="6">${i + 1}. ${p.title}</text></g>`;
}).join('');

mkdirSync('preview/out', { recursive: true });
writeFileSync('preview/out/solutions.svg', `<svg xmlns="http://www.w3.org/2000/svg" width="1560" height="${Math.ceil(PUZZLES.length / 5) * 342}" viewBox="0 0 520 ${Math.ceil(PUZZLES.length / 5) * 114}">${cells}</svg>`);
console.log(`Wrote preview/out/solutions.svg (${PUZZLES.length} puzzles)`);
