#!/usr/bin/env node
// Live read-only query tool for remaining partial compiled spells and
// primitive-spell-actions manualFollowups. Use with docs/SPELL_COMPLETION_TRACKER.md
// so agents can refresh counts or list remaining work without reading giant JSONs.
import fs from 'node:fs';

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const valueOf = (name) => {
  const i = args.indexOf(name);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : undefined;
};

const ce = JSON.parse(fs.readFileSync('src/data/compendium/compiled-entries.json', 'utf8'));
const psa = JSON.parse(fs.readFileSync('src/data/compendium/primitive-spell-actions.json', 'utf8')).records;
const spells = fs.readFileSync('data/pf2e-source/spells-001.jsonl', 'utf8')
  .trim()
  .split('\n')
  .map((l) => JSON.parse(l));
const byId = new Map(spells.map((s) => [s.id, s]));

const rows = new Map();
let compiledAutomated = 0;
for (const e of ce) {
  if (e.sourceKind !== 'spell') continue;
  if (e.status === 'automated') {
    compiledAutomated++;
    continue;
  }
  if (e.status !== 'partial') continue;
  const s = byId.get(e.sourceId);
  const traits = s?.system?.traits?.value ?? [];
  const cantrip = traits.includes('cantrip');
  const rank = cantrip ? 0 : (s?.system?.level?.value ?? 99);
  const license = s?.system?.publication?.license ?? (s?.system?.publication?.remaster ? 'ORC' : 'OGL');
  rows.set(e.sourceId, {
    id: e.sourceId,
    name: s?.name ?? e.actions?.[0]?.source?.name ?? e.sourceId,
    rank,
    focus: traits.includes('focus'),
    license,
    sources: ['compiled-partial'],
    clauses: e.unresolvedClauses.map((c) => c.replace(/^Not played:\s*/, '')),
  });
}

let psaClean = 0;
for (const r of psa) {
  if (!r.manualFollowups?.length) {
    psaClean++;
    continue;
  }
  const baseId = r.sourceId.split('#')[0];
  const s = byId.get(baseId);
  const license = s?.system?.publication?.license ?? (s?.system?.publication?.remaster ? 'ORC' : 'OGL');
  const existing = rows.get(r.sourceId);
  if (existing) {
    existing.sources.push('psa-manual');
    for (const c of r.manualFollowups) {
      if (!existing.clauses.includes(c)) existing.clauses.push(c);
    }
  } else {
    rows.set(r.sourceId, {
      id: r.sourceId,
      name: r.name,
      rank: r.baseRank,
      focus: !!r.focus,
      license,
      sources: ['psa-manual'],
      clauses: [...r.manualFollowups],
    });
  }
}

const all = [...rows.values()];
const summarize = (list) => ({
  total: list.length,
  orc: list.filter((x) => x.license === 'ORC').length,
  ogl: list.filter((x) => x.license !== 'ORC').length,
  compiledPartial: list.filter((x) => x.sources.includes('compiled-partial')).length,
  psaManual: list.filter((x) => x.sources.includes('psa-manual')).length,
});

if (flag('--summary') || (!flag('--list') && args.length === 0)) {
  const bands = {
    'R0-3': summarize(all.filter((x) => x.rank <= 3)),
    'R4-6': summarize(all.filter((x) => x.rank >= 4 && x.rank <= 6)),
    'R7-10': summarize(all.filter((x) => x.rank >= 7)),
    All: summarize(all),
  };
  console.log(`Automated compiled spells: ${compiledAutomated} | Clean PSA programs (0 manualFollowups): ${psaClean}`);
  console.log('Remaining partial / manualFollowups spells:');
  for (const [label, s] of Object.entries(bands)) {
    console.log(
      `  ${label.padEnd(5)} | total=${String(s.total).padStart(3)} | ORC=${String(s.orc).padStart(3)} | OGL=${String(s.ogl).padStart(3)} | compiled-partial=${String(s.compiledPartial).padStart(2)} | psa-manual=${String(s.psaManual).padStart(3)}`,
    );
  }
}

if (flag('--list')) {
  const range = valueOf('--rank');
  let minRank = 0;
  let maxRank = 10;
  if (range) {
    const [a, b] = range.split('-').map(Number);
    minRank = Number.isFinite(a) ? a : 0;
    maxRank = Number.isFinite(b) ? b : minRank;
  }
  const orcOnly = flag('--orc');
  const oglOnly = flag('--ogl');
  const srcFilter = valueOf('--source');
  const limit = Number(valueOf('--limit') ?? 50);

  const filtered = all
    .filter((x) => x.rank >= minRank && x.rank <= maxRank)
    .filter((x) => (!orcOnly || x.license === 'ORC') && (!oglOnly || x.license !== 'ORC'))
    .filter((x) => !srcFilter || x.sources.some((s) => s.includes(srcFilter)))
    .sort((a, b) => a.rank - b.rank || (a.license === 'ORC' ? -1 : 1) - (b.license === 'ORC' ? -1 : 1) || a.name.localeCompare(b.name));

  console.log(`Matching spells: ${filtered.length} (showing up to ${limit})`);
  for (const x of filtered.slice(0, limit)) {
    console.log(`${x.id} | R${x.rank}${x.focus ? 'F' : ''} | ${x.license} | ${x.name} | [${x.sources.join('+')}] | ${x.clauses.join(' ; ')}`);
  }
}
