import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
const workers=["foundry-compat/a-context","foundry-compat/b-compiler","foundry-compat/c-acquisition","foundry-compat/d-alterations","foundry-compat/e-combat","foundry-compat/f-lifecycle","foundry-compat/g-verification"];
const deferred=["atomic-strike","integration-verification","rules-integrated","automatic-context","passive-composition-batch","passive-batch-compiler","native-item-runtime-shadow","owned-item-set-projection","published-initiative-pilot","reviewed-action-baseline","reviewed-linked-equipment-combined","passive-derived-speed-pilot","reviewed-initiative-campaign-authority","reviewed-general-feat-acquisition","creature-footprints","session-enemy-completion","ancestry-low-level","campaign-pack-regression","ported-rules","rules-core-integration","rules-core","rules-numerics","foundry-unified-compiler","player-automation-report"];
const wf=n=>path.join(root,'.github/workflows',n+'.yml');
// Workflows folded into ci.yml are step groups gated by a `run_<name>` output.
const migrated=n=>!fs.existsSync(wf(n));
const get=n=>fs.readFileSync(migrated(n)?wf('ci'):wf(n),'utf8');
// A multi-job workflow has one gate per job: run_<name>_<job>.
const gateLine=n=>{const k='run_'+n.replace(/[^a-z0-9]/g,'_');const ls=get('ci').split('\n').map(l=>l.trimStart()).filter(l=>l.startsWith(k+':')||l.startsWith(k+'_'));return ls.length&&ls.every(l=>l.includes('(!('+draft+'))'))?'(!('+draft+'))':ls.join('\n');};
// Every draft PR defers the heavy suites (2026-12-12); worker drafts keep their focused runner.
const draft="github.event_name == 'pull_request' && github.event.pull_request.draft";
const workerDraft=draft+" && contains(fromJSON('"+JSON.stringify(workers)+"'), github.head_ref)";
const ready='types: [opened, synchronize, reopened, ready_for_review, converted_to_draft]';

test('heavy jobs are deferred on drafts, worker drafts keep focused runs; review events and PR-only cancellation are enabled',()=>{
 for(const name of [...deferred,'compiler-runtime-baseline','content-fidelity','source-size']){
  const yaml=get(name);
  assert.ok(yaml.includes(ready),name+' must react to review transitions');
  assert.ok(yaml.includes("cancel-in-progress: ${{ github.event_name == 'pull_request' }}"),name+' must not cancel main/manual/scheduled evidence');
  if(deferred.includes(name))assert.ok(migrated(name)?gateLine(name).includes('(!('+draft+'))'):yaml.includes('    if: ${{ !('+draft+') }}'),name+' must defer on drafts');
 }
 for(const name of ['content-fidelity','source-size'])assert.ok(migrated(name)?!gateLine(name).includes(draft):!get(name).includes(draft),name+' must not defer draft source/size checks');
 const full=get('compiler-runtime-baseline');
 assert.ok(migrated('compiler-runtime-baseline')?full.includes('('+workerDraft+')'):full.includes('if: ${{ '+workerDraft+' }}'));
 assert.ok(full.includes('FOUNDRY_FULL_ARCHIVE=1'));
 assert.ok(full.includes('bun run build'));
 assert.ok(full.includes('node scripts/audit-source-size.mjs --check'));
 assert.ok(full.includes('bun install --frozen-lockfile'));
 for(const step of ['Exact checked-out compiler/runtime contract','Independent archive reconciliation and published-source shadow','Existing native ownership and transactions']){
  if(!migrated('compiler-runtime-baseline')){assert.ok(full.includes('- name: '+step+'\n        if: ${{ !('+draft+') }}'),step);continue;}
  const at=full.indexOf("- name: 'compiler-runtime-baseline: "+step+"'");
  assert.ok(at>=0&&full.slice(at,full.indexOf('\n    - ',at+1)).includes('(!('+draft+'))'),step);
 }
 const report=get('player-automation-report');
 assert.ok(report.includes("cron: '43 7 * * *'"),'full report runs nightly');
 assert.match(report,/^  workflow_dispatch:$/m);
 assert.match(report,/^  pull_request:$/m);
 assert.doesNotMatch(report,/^  push:$/m,'report publication must not run after every merge');
 for(const step of ['Load the last published verification state','Generate report twice to check determinism','Verify changed or scheduled batch']){
  assert.ok(report.includes("- name: "+step+"\n        if: github.event_name != 'pull_request'"),step+' must not block PRs');
 }
 assert.ok(report.includes("uses: actions/upload-artifact@v4\n        if: github.event_name != 'pull_request'"));
 const correctness=report.slice(report.indexOf('- name: Test conservative classification and scoped runtime evidence'),report.indexOf('- name: Generate report twice'));
 assert.ok(correctness.includes('bun tests/player-automation-report.test.ts'));
 assert.ok(correctness.includes('bun tests/player-verification-policy.test.ts'));
 assert.ok(!correctness.includes("if: github.event_name != 'pull_request'"),'PRs retain correctness checks');
 const pwa=get('pwa-build'), routine=get('campaign-pack-regression');
 assert.match(pwa,/^on:\n  workflow_dispatch:\n\n/m);
 assert.ok(!/^  (push|pull_request|schedule|workflow_run):/m.test(pwa));
 assert.ok(pwa.includes("if: github.ref == 'refs/heads/main' && github.event_name == 'workflow_dispatch'"));
 assert.ok(routine.includes("branches: [main, audit/standalone-pf2e-rules]"));
 for(const command of ['bun run lint','bun run compendium:check','bun run compendium:test','node scripts/check-no-live-ai.mjs','bun run campaign:test','bun tests/standalone.test.ts','node --test tools/creature-browser/model.test.mjs'])
  assert.ok(routine.includes(command),command);
 for(const command of ['bun run build','playwright install','upload-pages-artifact','deploy-pages','check-pwa.mjs'])
  assert.ok(!routine.includes(command),command);
});

