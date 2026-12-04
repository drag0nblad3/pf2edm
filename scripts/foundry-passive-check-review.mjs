// Narrow check composition policy based on the existing native
// inheritedEffectSave* and inheritedActionCheckDegree contracts.
// Output is shape review only, NOT a new production degree executor.
import {translatePredicate} from '../src/lib/rules/imports/foundryTranslation.mjs';
import {buildNativeHandoff} from './foundry-native-handoff.mjs';
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const lit=x=>typeof x==='string'&&x.trim()===x&&x.length>0;
const saves=['fortitude','reflex','will'];
const skills=['acrobatics','arcana','athletics','crafting','deception','diplomacy','intimidation','medicine','nature','occultism','performance','religion','society','stealth','survival','thievery'];
export const checkTraitDomain=['emotion','fear','plant','poison','wood','air','electricity','inhaled'];
const degrees=['criticalFailure','failure','success','criticalSuccess'];
const checkActions=['action:aid','action:escape'];
const saveOptions=new Map(checkTraitDomain.flatMap(t=>[[t,'effect:trait:'+t],['item:trait:'+t,'effect:trait:'+t]]));
const actionOptions=new Map(checkActions.map(a=>[a,a]));
function positive(x,options,depth=0){
 if(depth>16)return false;
 if(typeof x==='string')return options.has(x);
 return obj(x)&&Object.keys(x).length===1&&['and','or'].some(k=>Object.hasOwn(x,k)&&Array.isArray(x[k])&&x[k].length&&x[k].every(y=>positive(y,options,depth+1)));
}
export function checkBinding(raw){
 if(!obj(raw)||!['FlatModifier','AdjustDegreeOfSuccess','Note'].includes(raw.key))return null;
 const selectors=Array.isArray(raw.selector)?raw.selector:[raw.selector],p=raw.predicate;
 if(!selectors.length||new Set(selectors).size!==selectors.length||!selectors.every(lit)||!Array.isArray(p)||!p.length)return null;
 let scope,options,map;
 if(selectors.every(s=>s==='saving-throw'||saves.includes(s))&&p.every(x=>positive(x,saveOptions))){
  scope='effect-save';options=saveOptions;map=new Map(selectors.map(s=>[s,s==='saving-throw'?saves:[s]]));
 }else if(raw.key!=='FlatModifier'&&selectors.every(s=>['attack','attack-roll','check','skill-check',...skills].includes(s))&&p.length===1&&actionOptions.has(p[0])){
  scope='action-degree';options=actionOptions;map=new Map(selectors.map(s=>[s,s==='check'?['attack',...skills]:s==='skill-check'?skills:s==='attack-roll'?['attack']:[s]]));
 }else return null;
 const concrete=[...new Set([...map.values()].flat())].sort();
 const translated=translatePredicate(p,options);
 if(translated.status!=='candidate')return null;
 return {scope,options,map,concrete,predicate:translated.predicate};
}
export function buildCheckOperation(doc,row,revision){
 const raw=row.raw,b=checkBinding(raw);
 if(!b||row.sourceId!==doc.id||doc.revision!==revision||row.stages.translation==='disabled'||raw.ignored!==undefined&&raw.ignored!==false)return null;
 const {scope,options,map,concrete,predicate}=b;
 if(raw.key==='FlatModifier'){
  if(!Number.isSafeInteger(raw.value)||!raw.value)return null;
  const handoffs=concrete.map(rollSelector=>buildNativeHandoff(doc,row,revision,{sourceFingerprint:doc.sourceFingerprint,rawFingerprint:row.rawFingerprint,selectors:map,options,rollSelector}));
  return handoffs.every(h=>h.status==='native-shape-review')?{kind:'modifier',scope,handoffs}:null;
 }
 if(raw.key==='AdjustDegreeOfSuccess'){
  if(!Object.keys(raw).every(k=>['key','selector','adjustment','predicate','type','ignored'].includes(k)))return null;
  if(scope==='effect-save'&&raw.type!==undefined&&!['save','saves'].includes(raw.type))return null;
  if(scope==='action-degree'&&raw.type!==undefined&&concrete.some(s=>raw.type!==(s==='attack'?'attack':'skill')))return null;
  if(!obj(raw.adjustment)||!Object.keys(raw.adjustment).length||Object.entries(raw.adjustment).some(([k,v])=>!degrees.includes(k)||v!=='one-degree-better'))return null;
  return {kind:'degree',scope,selectors:concrete,predicate,adjustments:Object.keys(raw.adjustment).sort().map(from=>({from,shift:1})),
   requiredPolicy:['original-degree','non-cascading-identical-improvements','native-overlap','complete-context']};
 }
 if(!Object.keys(raw).every(k=>['key','selector','predicate','text','title','outcome','ignored'].includes(k))||!lit(raw.text)||
   raw.title!==undefined&&typeof raw.title!=='string'||raw.outcome!==undefined&&(!Array.isArray(raw.outcome)||!raw.outcome.length||raw.outcome.some(x=>!degrees.includes(x))||new Set(raw.outcome).size!==raw.outcome.length))return null;
 // Keep note payload opaque: no localization, UI rendering or implied
 // mechanics. Note-only roots still fail the mechanical operation gate.
 return {kind:'note',scope,selectors:concrete,predicate,text:raw.text,title:raw.title??null,outcomes:raw.outcome??null,
  requiredPolicy:['presentation-and-localization','prose-mechanical-overlap','complete-context']};
}
