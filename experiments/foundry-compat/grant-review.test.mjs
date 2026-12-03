import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {grantReview} from './grant-review.mjs';
const r=(id,rules=[],extra={})=>({id:'feats:'+id,sourceId:id,pack:'feats',parentId:null,type:'feat',name:id,publication:{license:'ORC'},system:{level:{value:1},rules},...extra});
const g=(target,extra={})=>({key:'GrantItem',uuid:'Compendium.pf2e.feats-srd.Item.'+target,...extra});
const run=records=>grantReview(records,['feats'],{feats:'pf2e.feats-srd'},'a'.repeat(40));
test('review queue requires licensed standalone feat/action endpoints and simple fields',()=>{
 const report=run([r('a',[g('b'),g('c'),g('d'),g('e',{predicate:['active']})]),r('b'),r('c',[],{type:'condition'}),r('d',[],{publication:{license:'unknown'}}),r('e')]);
 assert.equal(report.totals.reviewQueueEdges,1);
 assert.equal(report.totals.lowReviewQueueSources,1);
 assert.equal(report.totals.allObservedGrantEdgesReviewableSources,0);
 assert.equal(report.rows[0].targetId,'feats:b');
 assert.deepEqual(report.statuses,{'complex-fields':1,'review-queue':1,'unsupported-endpoint-kind':1,'unverified-license':1});
});
test('propagate unresolved downstream grant requirements without claiming complete mechanics',()=>{
 const report=run([r('a',[g('b')]),r('b',[g('missing')]),r('c',[g('d')]),r('d',[{key:'FlatModifier'}])]);
 assert.equal(report.totals.reviewQueueEdges,2);
 assert.equal(report.totals.allObservedGrantEdgesReviewableSources,1);
 assert.equal(report.rows.find(x=>x.sourceId==='feats:a').allObservedGrantEdgesReviewable,false);
 assert.equal(report.rows.find(x=>x.sourceId==='feats:c').targetRuleCount,1);
});

test('CLI verifies archive and writes a new report without overwriting',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'grant-review-'));
 try{
   const lines=[r('a',[g('b')]),r('b')].map(x=>JSON.stringify(x)).join('\n')+'\n';
   const bytes=Buffer.from(lines);
   fs.writeFileSync(path.join(dir,'feats.jsonl'),bytes);
   const manifest={schemaVersion:1,upstream:'foundryvtt/pf2e',revision:'a'.repeat(40),
     packs:[{pack:'feats',collection:'pf2e.feats-srd',rootDocuments:2,source:{files:[{file:'feats.jsonl',bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex'),records:2}]}}],
     totals:{packs:1,rootDocuments:2,documents:2,ruleElements:1},ruleKeys:{GrantItem:1}};
   fs.writeFileSync(path.join(dir,'manifest.json'),JSON.stringify(manifest));
   const output=path.join(dir,'report.json'),cli=fileURLToPath(new URL('./grant-review.mjs',import.meta.url));
   const run=()=>spawnSync(process.execPath,[cli,dir,output],{encoding:'utf8'});
   const first=run();
   assert.equal(first.status,0,first.stderr);
   assert.equal(JSON.parse(fs.readFileSync(output,'utf8')).totals.reviewQueueEdges,1);
   assert.notEqual(run().status,0);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