test('focused runner routes all seven workers, preserves shared lint and core checks, and rejects unknown branches',()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'foundry-ci-policy-'));
 try{
  const log=path.join(tmp,'calls');
  for(const cmd of ['bun','node'])fs.writeFileSync(path.join(tmp,cmd),'#!/bin/sh\nprintf "%s %s\\n" "'+cmd+'" "$*" >> "$CI_POLICY_LOG"\n',{mode:0o755});
  const env={...process.env,PATH:tmp+path.delimiter+process.env.PATH,RUNNER_TEMP:tmp,CI_POLICY_LOG:log};
  const script=path.join(root,'scripts/run-foundry-worker-regressions.sh');
  assert.equal(spawnSync('bash',['-n',script]).status,0);
  const markers=['rules-runtime-ownership.test.ts','foundry-unified-compiler.test.mjs','rules-reviewed-grants.test.ts','automatic-integration-item-runtime-shadow.test.mjs','rules-numerics.test.ts','rules-reviewed-effect-aura.test.ts','player-verification-policy.test.ts'];
  for(let i=0;i<workers.length;i++){
   fs.writeFileSync(log,'');
   const result=spawnSync('bash',[script,workers[i]],{cwd:root,env,encoding:'utf8'});
   assert.equal(result.status,0,result.stderr);
   const calls=fs.readFileSync(log,'utf8');
   assert.ok(calls.includes('bun run lint'),workers[i]);
   assert.ok(calls.includes('rules-core.test.ts'),workers[i]);
   assert.ok(calls.includes(markers[i]),workers[i]);
   assert.ok(!calls.includes('bun run build'),workers[i]);
   if(workers[i].endsWith('/b-compiler')){
    assert.ok(calls.includes('foundry-rule-sources.test.mjs'));
    assert.ok(!calls.includes('foundry-content-automation.test.mjs'));
    assert.ok(!calls.includes('foundry-complete-archive.test.mjs'));
   }
   if(workers[i].endsWith('/g-verification'))assert.ok(calls.includes('integration-verification-journey.test.ts'));
  }
  fs.writeFileSync(log,'');
  assert.equal(spawnSync('bash',[script,'foundry-compat/director'],{cwd:root,env}).status,2);
  assert.equal(fs.readFileSync(log,'utf8'),'');
 }finally{fs.rmSync(tmp,{recursive:true,force:true});}
});

// Integration contract: B supplies the explicit offline export CLI, G supplies
// independent checks that require the two artifact directory environment values.
test('source fidelity checks committed bytes before exporting and retains independent parity',()=>{
 const yaml=get('content-fidelity');
 const check=yaml.indexOf('run: node scripts/build-source-databases.mjs --check');
 const full=yaml.indexOf('node scripts/build-source-databases.mjs --full --out');
 const independent=yaml.indexOf('run: node --test tests/source-databases.test.mjs');
 assert.ok(check>=0&&check<full&&full<independent);
 assert.ok(yaml.includes('mktemp -d "$RUNNER_TEMP/foundry-source-review.XXXXXX"'));
 assert.ok(yaml.includes('node scripts/build-source-databases.mjs --full --out "$export_root/source-databases" --check'));
 assert.ok(yaml.includes('node scripts/build-actor-mechanics.mjs --out "$export_root/actor-mechanics" --check'));
 assert.ok(yaml.includes('PF2EDM_FULL_SOURCE_DATABASE_DIR=$export_root/source-databases'));
 assert.ok(yaml.includes('PF2EDM_ACTOR_REVIEW_DATABASE_DIR=$export_root/actor-mechanics'));
 assert.ok(yaml.includes('git diff --exit-code HEAD -- src/data/compendium/source-databases src/data/compendium/actor-mechanics'));
 assert.ok(!yaml.includes('run: node scripts/build-source-databases.mjs\n'));
 assert.ok(!yaml.includes('run: node scripts/build-actor-mechanics.mjs\n'));
});
