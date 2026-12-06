// Bounded lifecycle/damage-defense review IR, not a scheduler or HP writer.
// Pinned upstream TempHP, FastHealing, LoseHitPoints, SpecialResource,
// EphemeralEffect and iwr/{base,resistance,weakness,immunity}. No source code copied.
import {createHash} from 'node:crypto';
import {parseContextualNumber} from './foundry-contextual-number.mjs';
import {predicateShape} from './foundry-predicate-shape.mjs';
import {pinnedTarget} from './foundry-reference-review.mjs';
const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const own=(v,k)=>Object.hasOwn(v,k);
const literal=v=>typeof v==='string'&&v.length>0&&v.trim()===v&&!/[{}@]/.test(v);
const token=v=>literal(v)&&/^[a-z0-9][a-z0-9:-]*$/.test(v);
const list=v=>Array.isArray(v)&&v.length>0&&v.length<=128&&v.every(token)&&new Set(v).size===v.length;
const integer=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const canonical=x=>Array.isArray(x)?x.map(canonical):obj(x)?Object.fromEntries(Object.keys(x).sort(cmp).map(k=>[k,canonical(x[k])])):x;
const digest=x=>createHash('sha256').update(JSON.stringify(canonical(x))).digest('hex');
export const lifecycleSchemas={
 TempHP:['value','events','priority'],FastHealing:['value','type','details','deactivatedBy','priority'],
 LoseHitPoints:['value','recoverable','reevaluateOnUpdate','priority'],
 SpecialResource:['value','max','renew','itemUUID','level','priority'],
 EphemeralEffect:['affects','selectors','uuid','adjustName','alterations','priority'],
 Resistance:['mode','type','definition','exceptions','override','value','doubleVs','priority'],
 Weakness:['mode','type','definition','exceptions','override','value','applyOnce','priority'],
 Immunity:['mode','type','definition','exceptions','override','priority']
};
export const lifecycleNeeds={
 TempHP:['owner-lifecycle','temporary-hp-pool-choice','creation-and-turn-boundary','source-owned-temporary-hp-removal'],
 FastHealing:['owner-lifecycle','recurring-healing-family','turn-start-boundary','native-healing-eligibility'],
 LoseHitPoints:['owner-lifecycle','non-damage-hp-loss','creation-transaction'],
 SpecialResource:['owner-lifecycle','resource-pool-identity','resource-capacity-and-reset','persistent-resource-state'],
 EphemeralEffect:['owner-lifecycle','exact-contextual-effect-identity','opposing-roll-role','roll-local-effect-teardown','complete-target-rule-inventory'],
 Resistance:['owner-lifecycle','fresh-defense-base','damage-defense-type-map','defense-arbitration'],
 Weakness:['owner-lifecycle','fresh-defense-base','damage-defense-type-map','defense-arbitration'],
 Immunity:['owner-lifecycle','fresh-defense-base','damage-defense-type-map','defense-arbitration']
};
export function inspectLifecycle(raw,refs=[]){
 if(!obj(raw)||!own(lifecycleSchemas,raw.key))return {issues:['unsupported-lifecycle-family']};
 const key=raw.key,issues=[],numbers={},need=(ok,code)=>{if(!ok)issues.push(code);};
 for(const k of Object.keys(raw))need(['key','ignored','label','slug','predicate',...lifecycleSchemas[key]].includes(k),'unhandled-field:'+k);
 need(raw.ignored===undefined||raw.ignored===false,'invalid-ignored-flag');
 need(raw.priority===undefined||Number.isSafeInteger(raw.priority),'invalid-priority');
 need(raw.label===undefined||typeof raw.label==='string','invalid-label');
 need(raw.slug===undefined||token(raw.slug),'dynamic-slug');
 const predicate=predicateShape(own(raw,'predicate')?raw.predicate:[]);
 need(predicate.status==='syntax-only','lifecycle-predicate:'+predicate.code);
 function number(field,value,min,max){
  if(typeof value==='number'){need(integer(value,min,max),'invalid-lifecycle-number:'+field);return value;}
  const p=parseContextualNumber(value,{reviewConditionals:true});
  if(p.status==='blocked'||p.nativeGrammar==='unsupported-conditional'){issues.push('unsupported-lifecycle-number:'+field);return null;}
  numbers[field]=p;return value;
 }
 let candidate;
 switch(key){
  case 'TempHP':{
   const events=raw.events;
   if(events!==undefined)need(obj(events)&&Object.keys(events).every(k=>['onCreate','onTurnStart'].includes(k)&&typeof events[k]==='boolean'),'invalid-temporary-hp-events');
   // Retain absent source values explicitly; the native scheduler must review
   // the resolved per-event default before applying or refreshing any pool.
   candidate={kind:'temporary-hp',value:number('value',raw.value,0,100000),sourceEvents:events??null,
    eventCandidates:[...(events===undefined||events?.onCreate!==false?['on-create']:[]),...(events?.onTurnStart===true?['turn-start']:[])]};break;
  }
  case 'FastHealing':
   need(raw.type===undefined||raw.type==='fast-healing','regeneration-suppression-contract');
   if(raw.deactivatedBy!==undefined)issues.push('regeneration-suppression-contract');
   if(raw.details!==undefined&&raw.details!==null)issues.push('healing-prose-eligibility-review');
   candidate={kind:'recurring-healing',event:'turn-start',amount:number('value',raw.value,1,100000),familyIdentity:'review-required'};break;
  case 'LoseHitPoints':
   // Upstream create/update semantics differ from a damage packet. Do not
   // reinterpret unrecoverable HP or historical update deltas as normal damage.
   need(raw.recoverable===undefined||raw.recoverable===true,'unrecoverable-hp-contract');
   need(raw.reevaluateOnUpdate===undefined||raw.reevaluateOnUpdate===false,'hp-loss-update-delta-contract');
   need(raw.predicate===undefined||Array.isArray(raw.predicate)&&raw.predicate.length===0,'hp-loss-predicate-semantics');
   candidate={kind:'non-damage-hp-loss',event:'on-create',value:number('value',raw.value,-100000,100000),absolute:true,recoverable:true};break;
  case 'SpecialResource':{
   need(token(raw.slug),'explicit-resource-slug');
   need(raw.renew===undefined||raw.renew==='daily'||raw.renew===false,'unsupported-resource-renewal');
   need(raw.value===undefined||raw.value===null||integer(raw.value,0,100000),'invalid-resource-source-value');
   if(raw.itemUUID!==undefined||raw.level!==undefined&&raw.level!==null)issues.push('physical-resource-inventory-contract');
   const max=number('max',raw.max,0,100000);
   need(typeof max!=='number'||typeof raw.value!=='number'||raw.value<=max,'resource-source-value-exceeds-max');
   candidate={kind:'special-resource',slug:raw.slug,max,sourceValue:raw.value??null,renew:raw.renew===undefined?'daily':raw.renew};break;
  }
  case 'EphemeralEffect':{
   need(list(raw.selectors),'literal-ephemeral-selectors');
   need(raw.affects===undefined||['target','origin'].includes(raw.affects),'ephemeral-opposing-role');
   need(literal(raw.uuid)&&refs.length===1&&refs[0].path?.length===1&&refs[0].path[0]==='uuid'&&pinnedTarget(refs[0])&&!!refs[0].identity?.evidence,'unresolved-ephemeral-effect-identity');
   need(raw.adjustName===undefined||typeof raw.adjustName==='boolean','invalid-ephemeral-adjust-name');
   need(raw.alterations===undefined||Array.isArray(raw.alterations)&&raw.alterations.length===0,'ephemeral-alteration-contract');
   candidate={kind:'ephemeral-effect',selectors:raw.selectors,affects:raw.affects===undefined?'target':raw.affects,
    targetId:refs[0]?.targetId??null,referenceId:refs[0]?.id??null,targetFingerprint:refs[0]?.identity?.evidence?.targetFingerprint??null,
    scope:'roll-local',targetInventoryRequired:true};break;
  }
  case 'Resistance':case 'Weakness':case 'Immunity':{
   const types=Array.isArray(raw.type)?raw.type:[raw.type];
   need(list(types)&&!types.includes('custom'),'literal-defense-types');
   need(raw.mode===undefined||raw.mode==='add','defense-removal-contract');
   need(raw.override===undefined||raw.override===false,'defense-override-contract');
   if(raw.definition!==undefined)issues.push('custom-defense-definition-contract');
   for(const f of ['exceptions','doubleVs'])if(own(raw,f)&&!(Array.isArray(raw[f])&&raw[f].length===0))issues.push('defense-context:'+f);
   if(raw.applyOnce!==undefined)issues.push('weakness-contact-contract');
   candidate={kind:key.toLowerCase(),types,mode:'add',...(key==='Immunity'?{}:{value:number('value',raw.value,1,100000)}),typeMappingRequired:true};break;
  }
 }
 return {issues:[...new Set(issues)].sort(cmp),candidate,numbers,predicate};
}
// A reference to an effect/condition is not an authorization to add its
// rules to a roll. Exact target metadata, raw archive identity and inventory
// of every active member must be reviewed by E/A before producing a binding.
export function inspectEphemeralTarget(row,source,target,targetRows,edge){
 const reject=code=>({status:'blocked',code});
 const c=row?.reviewOperation?.operation?.lifecycle;
 if(row?.key!=='EphemeralEffect'||row.reviewOperation.status!=='lowered-review'||!source||!target||!edge||!Array.isArray(targetRows)||
  row.sourceId!==source.id||row.rawFingerprint!==digest(row.raw)||!source.occurrenceIds?.includes(row.id)||!['effect','condition'].includes(target.type)||target.parentId||
  source.revision!==target.revision||target.id!==c?.targetId||edge.id!==c.referenceId||edge.sourceId!==source.id||edge.targetId!==target.id||
  !pinnedTarget(edge)||edge.identity?.evidence?.sourceFingerprint!==source.archiveFingerprint||
  c.targetFingerprint!==target.archiveFingerprint||edge.identity?.evidence?.targetFingerprint!==target.archiveFingerprint)
  return reject('ephemeral-source-target-identity');
 const ids=new Set(targetRows.map(r=>r.id));
 if(ids.size!==targetRows.length||ids.size!==target.occurrenceIds.length||target.occurrenceIds.some(id=>!ids.has(id))||
  targetRows.some(r=>r.sourceId!==target.id||r.id!==target.id+'/rule:'+r.index||r.rawFingerprint!==digest(r.raw)))return reject('ephemeral-target-inventory');
 // Only inventory a bounded synchronous family subset. Even these must
 // still prove their contextual scope, source prose and native overlap.
 const active=targetRows.filter(r=>r.stages.translation!=='disabled');
 if(active.some(r=>r.key!==r.raw?.key||!['FlatModifier','RollOption','DamageDice','AdjustModifier','AdjustDegreeOfSuccess','RollTwice','SubstituteRoll'].includes(r.key)||r.reviewOperation?.status!=='lowered-review')||target.dependencyIds?.length)
  return reject('ephemeral-target-rule-or-dependency-unsupported');
 return {status:'ephemeral-target-shape-review',targetId:target.id,revision:target.revision,archiveFingerprint:target.archiveFingerprint,
  members:active.map(r=>({id:r.id,key:r.key,rawFingerprint:r.rawFingerprint})),inventoryComplete:false,
  reviewRequired:['contextual-origin-and-target','exact-roll-selector','complete-target-inventory','target-prose','native-overlap','roll-local-teardown']};
}
