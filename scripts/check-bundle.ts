// After `vite build`: the browser bundle must not contain any hand-authored puzzle data.
import { readdirSync, readFileSync } from 'node:fs';
import { PUZZLES } from '../src/server/puzzles/catalog';

const dir = 'dist/client';
const files = readdirSync(dir).filter((f) => f.endsWith('.js'));
const bundle = files.map((f) => readFileSync(`${dir}/${f}`, 'utf8')).join('\n');
const leaks = PUZZLES.flatMap((p) => [p.description, p.hint, p.title === 'Cat' ? '' : p.title.toLowerCase()])
  .filter((text) => text.length > 6 && bundle.includes(text));
const server = readFileSync('dist/server/index.cjs', 'utf8');
if (!PUZZLES.every((p) => server.includes(p.description))) throw new Error('Server bundle is missing puzzle data');
if (leaks.length) {
  console.error('Puzzle data found in the client bundle:', leaks);
  process.exit(1);
}
console.log(`ok   no puzzle data in ${files.length} client files (${(bundle.length / 1024).toFixed(0)} kB)`);
