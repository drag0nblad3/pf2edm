import { readFileSync, writeFileSync } from 'node:fs';
import { audit } from './shape-audit.mjs';

const [input, output] = process.argv.slice(2);
if (!input || !output || process.argv.length !== 4) {
  throw Error('Usage: node experiments/foundry-compat/run-audit.mjs <source-snapshot.json> <new-report.json>');
}
const report = audit(JSON.parse(readFileSync(input, 'utf8')));
// Never overwrite existing inputs or reports, and never change runtime data.
writeFileSync(output, JSON.stringify(report, null, 2) + '\n', {flag:'wx'});
console.log(JSON.stringify({revision:report.revision, scope:report.scope, counts:report.counts, keyCounts:report.keyCounts, blockers:report.blockerCounts, selectors:report.candidateSelectorCounts},null,2));
