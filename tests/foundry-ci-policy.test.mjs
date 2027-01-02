import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import {spawnSync} from 'node:child_process';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
const deferred=["atomic-strike","integration-verification","rules-integrated","passive-composition-batch","passive-batch-compiler","native-item-runtime-shadow","owned-item-set-projection","published-initiative-pilot","reviewed-action-baseline","reviewed-linked-equipment-combined","passive-derived-speed-pilot","reviewed-initiative-campaign-authority","reviewed-general-feat-acquisition","creature-footprints","ancestry-low-level","campaign-pack-regression","ported-rules","rules-core-integration","rules-core","rules-numerics","foundry-unified-compiler","player-automation-report"];
const wf=n=>path.join(root,'.github/workflows',n+'.yml');
// Workflows folded into ci.yml are step groups gated by a `run_<name>` output.
const migrated=n=>!fs.existsSync(wf(n));
const get=n=>fs.readFileSync(migrated(n)?wf('ci'):wf(n),'utf8');
// A multi-job workflow has one gate per job: run_<name>_<job>.
const gateLine=n=>{const k='run_'+n.replace(/[^a-z0-9]/g,'_');const ls=get('ci').split('\n').map(l=>l.trimStart()).filter(l=>l.startsWith(k+':')||l.startsWith(k+'_'));return ls.length&&ls.every(l=>l.includes('(!('+draft+'))'))?'(!('+draft+'))':ls.join('\n');};
// Every draft PR defers the heavy suites (2026-12-12); worker drafts keep their focused runner.
const draft="github.event_name == 'pull_request' && github.event.pull_request.draft";
const ready='types: [opened, synchronize, reopened, ready_for_review, converted_to_draft]';

