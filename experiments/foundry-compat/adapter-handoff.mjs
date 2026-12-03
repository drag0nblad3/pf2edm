// Maintainer-only bridge from isolated pilots to the automatic integration
// agents. Does not lower, execute or register rules, and cannot certify RAW.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {readProfile} from './translator-profile.mjs';
import {translateRule} from '../../src/lib/rules/imports/foundryTranslation.mjs';
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort(cmp).map(k=>[k,canonical(x[k])])):x;
const digest=x=>createHash('sha256').update(JSON.stringify(canonical(x))).digest('hex');
const project=r=>({id:r.id,name:r.name,type:r.type,file:r.file,parentId:r.parentId??null,publication:r.publication,system:{...(r.system.actionType!==undefined?{actionType:r.system.actionType}:{}),rules:r.system.rules}});
const validPath=(p,prefix,suffix)=>typeof p==='string'&&p.startsWith(prefix)&&p.endsWith(suffix)&&!p.includes('..')&&!p.includes('\\');
export function buildHandoff(config,readCatalog,exists){
 assert.equal(config.schemaVersion,1);
 assert.match(config.revision,/^[a-f0-9]{40}$/);
 assert.ok(Array.isArray(config.groups)&&config.groups.length);
 const records=new Map(),catalogs=new Map(),occurrences=new Map();
 for(const g of config.groups){
  assert.ok(validPath(g.catalog,'src/data/compendium/runtime-','.json'));
  assert.ok(validPath(g.adapter,'src/lib/rules/imports/','.ts')&&exists(g.adapter),'Missing adapter '+g.adapter);
  assert.ok(validPath(g.test,'experiments/foundry-compat/','.test.ts')&&exists(g.test),'Missing fixture '+g.test);
  assert.match(g.capability,/^[a-z][a-z.\-]+$/);
  assert.ok(typeof g.context==='string'&&g.context.length>0&&/^[ABC](?:\/[ABC])*$/.test(g.owners));
  if(!catalogs.has(g.catalog)){
   const c=readCatalog(g.catalog);
   assert.equal(c.schemaVersion,1);assert.equal(c.upstream,'foundryvtt/pf2e');assert.equal(c.revision,config.revision);
   const list=c.records??[c.record];
   assert.ok(Array.isArray(list)&&list.length&&list.every(r=>r&&typeof r.id==='string'&&Array.isArray(r.system?.rules)&&r.parentId===null&&['ORC','OGL'].includes(r.publication?.license)));
   const byId=new Map(list.map(r=>[r.id,r]));assert.equal(byId.size,list.length);
   for(const r of list){
    const prior=records.get(r.id);
    if(prior){assert.deepEqual(project(prior.record),project(r),'Conflicting source projection: '+r.id);if(prior.record.system.ancestry&&r.system.ancestry)assert.deepEqual(prior.record.system.ancestry,r.system.ancestry);prior.catalogs.add(g.catalog);}
    else records.set(r.id,{record:r,catalogs:new Set([g.catalog])});
   }
   catalogs.set(g.catalog,byId);
  }
  for(const [id,indices] of Object.entries(g.records)){
   const r=catalogs.get(g.catalog).get(id);
   assert.ok(r,'Unbound source '+id);assert.ok(Array.isArray(indices)&&indices.length&&new Set(indices).size===indices.length);
   for(const i of indices){
    assert.ok(Number.isSafeInteger(i)&&i>=0&&i<r.system.rules.length,'Invalid occurrence index: '+id);
    const rule=r.system.rules[i],key=id+'/rule:'+i;
    assert.ok(rule&&typeof rule.key==='string'&&rule.ignored!==true,'Disabled or malformed rule '+key);
    assert.ok(!occurrences.has(key),'Duplicate pilot owner: '+key);
    occurrences.set(key,{id:key,sourceId:id,index:i,family:rule.key,ruleHash:digest(rule),capability:g.capability,context:g.context,adapter:g.adapter,test:g.test,owners:g.owners,evidence:'experimental-path-reference',activation:'none'});
   }
  }
 }
 const sources=[...records].sort(([a],[b])=>cmp(a,b)).map(([id,{record:r,catalogs:cs}])=>{
  const rules=r.system.rules.map((rule,index)=>{
   const key=id+'/rule:'+index;
   return occurrences.get(key)??{id:key,sourceId:id,index,family:rule.key,ruleHash:digest(rule),evidence:'unmapped-sibling',activation:'none'};
  });
  return {id,name:r.name,type:r.type,file:r.file,sourceHash:digest(project(r)),catalogs:[...cs].sort(cmp),rules,mapped:rules.filter(x=>x.evidence==='experimental-path-reference').length,unmapped:rules.filter(x=>x.evidence==='unmapped-sibling').length,wholeEntryVerified:false};
 });
 const dependencies=[],seenEdges=new Set();
 for(const edge of config.dependencies??[]){
  const origin=occurrences.get(edge.occurrence);
  assert.ok(origin&&typeof edge.nativeBinding==='string'&&edge.nativeBinding.length,'Unbound dependency source');
  assert.ok(['grant','requires-occurrence'].includes(edge.kind),'Unknown dependency kind');
  if(edge.kind==='grant'){
   assert.equal(origin.family,'GrantItem');
   assert.ok(records.has(edge.target),'Missing grant target');
  }else{
   const target=occurrences.get(edge.target);
   assert.ok(target&&target.id!==origin.id&&target.sourceId===origin.sourceId,'Invalid sibling dependency');
  }
  const key=JSON.stringify([edge.occurrence,edge.kind,edge.target]);assert.ok(!seenEdges.has(key),'Duplicate dependency');seenEdges.add(key);
  dependencies.push({occurrence:edge.occurrence,target:edge.target,kind:edge.kind,nativeBinding:edge.nativeBinding,evidence:'reviewed-pilot-reference'});
 }
 for(const origin of occurrences.values())if(origin.family==='GrantItem')assert.equal(dependencies.filter(e=>e.occurrence===origin.id&&e.kind==='grant').length,1,'Missing exact grant dependency');
 // Reject cycles in the mapped sibling graph; grant source verification is
 // independently performed by the existing acquired/heritage grant audits.
 const remaining=new Set(occurrences.keys());
 while(remaining.size){
  const leaves=[...remaining].filter(id=>!dependencies.some(e=>e.kind==='requires-occurrence'&&e.occurrence===id&&remaining.has(e.target)));
  assert.ok(leaves.length,'Cyclic sibling dependencies');leaves.forEach(id=>remaining.delete(id));
 }
 dependencies.sort((a,b)=>cmp(JSON.stringify(a),JSON.stringify(b)));
 const byCapability={};
 for(const x of occurrences.values())byCapability[x.capability]=(byCapability[x.capability]??0)+1;
 return {schemaVersion:1,revision:config.revision,purpose:'migration input only; no runtime registration or stage promotion',summary:{sources:sources.length,mappedOccurrences:occurrences.size,unmappedOccurrences:sources.reduce((n,s)=>n+s.unmapped,0),zeroRuleSources:sources.filter(s=>!s.rules.length).length,capabilities:Object.keys(byCapability).length,dependencies:dependencies.length,byCapability:canonical(byCapability)},sources,dependencies};
}
export function verifyHandoffArchive(directory,handoff){
 const expected=new Map(handoff.sources.map(s=>[s.id,s]));
 const profile=readProfile(directory,translateRule,r=>{
  const row=expected.get(r.id);if(!row)return;
  assert.equal(digest(project(r)),row.sourceHash,'Archive source changed '+r.id);
  assert.equal(r.system.rules.length,row.rules.length);
  r.system.rules.forEach((rule,i)=>assert.equal(digest(rule),row.rules[i].ruleHash,'Archive rule changed '+row.rules[i].id));
  expected.delete(r.id);
 });
 assert.equal(profile.revision,handoff.revision);assert.equal(expected.size,0,'Missing source records');
 return {...handoff,archiveIdentityVerified:true};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [root,output]=process.argv.slice(2);
 if(!root||!output)throw Error('Usage: node adapter-handoff.mjs <repository-root> <new-report.json>');
 const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
 const config=read('experiments/foundry-compat/adapter-handoff.json');
 const draft=buildHandoff(config,read,p=>fs.statSync(path.join(root,p),{throwIfNoEntry:false})?.isFile()===true);
 const result=verifyHandoffArchive(path.join(root,'data/pf2e-source'),draft);
 fs.writeFileSync(output,JSON.stringify(result,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({revision:result.revision,archiveIdentityVerified:true,...result.summary}));
}
