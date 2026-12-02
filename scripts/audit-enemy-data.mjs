// Developer-only audit. Read-only; never refreshes snapshots or contacts Foundry.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {packs,revision} from './build-pf2e-bestiary.mjs';
const arr=v=>Array.isArray(v)?v:[];
const finite=Number.isFinite;
const canonical=v=>Array.isArray(v)?v.map(canonical):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().filter(k=>v[k]!==undefined).map(k=>[k,canonical(v[k])])):v;
const equal=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
const sorted=v=>[...v].sort();
export function auditCreatures(snapshot, sources=[]){
 const findings=[], seen=new Set(), records=new Map(), sourceIds=new Set();
 const add=(severity,id,field,expected,actual)=>findings.push({severity,id,field,expected,actual});
 const check=(id,field,expected,actual)=>{if(!equal(expected,actual))add('mismatch',id,field,expected,actual);};
 for(const c of snapshot){
  if(!c||typeof c.id!=='string'||!c.id){add('invalid','<unknown>','id','nonempty string',c?.id);continue;}
  const id=c.id;
  if(seen.has(id))add('invalid',id,'id','unique','duplicate');
  seen.add(id);records.set(id,c);
  for(const k of ['level','hp','ac','speed','perception'])if(!finite(c[k])||(['hp','ac'].includes(k)&&c[k]<=0)||k==='speed'&&c[k]<0)add('invalid',id,k,'valid number',c[k]);
  for(const k of ['fortitude','reflex','will'])if(!finite(c.saves?.[k]))add('invalid',id,'saves.'+k,'finite',c.saves?.[k]);
  for(const k of ['str','dex','con','int','wis','cha'])if(!finite(c.attributes?.[k]))add('missing',id,'attributes.'+k,'published modifier',c.attributes?.[k]);
  if(!c.rawRules)add('missing',id,'rawRules','retained upstream record',null);
  if(!arr(c.strikes).length)add('manual',id,'strikes','review creature with no automated Strike',0);
  for(const w of arr(c.strikes)){
   if(!finite(w.attackBonus))add('invalid',id,'strike.'+w.name+'.attackBonus','finite',w.attackBonus);
   if(w.isRanged&&!(w.rangeIncrementFt>0))add('invalid',id,'strike.'+w.name+'.rangeIncrementFt','positive',w.rangeIncrementFt);
   if(arr(w.damageComponents).length>1)add('review',id,'strike.'+w.name+'.damageComponents','verify all components are resolved',w.damageComponents);
   if(arr(w.attackEffects).length)add('review',id,'strike.'+w.name+'.attackEffects','verify automation',w.attackEffects);
  }
  for(const note of arr(c.notes))add('review',id,'notes','adjudication/implementation review',note);
 }
 for(const {pack,document:d} of sources){
  const s=d.system??{},a=s.attributes??{};
  if(d.type!=='npc'||s.details?.publication?.license!=='ORC')continue;
  if(!d._id||!d.name){add('invalid',pack,'source identity','id and name',{id:d._id,name:d.name});continue;}
  const id=pack+':'+d._id,c=records.get(id);
  if(sourceIds.has(id))add('invalid',id,'source identity','unique','duplicate');
  sourceIds.add(id);
  if(!c){add('missing',id,'record',d.name,null);continue;}
  for(const [k,v] of Object.entries({name:d.name,level:s.details?.level?.value,hp:a.hp?.max??a.hp?.value,ac:a.ac?.value,speed:a.speed?.value,perception:s.perception?.mod??a.perception?.value,size:s.traits?.size?.value??'med',rarity:s.traits?.rarity??'common'}))check(id,k,v,c[k]);
  check(id,'traits',sorted(arr(s.traits?.value)),sorted(arr(c.traits)));
  check(id,'saves',Object.fromEntries(['fortitude','reflex','will'].map(k=>[k,s.saves?.[k]?.value])),c.saves);
  check(id,'skills',Object.fromEntries(Object.entries(s.skills??{}).map(([k,v])=>[k,v.base??v.value]).filter(([,v])=>finite(v))),c.skills);
  check(id,'attributes',Object.fromEntries(Object.entries(s.abilities??{}).map(([k,v])=>[k,v.mod]).filter(([,v])=>finite(v))),c.attributes);
  check(id,'senses',arr(s.perception?.senses).map(v=>({type:v.type,range:v.range,acuity:v.acuity})),c.senses);
  check(id,'alternateSpeeds',arr(a.speed?.otherSpeeds),arr(c.alternateSpeeds));
  check(id,'languages',arr((s.details?.languages??s.languages)?.value),arr(c.languages));
  for(const kind of ['weaknesses','resistances','immunities']){
   for(const v of arr(a[kind])){
    if(!v.type)continue;
    const conditional=arr(v.exceptions).length||arr(v.doubleVs).length||/^(all-damage|physical|non-magical|critical-hits)$/.test(v.type);
    const match=arr(c[kind]).some(x=>kind==='immunities'?x===v.type:x.type===v.type&&x.value===v.value);
    if(!conditional&&!match)add('mismatch',id,kind+'.'+v.type,v,null);
    if(conditional)add('review',id,kind+'.'+v.type,'verify conditional application',v);
   }
  }
  for(const item of arr(d.items)){
   const x=item.system??{};
   if(item.type==='melee'){
    const w=arr(c.strikes).find(v=>v.id===item._id);
    if(!w){add('manual',id,'strike.'+item.name,'source strike absent from automated projection',item._id);continue;}
    check(id,'strike.'+item.name+'.attackBonus',x.bonus?.value,w.attackBonus);
    check(id,'strike.'+item.name+'.traits',sorted(arr(x.traits?.value)),sorted(arr(w.traits)));
    check(id,'strike.'+item.name+'.components',Object.values(x.damageRolls??{}).map(v=>({formula:v.damage,type:v.damageType,category:v.category})),w.damageComponents);
    check(id,'strike.'+item.name+'.effects',arr(x.attackEffects?.value),arr(w.attackEffects));
    if(x.range?.max&&!x.range?.increment)add('review',id,'strike.'+item.name+'.range','fixed maximum must not become six increments',x.range);
   }else if(item.type==='action'||item.type==='feat'){
    if(!arr(c.abilities).some(v=>v.name===item.name&&v.action===(x.actionType?.value??'passive')&&v.actions===(x.actions?.value??null)))add('mismatch',id,'ability.'+item.name,'matching action and action count',null);
   }else if(item.type==='spell'){
    if(!arr(c.spells).some(v=>v.name===item.name&&v.rank===x.level?.value&&v.location===x.location?.value))add('mismatch',id,'spell.'+item.name,'matching rank and casting entry',null);
   }
  }
  if(c.rawRules){
   const expected=structuredClone(s);
   if(expected.details)for(const k of ['publicNotes','privateNotes','blurb','description','biography'])delete expected.details[k];
   if(!equal(expected,c.rawRules.system))add('mismatch',id,'rawRules.system','source mechanical fields','different or incomplete');
   const itemRecord=v=>({id:v._id,name:v.name,type:v.type,system:v.system??{},...(Array.isArray(v.items)?{items:v.items.map(itemRecord)}:{})});
   if(!equal(arr(d.items).map(itemRecord),arr(c.rawRules.items)))add('mismatch',id,'rawRules.items','complete embedded items','different or incomplete');
  }
 }
 if(sources.length)for(const id of records.keys())if(!sourceIds.has(id))add('mismatch',id,'record','eligible upstream record','snapshot-only');
 const counts={};for(const f of findings)counts[f.severity]=(counts[f.severity]??0)+1;
 return {snapshotCount:snapshot.length,sourceCount:sourceIds.size,sourceCompared:sources.length>0,counts,findings};
}
function walk(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>{const p=path.join(dir,e.name);return e.isDirectory()?walk(p):e.name.endsWith('.json')&&!e.name.startsWith('_')?[p]:[];});}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2),value=k=>{const i=args.indexOf(k);if(i<0)return undefined;if(!args[i+1]||args[i+1].startsWith('--'))throw Error('Missing value for '+k);return args[i+1];};
 const source=value('--source'),output=value('--output');
 const snapshot=JSON.parse(fs.readFileSync(value('--snapshot')??new URL('../src/data/compendium/creatures.json',import.meta.url),'utf8'));
 const sources=source?packs.flatMap(pack=>walk(path.join(source,pack)).map(p=>({pack,document:JSON.parse(fs.readFileSync(p,'utf8'))}))):[];
 if(source&&packs.some(pack=>!sources.some(s=>s.pack===pack)))throw Error('Empty source pack');
 const report={expectedRevision:revision,...auditCreatures(snapshot,sources)};
 if(output)fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify({expectedRevision:revision,snapshotCount:report.snapshotCount,sourceCount:report.sourceCount,sourceCompared:report.sourceCompared,counts:report.counts},null,2));
 if(!source)console.log('Snapshot-only review; no upstream parity claim.');
 if(args.includes('--strict')&&['invalid','missing','mismatch'].some(k=>report.counts[k]))process.exitCode=1;
}
