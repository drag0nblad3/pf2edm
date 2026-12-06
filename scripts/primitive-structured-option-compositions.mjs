// Supplemental roll-option and roll-note declarations. Reuse predicate AST
// review, and retain raw localization and injected strings without evaluation.
import {predicateShape} from './foundry-predicate-shape.mjs';
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const lit=x=>typeof x==='string'&&x.length>0&&x.trim()===x&&!/[{}@]/.test(x);
const text=x=>typeof x==='string'&&x.trim().length>0;
const fields=(x,keys)=>obj(x)&&Object.keys(x).every(k=>keys.includes(k));
const common=['key','label','slug','ignored','predicate'];
const sorted=x=>[...new Set(x)].sort();
const bools=(r,keys)=>keys.every(k=>r[k]===undefined||typeof r[k]==='boolean');
const phaseNames=['applyAEs','beforeDerived','afterDerived','beforeRoll'];
const degrees=['criticalSuccess','success','failure','criticalFailure'];
const result=(family,primitive,input,requirements,bindings,coverage='bounded-source-declaration')=>({family,coverage,status:'review-required',steps:[{primitive,input}],requirements:sorted([primitive,...requirements]),bindings:sorted(bindings)});
const pred=x=>predicateShape(x??[]);
function evidence(p){return {predicate:p.ast,requiredOptions:p.requiredOptions,requiredNumericDomains:p.requiredNumericDomains};}
function selectorEvidence(x){
 if(lit(x))return {kind:'literal-selector',value:x};
 // This is a source expression string, not a property lookup or roll domain.
 if(text(x)&&x.length<=256&&/^(?:[a-zA-Z0-9_:-]|\{(?:item|actor|rule)\|[A-Za-z0-9_.-]+\})+$/.test(x))return {kind:'selector-expression-review',value:x};
 return null;
}
export function optionComposition(raw,shape,refs=[]){
 if(!obj(raw)||shape.status==='disabled'||shape.code||raw.ignored!==undefined&&raw.ignored!==false)return null;
 const p=pred(raw.predicate);if(p.status!=='syntax-only')return null;
 const owner={sourceOwner:'owning-rule-instance',...evidence(p)};
 if(['Note','RollNote'].includes(raw.key)&&fields(raw,[...common,'selector','title','visibility','outcome','text','battleForm','priority','requiresEquipped'])){
  const selectors=(Array.isArray(raw.selector)?raw.selector:[raw.selector]).map(selectorEvidence);
  if(!selectors.length||selectors.length>32||selectors.some(x=>!x)||!text(raw.text)||raw.text.length>32000||
     raw.title!=null&&!text(raw.title)||raw.visibility!=null&&!['gm','owner'].includes(raw.visibility)||
     raw.outcome!==undefined&&(!Array.isArray(raw.outcome)||raw.outcome.some(d=>!degrees.includes(d))||new Set(raw.outcome).size!==raw.outcome.length)||
     !bools(raw,['battleForm','requiresEquipped']))return null;
  return result('roll-note-presentation','composition.prose-review',{...owner,policy:'display-source-note-only',selectors,outcomes:raw.outcome??null,visibility:raw.visibility??null,titleSource:raw.title??null,textSource:raw.text,battleForm:raw.battleForm??null,requiresEquipped:raw.requiresEquipped??null,priority:raw.priority??null},['composition.event-trigger','composition.predicate'],['roll-selector-role','note-visibility-authority','localized-or-injected-text-review','note-text-is-not-an-executable-effect'],'presentation-source-declaration');
 }
 if(raw.key!=='RollOption'||!fields(raw,[...common,'option','domain','phase','suboptions','selection','toggleable','value','mergeable','placement','disabledIf','disabledValue','alwaysActive','count','removeAfterRoll','priority','requiresEquipped'])||
    !lit(raw.option)||raw.domain!==undefined&&!lit(raw.domain)||raw.phase!==undefined&&!phaseNames.includes(raw.phase)||
    raw.toggleable!==undefined&&typeof raw.toggleable!=='boolean'&&raw.toggleable!=='totm'||
    !bools(raw,['mergeable','disabledValue','alwaysActive','count','removeAfterRoll','requiresEquipped'])||
    raw.value!==undefined&&typeof raw.value!=='boolean'&&!text(raw.value)||
    raw.selection!==undefined&&!text(raw.selection)||raw.placement!==undefined&&!lit(raw.placement)||
    raw.priority!==undefined&&!Number.isSafeInteger(raw.priority))return null;
 const toggle=raw.toggleable===true||raw.toggleable==='totm';
 const sub=raw.suboptions??[],nonempty=Array.isArray(sub)?sub.length>0:obj(sub);
 if(nonempty&&!toggle||raw.disabledIf!==undefined&&!toggle||raw.count&&toggle||
    raw.disabledValue!==undefined&&(!toggle||raw.disabledIf===undefined)||raw.alwaysActive&&(!toggle||!nonempty)||
    raw.placement!==undefined&&!toggle||raw.selection!==undefined&&!nonempty)return null;
 const disabled=raw.disabledIf===undefined?null:pred(raw.disabledIf);
 if(disabled&&disabled.status!=='syntax-only')return null;
 const bindings=['roll-option-domain','option-state-owner','preparation-phase-and-priority','option-default-and-lifecycle'];
 let alternatives=[],provider=null;
 if(Array.isArray(sub)&&sub.length<=128){
  const values=new Set();
  for(const [i,entry] of sub.entries()){
   if(!fields(entry,['value','label','predicate'])||!lit(entry.value)||!text(entry.label)||values.has(entry.value))return null;
   values.add(entry.value);const ep=pred(entry.predicate);if(ep.status!=='syntax-only')return null;
   const reference=entry.value.startsWith('Compendium.')?refs.find(r=>r.path?.[0]==='suboptions'&&r.path?.[1]===i&&r.path?.[2]==='value'):null;
   alternatives.push({value:entry.value,labelSource:entry.label,...evidence(ep),...(entry.value.startsWith('Compendium.')?{sourceReference:{targetId:reference?.targetId??null,identity:reference?.identity?.disposition??reference?.status??'unresolved'}}:{})});
  }
  if(raw.selection!==undefined&&!values.has(raw.selection))return null;
 }else if(fields(sub,['config','predicate'])&&lit(sub.config)){
  const ep=pred(sub.predicate);if(ep.status!=='syntax-only')return null;
  provider={kind:'source-config-choice-provider-review',config:sub.config,...evidence(ep)};
  bindings.push('config-choice-provider');
 }else return null;
 if(nonempty)bindings.push('suboption-selection-and-output-binding');
 if(alternatives.some(a=>a.sourceReference))bindings.push('suboption-source-reference');
 if(raw.toggleable==='totm')bindings.push('table-mode-authority');
 if(raw.mergeable)bindings.push('merged-option-family-arbitration');
 if(raw.removeAfterRoll)bindings.push('post-roll-removal');
 if(raw.count)bindings.push('source-owned-option-count');
 if(typeof raw.value==='string')bindings.push('unresolved-source-option-value');
 const input={...owner,option:raw.option,domain:raw.domain??null,phase:raw.phase??null,toggleable:raw.toggleable??null,valueSource:raw.value??null,alternatives,provider,selection:raw.selection??null,disabledPredicate:disabled?evidence(disabled):null,disabledValue:raw.disabledValue??null,alwaysActive:raw.alwaysActive??null,mergeable:raw.mergeable??null,count:raw.count??null,removeAfterRoll:raw.removeAfterRoll??null,requiresEquipped:raw.requiresEquipped??null,placement:raw.placement??null,priority:raw.priority??null};
 return result('stateful-roll-option','composition.roll-option',input,['composition.predicate','composition.instance-state',...(nonempty?['composition.choice']:[]),...(raw.count?['composition.counter']:[]),...(raw.removeAfterRoll?['composition.event-trigger']:[]),...(alternatives.some(a=>a.sourceReference)?['composition.source-reference']:[])],bindings);
}
