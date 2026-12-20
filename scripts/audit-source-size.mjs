import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const baseline = JSON.parse(fs.readFileSync(path.join(root, 'scripts/source-size-baseline.json'), 'utf8'));
// Decimal KB. Size is a maintenance signal, never a merge gate by itself.
const policies = {
  runtime: {preferred: 24000, advisory: 48000, review: 64000, strong: 96000},
  content: {preferred: 48000, advisory: 96000, review: 128000, strong: 192000},
  test: {preferred: 48000, advisory: 96000, review: 128000, strong: 192000},
  docs: {preferred: 12000, advisory: 24000, review: 36000, strong: 48000, root: {preferred: 8000, advisory: 16000, review: 24000, strong: 32000}},
  script: {preferred: 36000, advisory: 72000, review: 96000, strong: 144000},
};
const rows = [];
function category(p) {
  if (p.endsWith('.md')) return 'docs';
  if (p.startsWith('tests/')) return 'test';
  if (p.startsWith('scripts/')) return 'script';
  if (p.startsWith('src/data/')) return 'content';
  return 'runtime';
}
function measure(p) {
  const bytes = fs.statSync(path.join(root, p)).size;
  const lines = fs.readFileSync(path.join(root, p), 'utf8').split('\n').length;
  const kind = category(p);
  const policy = kind === 'docs' && !p.includes('/') ? policies.docs.root : policies[kind];
  const historical = baseline[p] ?? 0;
  const budget = Math.max(policy.advisory, historical + Math.max(12000, Math.ceil(historical * 0.25)));
  const tier = bytes >= policy.strong ? 'strong' : bytes >= policy.review ? 'review' : bytes >= policy.advisory ? 'advisory' : bytes >= policy.preferred ? 'acceptable' : 'preferred';
  rows.push({path: p, bytes, lines, estimatedTokens: Math.ceil(bytes / 4), category: kind, tier, baselineBytes: historical, budget, growthAdvisory: historical > 0 && bytes > budget});
}
function walk(dir) {
  for (const e of fs.readdirSync(path.join(root, dir), {withFileTypes: true})) {
    const p = dir + '/' + e.name;
    if (e.isDirectory()) walk(p);
    else if (e.isFile() && /\.(tsx?|mjs|js|css)$/.test(p)) {
      measure(p);
    }
  }
}
for (const d of ['src', 'tests', 'scripts']) walk(d);
// Only top-level active Markdown, not archive or generated data.
for (const dir of ['', 'docs']) {
  for (const entry of fs.readdirSync(path.join(root, dir), {withFileTypes: true})) {
    if (entry.isFile() && entry.name.endsWith('.md')) {
      const p = dir ? dir + '/' + entry.name : entry.name;
      if (p !== 'docs/MASTER_PRIMITIVE_INVENTORY.md') measure(p);
    }
  }
}
rows.sort((a, b) => b.bytes - a.bytes || a.path.localeCompare(b.path));
const advisories = rows.filter(r => ['advisory', 'review', 'strong'].includes(r.tier) || r.growthAdvisory);
if (process.argv.includes('--json')) {
  // Preserve legacy top-level fields; no size finding is a policy violation.
  console.log(JSON.stringify({budget: policies.runtime.preferred, violations: [], policies, advisories, files: rows}, null, 2));
} else {
  console.table(rows.slice(0, 30));
  if (advisories.length) console.warn('Source size maintenance advisories (non-blocking):\n' + advisories.map(r => `${r.path}: ${r.bytes} bytes (${r.tier}${r.growthAdvisory ? ', above historical headroom' : ''})`).join('\n'));
}
// --check remains accepted for existing CI callers. I/O or malformed input
// errors still fail normally; threshold crossings do not.
