// Independent comparison of controlled progression audit artifacts. No production imports.
import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
export function compareProgressionReports(kind, baseline, candidate) {
  const insist = (ok, msg) => { if (!ok) throw new Error(msg); };
  const isClass = kind === 'class';
  insist(isClass || kind === 'weapon-slot', 'Unknown report kind');
  const field = isClass ? 'discrepancies' : 'diagnostics';
  const counts = isClass
    ? ['builds','uniqueRoots','hpChecks','rankChecks','projectionChecks','skippedSubclassSaveChecks','reviewedUpgradeEdges']
    : ['weaponChecks','weaponProjectionChecks','slotChecks','slotProjectionChecks','skipped'];
  const canonical = value => JSON.stringify(value, function (k, v) {
    return v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.keys(v).sort().map(key => [key,v[key]])) : v;
  });
  const keyOf = row => JSON.stringify([isClass ? row.classId : row.sourceIds[0], row.className, row.level, isClass ? row.stat : row.scope]);
  function index(report) {
    insist(report && report.schemaVersion === 1 && /^[a-f0-9]{40}$/.test(report.revision) && /^[a-f0-9]{40}$/.test(report.commit), 'Missing report provenance');
    insist(typeof report.scope === 'string' && report.scope.length && Array.isArray(report[field]), 'Invalid report scope or rows');
    insist(report.summary?.[field] === report[field].length, 'Diagnostic count mismatch');
    for (const count of counts) insist(Number.isSafeInteger(report.summary[count]) && report.summary[count] >= 0, 'Missing census: '+count);
    const rows = new Map();
    for (const row of report[field]) {
      insist(row && typeof row.className === 'string' && Number.isInteger(row.level) && row.level >= 1 && row.level <= 5 &&
        Array.isArray(row.sourceIds) && row.sourceIds.length && row.sourceIds.every(x=>typeof x==='string'&&x.length) &&
        typeof (isClass ? row.stat : row.scope) === 'string' &&
        (!isClass || typeof row.classId === 'string' && row.sourceIds[0] === row.classId) &&
        Object.hasOwn(row,'expected') && Object.hasOwn(row,'actual'), 'Malformed diagnostic row');
      const key=keyOf(row);
      insist(!rows.has(key), 'Duplicate diagnostic: '+key);
      rows.set(key,row);
    }
    if (isClass) {
      insist(Array.isArray(report.underRank) && report.summary.underRank === report.underRank.length, 'Under-rank census mismatch');
      const deficits = new Set();
      for (const row of report.underRank) {
        const key=keyOf(row), full=rows.get(key);
        insist(!deficits.has(key) && full && full.expected===row.minimum && full.actual===row.actual &&
          canonical(full.sourceIds)===canonical(row.sourceIds) && Number.isFinite(row.actual) &&
          Number.isFinite(row.minimum) && row.actual<row.minimum && row.stat!=='maxHp', 'Invalid under-rank evidence: '+key);
        deficits.add(key);
      }
      for (const [key,row] of rows) {
        if (row.stat!=='maxHp' && row.actual<row.expected) insist(deficits.has(key),'Missing under-rank evidence: '+key);
      }
    }
    return rows;
  }
  const old=index(baseline), now=index(candidate);
  insist(baseline.revision===candidate.revision, 'Archive revision changed; re-baseline independently');
  insist(baseline.scope===candidate.scope, 'Probe scope changed; re-baseline independently');
  for (const count of counts) insist(baseline.summary[count]===candidate.summary[count], 'Probe census changed: '+count);
  const added=[], absent=[], changed=[], unchanged=[];
  for (const key of [...new Set([...old.keys(),...now.keys()])].sort()) {
    const a=old.get(key), b=now.get(key);
    if (!a) { added.push(b); continue; }
    if (!b) { absent.push(a); continue; }
    insist(canonical(a.expected)===canonical(b.expected) && canonical(a.sourceIds)===canonical(b.sourceIds) &&
      (!isClass || a.basis===b.basis), 'Oracle changed: '+key);
    if (canonical(a.actual)===canonical(b.actual)) unchanged.push(b);
    else changed.push({key,before:a,after:b});
  }
  return {schemaVersion:1,kind,revision:baseline.revision,baselineCommit:baseline.commit,candidateCommit:candidate.commit,
    scope:baseline.scope,summary:{added:added.length,notObserved:absent.length,changed:changed.length,unchanged:unchanged.length},
    added,notObserved:absent,changed,unchanged,
    limitations:'Equal aggregate census is not proof of identical individual probes. Missing diagnostics are not certified fixes; independently verify acquisition, per-probe execution and legal choices. No mechanical coverage promotion.'};
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [kind, baselinePath, candidatePath, outPath, flag] = process.argv.slice(2);
  if (!kind || !baselinePath || !candidatePath || !outPath || (flag && flag !== '--strict')) throw Error('Usage: node scripts/compare-progression-evidence.mjs <class|weapon-slot> <baseline.json> <candidate.json> <out.json> [--strict]');
  const result = compareProgressionReports(kind, JSON.parse(readFileSync(baselinePath,'utf8')),JSON.parse(readFileSync(candidatePath,'utf8')));
  writeFileSync(outPath,JSON.stringify(result,null,2)+'\n',{flag:'wx'});
  console.log(JSON.stringify(result.summary));
  // Changed diagnostics require review, even if the numeric result looks better.
  if (flag === '--strict' && (result.added.length || result.changed.length)) process.exitCode=1;
}
