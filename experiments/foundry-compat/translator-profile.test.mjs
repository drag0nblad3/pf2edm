import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {probeFlat,profile,readProfile,hypotheticalOptions} from './translator-profile.mjs';

const rev='a'.repeat(40);
const flat={key:'FlatModifier',selector:'initiative',type:'circumstance',value:2};
const feat=(id,rules,extra={})=>({id, type:'feat',parentId:null,system:{level:{value:1},actionType:{value:'passive'},rules},...extra});
test('hypothetical mappings preserve all literal branches and numeric equality',()=>{
 assert.deepEqual([...hypotheticalOptions(['a',{not:'b'},{if:'c',then:{eq:['actor:level',5]}},{gt:['actor:level',2]}])], [['a','a'],['b','b'],['c','c'],['actor:level:5','actor:level:5']]);
});
test('probe uses current translator, distinguishing shape and lifecycle gates',()=>{
 const f=feat('f',[flat]);
 assert.equal(probeFlat(f,flat,0).status,'mapping-review');
 assert.equal(probeFlat({...f,type:'equipment'},flat,0).status,'lifecycle-and-mapping-review');
 assert.equal(probeFlat(f,{...flat,value:'@actor.level'},0).code,'dynamic-value');
 assert.equal(probeFlat(f,{...flat,predicate:[{not:{gt:['actor:level',5]}}]},0).code,'unsupported-comparison');
 assert.equal(probeFlat(f,{...flat,slug:'different'},0).code,'unhandled-field');
 assert.equal(probeFlat(f,{...flat,value:1.5},0).code,'native-integer-required');
 assert.equal(probeFlat(f,{...flat,ignored:true},0).status,'disabled');
 assert.equal(probeFlat(f,{...flat,selector:['ac','initiative']},0).status,'mapping-review');
 assert.equal(probeFlat(f,{...flat,selector:['ac','ac']},0).code,'unsupported-selector');
});
test('profile counts roots independently and propagates embedded blockers',()=>{
 const root=feat('feats:a',[flat],{items:[feat('feats:a/item:b',[{key:'GrantItem'}],{parentId:'feats:a'})]});
 const b=feat('feats:b',[flat,{key:'RollOption',ignored:true}]);
 const c=feat('feats:c',[]);
 const d=feat('feats:d',[{...flat,value:'@actor.level'}]);
 const records=[root,b,c,d].map(record=>({pack:'feats',record}));
 const p=profile(records,rev);
 assert.deepEqual(p.totals,{roots:4,documents:5,occurrences:5,flat:3,lowRoots:4});
 assert.deepEqual(p.statuses,{'mapping-review':2,'shape-blocked':1});
 assert.deepEqual(p.singleObservedGapLowRoots,{'authoritative-mappings':1,'flat:dynamic-value':1});
 assert.equal(p.groups[0].rootsWithOnlyMappingGap,1);
 assert.equal(p.groups[0].rootsWithNoObservedRules,1);
 assert.throws(()=>profile([...records,records[0]],rev),/Duplicate/);
 assert.throws(()=>profile([{pack:'feats',record:{...root,parentId:'missing'}}],rev),/Parent mismatch/);
});
test('archive checksum and aggregate validation reject corrupt or mismatched data',()=>{
 const dir=mkdtempSync(join(tmpdir(),'foundry-profile-'));
 try{
   const data=JSON.stringify(feat('feats:x',[flat]))+'\n';
   const file={file:'x.jsonl',bytes:Buffer.byteLength(data),records:1,sha256:createHash('sha256').update(data).digest('hex')};
   const manifest={schemaVersion:1,upstream:'foundryvtt/pf2e',revision:rev,packs:[{pack:'feats',rootDocuments:1,source:{files:[file]}}],totals:{packs:1,rootDocuments:1,documents:1,ruleElements:1},ruleKeys:{FlatModifier:1}};
   writeFileSync(join(dir,'x.jsonl'),data);writeFileSync(join(dir,'manifest.json'),JSON.stringify(manifest));
   assert.equal(readProfile(dir).totals.flat,1);
   writeFileSync(join(dir,'x.jsonl'),data+' ');
   assert.throws(()=>readProfile(dir),/checksum/);
   writeFileSync(join(dir,'x.jsonl'),data);
   manifest.totals.documents=2;writeFileSync(join(dir,'manifest.json'),JSON.stringify(manifest));
   assert.throws(()=>readProfile(dir),/aggregate/);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
