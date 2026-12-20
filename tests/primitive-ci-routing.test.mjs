import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const yaml=fs.readFileSync(new URL('../.github/workflows/primitive-content-database.yml',import.meta.url),'utf8');
const section=(start,end)=>yaml.slice(yaml.indexOf(start),end?yaml.indexOf(end):undefined);
test('routine primitive runtime changes do not require full archive materialization',()=>{
 const scope=section('  archive-scope:','  runtime-regressions:');
 const runtime=section('  runtime-regressions:','  materialize:');
 const archive=section('  materialize:','  semantic-reconciliation:');
 assert.ok(scope.includes("github.event_name != 'pull_request' || steps.filter.outputs.archive == 'true'"));
 assert.ok(archive.includes("needs: archive-scope"));
 assert.ok(archive.includes("if: needs.archive-scope.outputs.full == 'true'"));
 assert.ok(!runtime.includes('needs: archive-scope'));
 for(const file of ['src/lib/rules/integration/atomicStrike.ts','src/lib/rules/integration/basicCombatResolver.ts','src/lib/damagePackets.ts']){
  assert.ok(!scope.includes(file),file+' must not trigger archive-wide verification');
 }
 for(const command of ['tests/primitive-affliction-native-dispatch.test.mjs','tests/primitive-melee-damage-traits.test.mjs','tests/rules-primitive-native-binding.test.ts','tests/rules-primitive-basic-save-production.test.ts','scripts/primitive-reviewed-save-wiring.ts --check'])
  assert.ok(runtime.includes(command),command);
 for(const command of ['scripts/build-primitive-content-database.mjs --out','scripts/primitive-strike-gameplay-sweep.ts','scripts/primitive-published-gameplay-sweep.ts'])
  assert.ok(archive.includes(command)&&!runtime.includes(command),command);
});
test('archive and compiler changes plus nightly/manual events preserve full verification',()=>{
 // Nightly and manual only (2026-12-19); PRs run its fast generated-data checks in ci.yml.
 assert.doesNotMatch(section('on:','concurrency:'),/^  pull_request:/m);
 const scope=section('  archive-scope:','  runtime-regressions:');
 for(const pattern of ["data/pf2e-source/**","data/reviews/**","scripts/primitive-*","scripts/foundry-*","scripts/build-primitive-content-database.mjs","scripts/build-published-maneuver-sources.mjs","scripts/build-pf2e-bestiary.mjs","scripts/audit-content-fidelity.mjs","scripts/validate-inline-reference-semantic.py","scripts/test-inline-reference-semantic.py","src/data/compendium/**","src/lib/rules/diagnostics/mechanicalConcepts.json","src/lib/rules/core/primitive*.mjs","package.json","bun.lock",".github/workflows/primitive-content-database.yml"])assert.ok(scope.includes("'"+pattern+"'"),pattern);
 assert.ok(yaml.includes("cron: '23 7 * * *'"));
 assert.ok(yaml.includes('workflow_dispatch:'));
 const semantic=section('  semantic-reconciliation:');
 assert.ok(semantic.includes('needs: materialize'));
 assert.ok(semantic.includes('Fetch and verify independent pinned semantic baseline'));
 assert.ok(semantic.includes('Attempt exact condition references through the native binder'));
});
