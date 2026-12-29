import assert from 'node:assert/strict';
import rows from '../src/data/compendium/compiled-entries.json';
import type {CompiledEntry} from '../src/lib/rules/core/contracts';
import {describeEntry,effectText} from '../src/lib/rules/effects/describeCompiled';

// Every compiled effect is described, and every field it holds is read.
const entries=rows as unknown as CompiledEntry[],read=new Set<string>(),held=new Map<string,string>();
const generic=(path:string)=>path.replace(/\.\d+(?=\.|$)/g,'[]');
/** Records which fields a description looked at. */
function watch<T>(value:T,path:string):T{
 if(!value||typeof value!=='object')return value;
 return new Proxy(value as object,{get(target,key,receiver){
  const found=Reflect.get(target,key,receiver);
  if(typeof key!=='string'||!Object.hasOwn(target,key))return found;
  const at=path+'.'+key;
  read.add(generic(at));
  return watch(found,at);
 }}) as T;
}
function collect(value:unknown,path:string,where:string){
 if(value&&typeof value==='object'){for(const [k,v] of Object.entries(value))collect(v,path+'.'+k,where);return;}
 held.set(generic(path),where);
}
const kindOf=(e:CompiledEntry['actions'][number]['effects'][number])=>e.type;
let cards=0;
for(const entry of entries){
 const effects=entry.actions.flatMap(a=>a.effects);
 for(const e of effects){assert.ok(effectText[e.type],'no description for '+e.type+' in '+entry.sourceId);collect(e.data,e.type,entry.sourceId);}
 const ranks=effects.flatMap(e=>/^spell\./.test(kindOf(e))?[1,2,3,4,5,6,7,8,9,10]:[undefined]);
 for(const rank of new Set(ranks)){
  const watched={...entry,actions:entry.actions.map(a=>({...a,effects:a.effects.map(e=>({...e,data:watch(e.data,e.type)}))}))} as CompiledEntry;
  for(const card of describeEntry(watched,rank)){
   cards++;
   const text=card.lines.join('\n');
   assert.ok(card.lines.length,entry.sourceId+' says nothing');
   assert.doesNotMatch(text,/undefined|\[object|NaN|null|@actor|PF2E\.|xxxxxx/,entry.sourceId+': '+text);
   assert.doesNotMatch(text,/ {2}| ,|: *$/m,entry.sourceId+': '+text);
  }
 }
}
/** Fields that only name something for the engine, with nothing to tell. */
const silent=/^spell\.aura\.(source|effect|spell)\b|^item\.(timed-effect|mutagen|counteract)\.target$|^strike\.series\.min$|^strike\.attached-young\.weapon\.id$|\.key$|itemId$|entryId$|spellSourceId$|\.magical$|conditionFloor$|^creature\.(?:rush|cloud)\..*damageMultiplier$|cooldownRounds$|rule\.(domain|itemType|label|mode)$/;
const unread=[...held].filter(([path])=>!read.has(path)&&!silent.test(path)).map(([path,where])=>path+' ('+where+')');
assert.deepEqual(unread,[],'fields nobody is told about');
console.log(cards+' cards describe every field of '+entries.length+' compiled entries.');