test('heavy jobs are deferred on drafts; review events and PR-only cancellation are enabled',()=>{
 for(const name of [...deferred,'compiler-runtime-baseline','content-fidelity','source-size']){
  const yaml=get(name);
  assert.ok(yaml.includes(ready),name+' must react to review transitions');
  assert.ok(yaml.includes("cancel-in-progress: ${{ github.event_name == 'pull_request' }}"),name+' must not cancel main/manual/scheduled evidence');
  if(deferred.includes(name))assert.ok(migrated(name)?gateLine(name).includes('(!('+draft+'))'):yaml.includes('    if: ${{ !('+draft+') }}'),name+' must defer on drafts');
 }
 for(const name of ['content-fidelity','source-size'])assert.ok(migrated(name)?!gateLine(name).includes(draft):!get(name).includes(draft),name+' must not defer draft source/size checks');
 const full=get('compiler-runtime-baseline');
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
 // Manual dispatch can declare inputs (for example, an Android/PWA target).
 // Assert the complete top-level event set rather than requiring an empty mapping.
 const pwaEvents=pwa.match(/^on:\n((?:[ \t].*\n|\n|#.*\n)*)/m)?.[1]??'';
 assert.deepEqual([...pwaEvents.matchAll(/^  ([\w-]+):/gm)].map(m=>m[1]),['workflow_dispatch'],'packaging must remain manual-only');
 assert.ok(!/^  (push|pull_request|schedule|workflow_run):/m.test(pwa));
 assert.match(pwa,/^  build:\n    if: inputs.target != 'android-live'$/m);
 assert.match(pwa,/^  android-live:\n    if: inputs.target == 'android-live'$/m);
 assert.match(pwa,/^  deploy:\n(?:    [^\n]+\n)*?    needs: build$/m,'Android-only builds must not deploy Pages');
 assert.ok(pwa.includes("if: github.ref == 'refs/heads/main' && github.event_name == 'workflow_dispatch'"));
 assert.ok(routine.includes("branches: [main, audit/standalone-pf2e-rules]"));
 for(const command of ['bun run lint','bun run compendium:check','bun run compendium:test','node scripts/check-no-live-ai.mjs','bun run campaign:test','bun tests/standalone.test.ts','node --test tools/creature-browser/model.test.mjs'])
  assert.ok(routine.includes(command),command);
 for(const command of ['bun run build','playwright install','upload-pages-artifact','deploy-pages','check-pwa.mjs'])
  assert.ok(!routine.includes(command),command);
});

test('every test file is run by a workflow, a package script or a test that is',()=>{
 const list=dir=>fs.readdirSync(path.join(root,dir),{withFileTypes:true}).flatMap(e=>e.isDirectory()?list(dir+'/'+e.name):[dir+'/'+e.name]);
 const read=f=>fs.readFileSync(path.join(root,f),'utf8'),files=new Set(['tests','scripts'].flatMap(list)),reached=new Set(),queue=[];
 const reach=f=>{if(files.has(f)&&!reached.has(f)){reached.add(f);queue.push(f);}};
 // Path filters say when a job starts, not what it runs.
 const commands=list('.github/workflows').map(f=>read(f).replace(/^\s*- '?[\w.*\/-]+'?\s*$/gm,'')).join('\n')+read('package.json');
 for(const [m] of commands.matchAll(/(?:tests|scripts)\/[\w.*\/-]+/g)){
  if(!m.includes('*')){reach(m);continue;}
  const glob=new RegExp('^'+m.replace(/[.]/g,'\\.').replace(/\*/g,'[^/]*')+'$');
  for(const f of files)if(glob.test(f))reach(f);
 }
 while(queue.length){
  const from=queue.pop();
  for(const [,m] of read(from).matchAll(/['"`]([^'"`\n]*\.[^'"`\n]*)['"`]/g)){
   const near=path.posix.join(path.posix.dirname(from),m);
   for(const f of [m,near,near+'.ts',near+'.tsx',near+'.mjs'])reach(f);
  }
 }
 assert.deepEqual([...files].filter(f=>/^tests\/.*\.(?:test|cases)\.(?:tsx?|mjs)$/.test(f)&&!reached.has(f)),[],'add each file to the standalone-tests job in ci.yml, or import it from a suite');
});
test('compiled content is certified once per PR and again every night with other dice',()=>{
 const yaml=get('ci'),job=yaml.slice(yaml.indexOf('\n  content-sweep:'),yaml.indexOf('\n  content-checkers:'));
 assert.ok(job.includes("github.event_name == 'schedule'")&&job.includes('--check --seed "$GITHUB_RUN_NUMBER"'));
 assert.equal(yaml.split('fuzz-compiled-content.test.ts\n').length-1,2,'one path filter and one run');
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

test('source-size audit reports active Markdown advisories without blocking --check',()=>{
 const fixture=fs.mkdtempSync(path.join(os.tmpdir(),'pf2edm-doc-size-'));
 try {
  for(const dir of ['src','tests','scripts','docs/archive','data'])fs.mkdirSync(path.join(fixture,dir),{recursive:true});
  fs.copyFileSync(path.join(root,'scripts/audit-source-size.mjs'),path.join(fixture,'scripts/audit-source-size.mjs'));
  fs.writeFileSync(path.join(fixture,'scripts/source-size-baseline.json'),'{}');
  for(const [name,size] of [['ROOT.md',8000],['LARGE.md',32000],['docs/ACTIVE.md',12000],['docs/BIG.md',24000],['docs/archive/OLD.md',50000],['docs/MASTER_PRIMITIVE_INVENTORY.md',50000],['data/player-verification-state.json',50000]]) {
   fs.writeFileSync(path.join(fixture,name),'x'.repeat(size));
  }
  const result=spawnSync(process.execPath,[path.join(fixture,'scripts/audit-source-size.mjs'),'--json','--check'],{encoding:'utf8'});
  assert.equal(result.status,0,result.stderr);
  const report=JSON.parse(result.stdout);
  const docs=report.files.filter(row=>row.category==='docs');
  assert.deepEqual(Object.fromEntries(docs.map(row=>[row.path,row.tier])),{'LARGE.md':'strong','docs/BIG.md':'advisory','docs/ACTIVE.md':'acceptable','ROOT.md':'acceptable'});
  assert.deepEqual(report.advisories.filter(row=>row.category==='docs').map(row=>row.path),['LARGE.md','docs/BIG.md']);
  assert.deepEqual(report.violations,[]);
  assert.equal(report.policies.docs.root.preferred,8000);
  assert.equal(report.policies.docs.preferred,12000);
 } finally {
  fs.rmSync(fixture,{recursive:true,force:true});
 }
});

test('merge gate rejects timed-out checks but accepts superseded cancellations',()=>{
 const yaml=fs.readFileSync(wf('ci-passed'),'utf8');
 const script=yaml.slice(yaml.indexOf('        run: |\n')+'        run: |\n'.length).replace(/^ {10}/gm,'');
 const fixture=fs.mkdtempSync(path.join(os.tmpdir(),'pf2edm-gate-'));
 const check=(id,name,conclusion,status='completed')=>({id,name,conclusion,status});
 // Each poll returns the next snapshot; the last one repeats.
 const gate=polls=>{
  polls.forEach((runs,i)=>fs.writeFileSync(path.join(fixture,'poll-'+i+'.json'),JSON.stringify(runs)));
  fs.writeFileSync(path.join(fixture,'count'),'0');
  const stubs=`sleep(){ :; }
gh(){ case "$2" in *"&page=1") n=$(cat "$FIXTURE/count"); [ "$n" -lt ${polls.length-1} ] && echo $((n+1)) > "$FIXTURE/count"; cat "$FIXTURE/poll-$n.json";; *) echo '[]';; esac; }
`;
  return spawnSync('bash',['-c',stubs+script],{encoding:'utf8',timeout:20000,env:{...process.env,FIXTURE:fixture,REPO:'o/r',SHA:'abc',SELF:'ci-passed'}});
 };
 const self=check(1,'ci-passed',null,'in_progress'),ok=check(2,'build','success'),skipped=check(3,'draft-quick','skipped');
 try {
  const passes=gate([[self,ok,skipped]]);
  assert.equal(passes.status,0,passes.stdout+passes.stderr);
  const timedOut=gate([[self,ok,check(4,'focused','cancelled')]]);
  assert.equal(timedOut.status,1,timedOut.stdout+timedOut.stderr);
  assert.match(timedOut.stdout,/without a newer run: focused/);
  for(const conclusion of ['success','skipped'])
   assert.equal(gate([[self,ok,check(5,'focused',conclusion),check(4,'focused','cancelled')]]).status,0,'replaced by '+conclusion);
  assert.equal(gate([[self,ok,check(4,'focused','success'),check(5,'focused','cancelled')]]).status,1,'the newest run decides');
  // A replacement still running, then finishing, is waited for.
  const late=[self,ok,check(4,'focused','cancelled')];
  assert.equal(gate([[...late,check(5,'focused',null,'in_progress')],[...late,check(5,'focused','success')]]).status,0);
  assert.equal(gate([[self,check(2,'build','failure')]]).status,1);
 } finally {
  fs.rmSync(fixture,{recursive:true,force:true});
 }
});
