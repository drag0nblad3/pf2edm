// Explicit handoff to Agent A's SourceOccurrence, RuleModifier and
// OwnedRollOption contracts. This is NOT the acquisition or runtime binding.
import {bindContextualNumber} from './foundry-contextual-number.mjs';
import {translatePredicate} from '../src/lib/rules/imports/foundryTranslation.mjs';
const lit=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&!/[{}@]/.test(x);
const own=(x,k)=>Object.hasOwn(x,k);
const types=new Set(['item','status','circumstance','untyped']);
const sourceKinds=new Map([
 ['feat','feat'],['spell','spell'],['equipment','item'],['weapon','item'],['armor','item'],['consumable','item'],
 ['treasure','item'],['backpack','item'],['npc','creature'],['hazard','hazard'],['class','class'],['ancestry','ancestry'],['condition','condition']
]);
export function buildNativeHandoff(document,row,revision,binding){
 const reject=code=>({status:'blocked',code});
 if(!document||!row||!binding||!lit(revision)||revision!==document.revision||row.sourceId!==document.id||
    row.id!==document.id+'/rule:'+row.index||!document.occurrenceIds?.includes(row.id)||
    row.rawFingerprint!==binding.rawFingerprint||document.sourceFingerprint!==binding.sourceFingerprint)
  return reject('stale-or-invalid-binding');
 if(row.reviewOperation?.status!=='lowered-review')return reject('operation-not-lowered');
 const raw=row.raw,kind=sourceKinds.get(document.type);
 if(!kind||!lit(document.file)||typeof document.name!=='string'||!lit(document.id))return reject('source-kind-or-provenance');
 const source={id:document.id,kind,name:document.name,origin:'foundryvtt/pf2e@'+revision+':'+document.file,
  ...(typeof document.publication?.remaster==='boolean'?{edition:document.publication.remaster?'remaster':'legacy'}:{})};
 const occurrence={source,revision,path:'system.rules.'+row.index};
 const options=binding.options;
 if(!(options instanceof Map))return reject('explicit-option-mapping-required');
 const numericFacts=binding.numericFacts??new Map();
 if(!(numericFacts instanceof Map))return reject('explicit-numeric-fact-map-required');
 const predicate=translatePredicate(own(raw,'predicate')?raw.predicate:[],options,numericFacts);
 if(predicate.status!=='candidate')return reject(predicate.code);
 if(raw.key==='FlatModifier'){
  // Slug arbitration, extra timing and unbound contextual values are not covered
  // by A's generic modifier projection. Do not silently discard them.
  if(!Object.keys(raw).every(k=>['key','selector','type','value','predicate','ignored','label'].includes(k))||
   !types.has(raw.type??'untyped')||typeof raw.value==='number'&&(!Number.isSafeInteger(raw.value)||!raw.value)||!['number','string'].includes(typeof raw.value))return reject('modifier-fields');
  if(row.reviewOperation.operation?.contextualNumbers?.value?.nativeGrammar==='unsupported-conditional')return reject('conditional-value-runtime-contract');
  let value=raw.value;
  if(typeof value==='string'){
   const bound=bindContextualNumber(value,binding.contextualFacts);
   if(bound.status!=='native-shape-review')return reject(bound.code);
   value=bound.expression;
  }
  const selectors=Array.isArray(raw.selector)?raw.selector:[raw.selector];
  if(!(binding.selectors instanceof Map)||!selectors.every(s=>{
   const mapped=binding.selectors.get(s);return Array.isArray(mapped)&&mapped.length>0&&mapped.every(lit);
  }))return reject('unmapped-selector');
  const concrete=[...new Set(selectors.flatMap(s=>binding.selectors.get(s)))].sort();
  if(!lit(binding.rollSelector)||!concrete.includes(binding.rollSelector))return reject('unbound-roll-selector');
  // Exactly one native row per roll, even if multiple aliases match.
  return {status:'native-shape-review',occurrence,modifier:{id:row.id,source,selector:binding.rollSelector,
   type:raw.type??'untyped',value,predicate:predicate.predicate},reviewRequired:['scope','ownership','base-stat-provenance','native-stacking','source-prose']};
 }
 if(raw.key==='RollOption'){
  if(!Object.keys(raw).every(k=>['key','option','domain','toggleable','predicate','ignored','label','suboptions','selection'].includes(k))||
   !lit(raw.option)||typeof raw.toggleable!=='boolean'&&raw.toggleable!==undefined)
   return reject('option-fields');
  // Domain omitted upstream is not guessed here. A reviewed mapping must
  // explicitly supply the source's resolved domain and native selectors.
  if(!lit(binding.sourceDomain)||raw.domain!==undefined&&raw.domain!==binding.sourceDomain||
   !Array.isArray(binding.domainSelectors)||!binding.domainSelectors.length||
   !binding.domainSelectors.every(lit)||!lit(options.get(raw.option)))return reject('unmapped-option-domain');
  const option=options.get(raw.option),suboptions=[];
  if(own(raw,'suboptions')){
   if(raw.toggleable!==true||!Array.isArray(raw.suboptions)||!raw.suboptions.length||raw.suboptions.length>128)return reject('suboption-shape');
   const seen=new Set();
   for(const sub of raw.suboptions){
    if(!sub||typeof sub.value!=='string'||!/^[a-z0-9][a-z0-9-]*$/.test(sub.value)||seen.has(sub.value)||
      Object.keys(sub).some(k=>!['value','label','predicate'].includes(k))||typeof sub.label!=='string'||!sub.label.trim())return reject('suboption-shape');
    seen.add(sub.value);
    if(options.get(raw.option+':'+sub.value)!==option+':'+sub.value)return reject('unmapped-suboption-output');
    const p=translatePredicate(own(sub,'predicate')?sub.predicate:[],options,numericFacts);
    if(p.status!=='candidate')return reject(p.code);
    suboptions.push({value:sub.value,predicate:p.predicate});
   }
   if(own(raw,'selection')&&!seen.has(raw.selection))return reject('invalid-source-suboption-selection');
  }else if(own(raw,'selection'))return reject('selection-without-suboptions');
  return {status:'native-shape-review',occurrence,option,
   ...(suboptions.length?{suboptions,completeOutputs:[option,...suboptions.map(s=>option+':'+s.value)]}:{}),
   ...(own(raw,'selection')?{sourceSelectionHint:raw.selection}:{}),
   selectors:[...new Set(binding.domainSelectors)].sort(),predicate:predicate.predicate,
   toggle:raw.toggleable===true?'explicit':'constant',
   reviewRequired:['complete-producer-inventory','domain-default','scope','ownership','toggle-confirmation','source-prose',...(suboptions.length?['explicit-suboption-selection']:[])]};
 }
 return reject('no-native-handoff-contract');
}
