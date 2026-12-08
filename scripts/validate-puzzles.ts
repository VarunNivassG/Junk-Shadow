import { PUZZLES } from '../src/server/puzzles/catalog';
import { validateCatalog } from '../src/server/puzzles/validate';

const reports = validateCatalog(PUZZLES);
for (const r of reports) {
  console.log(`${r.problems.length ? 'FAIL' : 'ok  '} ${r.id.padEnd(11)} reference ${r.referenceScore}%  start ${r.startScore}%  target ${r.targetPixels}px`);
  for (const p of r.problems) console.log(`     - ${p}`);
}
const failed = reports.filter((r) => r.problems.length).length;
console.log(`${reports.length - failed}/${reports.length} puzzles valid`);
process.exit(failed ? 1 : 0);
