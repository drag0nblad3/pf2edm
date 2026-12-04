import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {loadArchive} from '../scripts/foundry-content-automation.mjs';
import {readPack} from '../scripts/foundry-subclass-resource-review.mjs';
import {damageTypes,defenseOperation} from '../scripts/foundry-passive-defense-review.mjs';
import {mitigateDamage} from '../src/lib/rules/resolution/damage';
const {composition:c}=JSON.parse(readFileSync(process.argv[2],'utf8'));
const dir=fileURLToPath(new URL('../data/pf2e-source/',import.meta.url)),archive=loadArchive(dir);
const raw=new Map(readPack(dir,archive,'feats').map(r=>[r.id,r])),nodes=new Map(c.nodes.map(n=>[n.id,n]));
const families=new Map([['Resistance','resistances'],['Weakness','weaknesses'],['Immunity','immunities']]);
const canon=x=>Array.isArray(x)?x.map(canon):x!==null&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canon(x[k])])):x;
const hash=x=>createHash('sha256').update(JSON.stringify(canon(x))).digest('hex');
let cases=0,occurrences=0,roots=new Set();
function exercise(op,raw,identity){
 const types=[raw.type].flat(),v=raw.value??0;
 // A fixture contains only this one reviewed operation. Actual source
 // acquisition and full-owner arbitration are deliberately not asserted.
 const defenses={[op.family]:op.types.map(type=>({id:identity+':'+type,require:[type],...(op.family==='immunities'?{}:{value:op.value})}))};
 for(const type of damageTypes)for(const amount of [0,1,Math.max(1,v-1),Math.max(1,v),v+1,v+10]){
  const effect={components:[{source:'hit',type,amount}]};
  const hit=types.includes(type);
  const expected=!hit||!amount?amount:raw.key==='Immunity'?0:raw.key==='Resistance'?Math.max(0,amount-v):amount+v;
  const result=mitigateDamage(effect,defenses);assert.equal(result.total,expected,identity+' '+type);
  assert.equal(result.accounting.incoming+result.accounting.weaknessAdded-result.accounting.immunityPrevented-result.accounting.resistancePrevented,expected);
  cases++;
 }
 for(const type of types){
  const amount=v+5,effect={components:[{source:'a',type,amount},{source:'b',type,amount}]};
  const expected=raw.key==='Immunity'?0:raw.key==='Resistance'?2*amount-v:2*amount+v;
  assert.equal(mitigateDamage(effect,defenses).total,expected);cases++;
  const unrelated=damageTypes.find(t=>!types.includes(t));
  if(unrelated){const mixed={components:[{source:'a',type,amount},{source:'b',type:unrelated,amount}]};
   assert.equal(mitigateDamage(mixed,defenses).total,amount+(raw.key==='Immunity'?0:raw.key==='Resistance'?amount-v:amount+v));cases++;}
 }
}
for(const n of c.nodes)for(const o of n.operations.filter(o=>o.kind==='defense')){
 const r=raw.get(n.id).system.rules[Number(o.id.split(':').at(-1))];
 assert.equal(o.family,families.get(r.key));assert.equal(o.value,r.value);assert.deepEqual(o.types,[r.type].flat().sort());
 exercise(o,r,o.id);occurrences++;roots.add(n.id);
}
const expected=new Map();
for(const r of c.records)for(const id of r.closure.documentIds){
 const n=nodes.get(id);if(!n)continue;
 for(const [i,row] of raw.get(id).system.rules.entries()){
  if(!families.has(row.key)||row.ignored===true)continue;
  const types=[row.type].flat(),typeKey=types.length&&types.every(t=>typeof t==='string')?types.join('|'):'[dynamic-or-missing]';
  const status=n.operations[i].kind==='defense'?'shape-candidate':'blocked',key=JSON.stringify([row.key,typeKey,status]);
  const e=expected.get(key)??{roots:new Set(),occurrences:new Set()};e.roots.add(r.id);e.occurrences.add(id+'/rule:'+i);expected.set(key,e);
 }
}
assert.equal(c.defenseGaps.length,expected.size);
for(const x of c.defenseGaps){const e=expected.get(JSON.stringify([x.family,x.typeKey,x.status]));assert.ok(e);assert.deepEqual([x.uniqueRoots,x.uniqueOccurrences],[e.roots.size,e.occurrences.size]);}
const doc={id:'feats:fixture',revision:c.revision,occurrenceIds:['feats:fixture/rule:0']};
const row=raw=>({id:doc.occurrenceIds[0],index:0,sourceId:doc.id,key:raw.key,raw,rawFingerprint:hash(raw),stages:{translation:'translated-candidate'}});
for(const raw of [{key:'Resistance',type:['fire','cold'],value:3},{key:'Weakness',type:'acid',value:5},{key:'Immunity',type:'poison'}]){
 const op=defenseOperation(doc,row(raw),c.revision);assert.ok(op);exercise(op,raw,'synthetic:'+raw.key);
}
for(const raw of [{key:'Resistance',type:'physical',value:3},{key:'Immunity',type:'frightened'},{key:'Resistance',type:'fire',value:'@actor.level'},{key:'Weakness',type:'fire',value:-1},{key:'Resistance',type:'fire',value:3,exceptions:['magical']},{key:'Resistance',type:'fire',value:3,predicate:['unknown']},{key:'Resistance',type:['fire','fire'],value:3},{key:'Immunity',type:'poison',value:1},{key:'Resistance',type:'cold',value:5,override:true}])assert.equal(defenseOperation(doc,row(raw),c.revision),null);
assert.throws(()=>defenseOperation(doc,{...row({key:'Resistance',type:'fire',value:3}),rawFingerprint:'x'},c.revision),/Stale defense/);
assert.ok(expected.size>0);
console.log(JSON.stringify({damageDefenseOccurrences:occurrences,damageDefenseRoots:roots.size,mitigationFixtureCases:cases,defenseGapCombinations:expected.size,readinessPromotion:false}));
