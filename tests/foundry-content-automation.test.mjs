import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {loadArchive,buildAutomationReport,emitReviewedDraft,resolveReference} from '../scripts/foundry-content-automation.mjs';
const revision='a'.repeat(40);
const feat=(sourceId,rules,extra={})=>({id:'feats:'+sourceId,sourceId,name:sourceId,pack:'feats',file:'feats/'+sourceId+'.json',parentId:null,type:'feat',license:'ORC',publication:{title:'Test',license:'ORC',remaster:true},system:{level:{value:1},actionType:{value:'passive'},rules,...extra}});
const flat=(selector,predicate=[])=>({key:'FlatModifier',type:'circumstance',selector,value:2,predicate});
function fixture(){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'foundry-automation-'));
 const records=[
  feat('initiative',[flat('initiative'),{key:'Aura'}]),
  feat('save',[flat('saving-throw',['fear']),{key:'AdjustDegreeOfSuccess',selector:'will',type:'save',adjustment:{success:'one-degree-better'},predicate:['fear']}]),
  feat('action',[flat('skill-check',['action:aid']),flat('skill-check'),flat('skill-check',[{not:'unknown'}])]),
  feat('dynamic',[{...flat('initiative'),value:'@actor.level'}]),
  feat('active',[flat('initiative')],{actionType:{value:'action'}}),
  feat('grant',[{key:'GrantItem',uuid:'Compendium.pf2e.feats-srd.Item.initiative'},{key:'GrantItem',uuid:'{item|choice}'}]),
  {...feat('one',[]),name:'Ambiguous'},
  {...feat('two',[]),name:'Ambiguous'},
  {...feat('high',[flat('initiative')]),system:{level:{value:10},actionType:{value:'passive'},rules:[flat('initiative')]}},
  feat('disabled',[{...flat('initiative'),ignored:true}]),
 ];
 const raw=records.map(x=>JSON.stringify(x)).join('\n')+'\n';
 fs.writeFileSync(path.join(root,'feats-001.jsonl'),raw);
 const count=records.reduce((s,r)=>s+r.system.rules.length,0);
 const manifest={schemaVersion:1,upstream:'foundryvtt/pf2e',revision,totals:{packs:1,rootDocuments:records.length,documents:records.length,ruleElements:count},packs:[{pack:'feats',collection:'pf2e.feats-srd',rootDocuments:records.length,source:{count:records.length,files:[{file:'feats-001.jsonl',records:records.length,bytes:Buffer.byteLength(raw),sha256:createHash('sha256').update(raw).digest('hex')}]}}]};
 fs.writeFileSync(path.join(root,'manifest.json'),JSON.stringify(manifest));
 return {root,records};
}
test('offline report preserves source identity and never treats presence as execution',()=>{
 const {root}=fixture();
 try{
  const archive=loadArchive(root),report=buildAutomationReport(archive,{sources:new Set(['feats:initiative']),occurrences:new Set()});
  const row=id=>report.rows.find(r=>r.id==='feats:'+id);
  assert.equal(report.summary.occurrences,archive.manifest.totals.ruleElements);
  assert.equal(row('initiative/rule:0').catalogSourcePresent,true);
  assert.equal(row('initiative/rule:0').status,'candidate');
  assert.equal(row('save/rule:0').binding,'feat-save');
  assert.equal(row('save/rule:1').binding,'feat-save-degree');
  assert.equal(row('action/rule:0').binding,'feat-action-check');
  assert.equal(row('action/rule:1').status,'blocked');
  assert.equal(row('action/rule:2').status,'blocked');
  assert.equal(row('dynamic/rule:0').status,'blocked');
  assert.equal(row('active/rule:0').status,'blocked');
  assert.equal(row('disabled/rule:0').status,'disabled');
  assert.equal(row('high/rule:0').low,false);
  assert.equal(report.grants[0].status,'exact-source');
  assert.equal(report.grants[1].reason,'dynamic-reference');
  assert.equal(resolveReference('Compendium.pf2e.feats-srd.Item.Ambiguous',archive).reason,'ambiguous-reference');
  assert.equal(resolveReference('Compendium.pf2e.feats-srd.Item.save',archive).targetId,'feats:save');
  assert.equal(JSON.stringify(report),JSON.stringify(buildAutomationReport(archive,{sources:new Set(['feats:initiative']),occurrences:new Set()})));
  const candidate=report.proposals.find(r=>r.id==='feats:initiative/rule:0');
  const approval={id:candidate.id,fingerprint:candidate.fingerprint,binding:candidate.binding};
  const draft=emitReviewedDraft(report,{revision,rules:[approval]});
  assert.equal(draft.status,'reviewed-draft-not-runtime-enabled');
  assert.equal(draft.records[0].system.rules.length,2);
  assert.equal(draft.bindings.length,1);
  for(const bad of [{revision,rules:[{...approval,fingerprint:'stale'}]},{revision,rules:[approval,approval]},{revision:'b'.repeat(40),rules:[approval]},{revision,rules:[{...approval,binding:'unknown'}]}])assert.throws(()=>emitReviewedDraft(report,bad));
  fs.appendFileSync(path.join(root,'feats-001.jsonl'),' ');
  assert.throws(()=>loadArchive(root),/hash\/size mismatch/);
 }finally{fs.rmSync(root,{recursive:true,force:true});}
});
test('full pinned archive produces a complete census and deterministic prioritized proposals',()=>{
 const archive=loadArchive(new URL('../data/pf2e-source/',import.meta.url).pathname);
 const report=buildAutomationReport(archive);
 assert.equal(report.summary.occurrences,archive.manifest.totals.ruleElements);
 assert.equal(report.summary.candidate+report.summary.blocked+report.summary.disabled+report.summary['reference-review'],report.summary.occurrences);
 assert.ok(report.summary.lowPriorityCandidates>0);
 // The pinned publication uses predominantly name-based references. Exact-ID
 // support is covered by the synthetic fixture; do not invent exact IDs here.
 assert.ok(report.grants.some(g=>g.status==='name-review'));
 assert.ok(report.grants.every(g=>g.status==='blocked'||archive.docs.has(g.targetId)));
 assert.ok(report.priorities.length>0);
 assert.equal(new Set(report.rows.map(r=>r.id)).size,report.rows.length);
 assert.equal(report.proposals.every(p=>/^[0-9a-f]{64}$/.test(p.fingerprint)),true);
 console.log('Foundry automation census '+JSON.stringify(report.summary));
 console.log('Highest low-level blockers '+JSON.stringify(report.priorities.slice(0,8)));
});
