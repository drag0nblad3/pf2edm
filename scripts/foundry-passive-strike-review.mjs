// Bounded Strike-context handoffs and literal RollOption producer inventory.
import {buildNativeHandoff} from './foundry-native-handoff.mjs';
import {translatePredicate} from '../src/lib/rules/imports/foundryTranslation.mjs';
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const lit=x=>typeof x==='string'&&x.length>0&&x.trim()===x&&!/[{}@]/.test(x);
export const strikeTraits=['human','demon','giant','goblin','hryngar','orc','undead','vampire'];
const options=new Map([...strikeTraits.map(t=>['target:trait:'+t,'target:trait:'+t]),['target:mode:undead','target:trait:undead'],['item:melee','weapon:melee'],['item:ranged','weapon:ranged'],['target:condition:frightened','target:condition:frightened']]);
const sourceSelectors=new Map([['damage',['weapon-damage','unarmed-damage']],['strike-damage',['weapon-damage','unarmed-damage']],['weapon-damage',['weapon-damage']],['unarmed-damage',['unarmed-damage']]]);
const factMap=new Map([['@weapon.system.damage.dice','weapon:damage-dice']]);
const positive=(p,depth=0)=>depth<=16&&(typeof p==='string'?options.has(p):obj(p)&&Object.keys(p).length===1&&['and','or'].some(k=>Array.isArray(p[k])&&p[k].length&&p[k].every(x=>positive(x,depth+1))));
export function strikeOperation(doc,row,revision){
 const r=row.raw;if(!obj(r)||!['FlatModifier','Note'].includes(r.key)||row.stages.translation==='disabled'||r.ignored!==undefined&&r.ignored!==false)return null;
 const selectors=[r.selector].flat();
 if(!selectors.length||new Set(selectors).size!==selectors.length||!selectors.every(x=>sourceSelectors.has(x))||!Array.isArray(r.predicate)||!r.predicate.length||!r.predicate.every(p=>positive(p)))return null;
 // Distinct concrete selectors express the actual weapon/unarmed branch;
 // these are scoped Strike fixture domains, not generic damage rolls.
 const concrete=[...new Set(selectors.flatMap(x=>sourceSelectors.get(x)))].sort();
 if(r.key==='FlatModifier'){
  if(!(Number.isSafeInteger(r.value)&&r.value!==0)&&r.value!=='@weapon.system.damage.dice')return null;
  const handoffs=concrete.map(rollSelector=>buildNativeHandoff(doc,row,revision,{sourceFingerprint:doc.sourceFingerprint,rawFingerprint:row.rawFingerprint,selectors:sourceSelectors,options,rollSelector,contextualFacts:factMap}));
  if(handoffs.some(h=>h.status!=='native-shape-review'))return null;
  return {kind:'modifier',scope:'strike-damage',handoffs,requiredPolicy:['actual-strike','target-trait-completeness','weapon-mode','fresh-damage-baseline','native-overlap',...(typeof r.value==='string'?['bounded-weapon-dice-fact']:[])]};
 }
 if(!Object.keys(r).every(k=>['key','selector','predicate','text','title','outcome','ignored'].includes(k))||!lit(r.text)||r.title!==undefined&&typeof r.title!=='string'||r.outcome!==undefined&&(!Array.isArray(r.outcome)||!r.outcome.length||r.outcome.some(x=>!['criticalFailure','failure','success','criticalSuccess'].includes(x))||new Set(r.outcome).size!==r.outcome.length))return null;
 const p=translatePredicate(r.predicate,options);if(p.status!=='candidate')return null;
 return {kind:'note',scope:'strike-damage',selectors:concrete,predicate:p.predicate,text:r.text,title:r.title??null,outcomes:r.outcome??null,requiredPolicy:['presentation-and-localization','prose-mechanical-overlap','complete-context']};
}
// Literal producer handoffs are side evidence, not complete mechanics.
// Only explicit bounded native domains; unknown/default/all scopes and
// dynamic/totm toggles remain blocked. No claim that missing option is false.
const domains=new Map([['initiative',['initiative']],['saving-throw',['fortitude','reflex','will']],['strike-damage',['unarmed-damage','weapon-damage']],['weapon-damage',['weapon-damage']],['unarmed-damage',['unarmed-damage']]]);
export function optionProducerDraft(doc,row,revision){
 const r=row.raw;if(!obj(r)||r.key!=='RollOption'||row.stages.translation==='disabled'||!lit(r.option)||!domains.has(r.domain)||r.predicate!==undefined&&(!Array.isArray(r.predicate)||r.predicate.length)||r.ignored!==undefined&&r.ignored!==false)return null;
 const handoff=buildNativeHandoff(doc,row,revision,{sourceFingerprint:doc.sourceFingerprint,rawFingerprint:row.rawFingerprint,sourceDomain:r.domain,domainSelectors:domains.get(r.domain),options:new Map([[r.option,'reviewed-option:'+r.option]])});
 if(handoff.status!=='native-shape-review')return null;
 return {id:row.id,rawFingerprint:row.rawFingerprint,sourceOption:r.option,sourceDomain:r.domain,handoff,requiredPolicy:['complete-producer-inventory','all-consumer-contexts','native-option-ownership','actual-toggle-confirmation']};
}
export function optionCensus(records,nodes,rowsBy,docs,revision){
 const roots=new Map(),producers=new Map();
 for(const r of records)for(const id of r.closure.documentIds){
  if(!nodes.has(id))continue;
  for(const row of (rowsBy.get(id)??[]).filter(x=>x.key==='RollOption'&&x.stages.translation!=='disabled')){
   const raw=row.raw,domain=typeof raw.domain==='string'?raw.domain:'[omitted-or-dynamic]',shape=raw.toggleable===undefined||raw.toggleable===false?'constant':raw.toggleable===true?'explicit':'unsupported-toggle';
   const k=JSON.stringify([domain,shape]),group=roots.get(k)??{domain,shape,roots:new Set(),occurrences:new Set(),candidateRoots:new Set()};
   group.roots.add(r.id);group.occurrences.add(row.id);
   const draft=optionProducerDraft(docs.get(id),row,revision);
   if(draft){producers.set(row.id,draft);group.candidateRoots.add(r.id);}
   roots.set(k,group);
  }
 }
 return {domains:[...roots.values()].map(x=>({domain:x.domain,shape:x.shape,uniqueRoots:x.roots.size,uniqueOccurrences:x.occurrences.size,shapeCandidateRoots:x.candidateRoots.size})).sort((a,b)=>b.uniqueRoots-a.uniqueRoots||JSON.stringify(a).localeCompare(JSON.stringify(b))),drafts:[...producers.values()].sort((a,b)=>a.id.localeCompare(b.id)),readinessPromotion:false};
}
