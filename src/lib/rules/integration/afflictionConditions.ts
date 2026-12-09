import type {ConditionInstance} from '../../../types/pf2e';
import {publishedAfflictionByItem} from '../imports/publishedAfflictions';
import {afflictionBoundaryRequiresSave,planAfflictionStageOperations,type AfflictionOccurrence,type AfflictionBoundary,type ReviewedAfflictionOperations} from './afflictionComposition';
import type {EffectGroup} from '../effects/effectGroups';
import type {SaveDegree} from '../effects/afflictions';
import type {DieRoller} from '../resolution/checks';

/** One existing condition-list carrier owns each infection. Other records
 * are exact condition grants, not another stage clock or infection store.
 * The exposing monster need not remain in the encounter or campaign. */
export interface PersistentAffliction {
 sourceItemId:string;
 occurrence:AfflictionOccurrence;
}
export interface AfflictionConditionGrant {
 instanceId:string;
 effectId:string;
 recoveryLocked?:true;
}
type Binding=NonNullable<ReturnType<typeof publishedAfflictionByItem>>;
type Carrier=ConditionInstance&{name:'Affliction';affliction:PersistentAffliction};
const isCarrier=(c:ConditionInstance):c is Carrier=>c.name==='Affliction'&&!!c.affliction;
export const persistentAfflictionCondition=(c:ConditionInstance)=>isCarrier(c)||!!c.afflictionGrant;
export const afflictionRecoveryLocked=(c:ConditionInstance)=>c.afflictionGrant?.recoveryLocked===true;
const validId=(s:unknown):s is string=>typeof s==='string'&&s.trim().length>0&&s===s.trim();
const time=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0;

function bind(carrier:Carrier,recipientId:string):Binding{
 const a=carrier.affliction,o=a.occurrence,b=publishedAfflictionByItem(a.sourceItemId);
 if(!b||!o||!o.lifecycle||o.recipientId!==recipientId||carrier.sourceId!==b.review.definition.id||
  carrier.applicationId!==o.lifecycle.instanceId||o.lifecycle.definitionId!==b.review.definition.id)
  throw Error('Unbound persistent affliction carrier');
 if(carrier.value!==undefined||carrier.durationRounds!==undefined||carrier.expiresAtSeconds!==undefined||carrier.afflictionGrant)
  throw Error('Unexpected affliction carrier fields');
 return b;
}
function groupsFor(conditions:readonly ConditionInstance[],carrier:Carrier,b:Binding):EffectGroup[]{
 const o=carrier.affliction.occurrence,instanceId=o.lifecycle.instanceId,d=b.review;
 const grants=conditions.filter(c=>c.afflictionGrant?.instanceId===instanceId);
 const groups:EffectGroup[]=[];
 const expected=new Map<string,{effectId:string;locked:boolean}[]>();
 if(o.stageGroupId){
  const stage=d.definition.stages[o.lifecycle.stage-1];
  if(!stage)throw Error('Unknown affliction stage');
  expected.set(o.stageGroupId,stage.effectIds.filter(id=>d.effects.some(e=>e.effectId===id&&e.lifetime==='stage-bound')).map(effectId=>({effectId,locked:false})));
 }
 for(const [effectId,groupId] of Object.entries(o.afflictionGroupIds??{})){
  if(expected.has(groupId))throw Error('Duplicate affliction group');
  expected.set(groupId,[{effectId,locked:true}]);
 }
 for(const [groupId,effects] of expected){
  if(!effects.length)throw Error('Empty affliction group');
  const members=grants.filter(c=>c.applicationId===groupId);
  if(members.length!==effects.length)throw Error('Missing or duplicate affliction grants');
  for(const e of effects){
   const op=d.operations.find(v=>v.effectId===e.effectId);
   const rows=members.filter(c=>c.afflictionGrant?.effectId===e.effectId);
   if(op?.kind!=='condition'||rows.length!==1)throw Error('Unbound affliction grant');
   const c=rows[0];
   if(c.name!==op.name||c.value!==op.value||c.sourceId!==d.definition.id||
      afflictionRecoveryLocked(c)!==e.locked||c.durationRounds!==undefined||c.expiresAtSeconds!==undefined||c.affliction)
    throw Error('Affliction grant differs from source');
  }
  groups.push({id:groupId,ownerId:o.ownerId,sourceId:d.definition.id,duration:{kind:'until-removed'},
   members:effects.map(e=>({kind:'condition',entityId:o.recipientId,occurrenceId:JSON.stringify([instanceId,e.effectId])}))});
 }
 if(grants.some(c=>!c.applicationId||!expected.has(c.applicationId)))throw Error('Foreign affliction grant');
 return groups;
}

/** Check the existing persistent condition list independently of a live
 * monster. Each carrier has one source and recipient, and its groups must
 * correspond to real condition records. No orphaned grants are accepted. */
export function persistentAfflictionIssue(conditions:readonly ConditionInstance[],recipientId:string):string|undefined{
 try{
  const carriers=conditions.filter(isCarrier);
  if(conditions.some(c=>c.name==='Affliction'&&!isCarrier(c)||c.name!=='Affliction'&&c.affliction))throw Error('Malformed affliction carrier');
  const instances=new Set<string>(),definitions=new Set<string>();
  for(const c of carriers){
   const b=bind(c,recipientId),o=c.affliction.occurrence;
   if(!validId(o.lifecycle.instanceId)||instances.has(o.lifecycle.instanceId)||definitions.has(o.lifecycle.definitionId))throw Error('Duplicate infection');
   instances.add(o.lifecycle.instanceId);definitions.add(o.lifecycle.definitionId);
   const groups=groupsFor(conditions,c,b);
   afflictionBoundaryRequiresSave(b.review,{kind:'advance',occurrence:o,nowSeconds:o.lifecycle.startedAt},groups);
  }
  if(conditions.some(c=>c.afflictionGrant&&!instances.has(c.afflictionGrant.instanceId)))throw Error('Orphaned affliction grant');
 }catch(e){return e instanceof Error?e.message:String(e);}
}
const requireState=(conditions:readonly ConditionInstance[],recipientId:string)=>{
 const issue=persistentAfflictionIssue(conditions,recipientId);if(issue)throw Error(issue);
};
type Plan=ReturnType<typeof planAfflictionStageOperations>;
function settle(conditions:readonly ConditionInstance[],sourceItemId:string,b:Binding,command:AfflictionBoundary,plan:Plan){
 const old=command.kind==='expose'?undefined:command.occurrence;
 const instanceId=command.kind==='expose'?command.instanceId:command.occurrence.lifecycle.instanceId;
 const groups=new Set([...(plan.removeGroup?[plan.removeGroup.groupId]:[]),...(plan.removeAfflictionGroups??[]).map(g=>g.groupId)]);
 const next=conditions.filter(c=>!(isCarrier(c)&&c.affliction.occurrence.lifecycle.instanceId===instanceId)&&
  !(c.afflictionGrant?.instanceId===instanceId&&c.applicationId&&groups.has(c.applicationId)));
 let dead=false;
 for(const op of plan.operations){
  if(op.kind==='death'){dead=true;continue;}
  if(op.kind!=='condition')throw Error('Persistent condition adapter cannot settle stage damage');
  const locked=plan.afflictionGroups?.find(g=>g.effectId===op.effectId);
  const groupId=locked?.groupId??plan.stageGroupId;
  if(!groupId)throw Error('Missing affliction grant group');
  next.push({name:op.name,...(op.value===undefined?{}:{value:op.value}),sourceId:b.review.definition.id,applicationId:groupId,
   ...(op.name==='Sickened'?{spellDC:b.dc}:{}),afflictionGrant:{instanceId,effectId:op.effectId,...(locked?{recoveryLocked:true}:{})}});
 }
 if(plan.next)next.push({name:'Affliction',sourceId:b.review.definition.id,applicationId:instanceId,affliction:{sourceItemId,occurrence:plan.next}});
 requireState(next,command.kind==='expose'?command.recipientId:old!.recipientId);
 return {conditions:next,dead,reason:plan.reason};
}

/** Caller already established a legal exposure and disease immunity.
 * Repeated disease exposures do not worsen an existing infection. The
 * source-bound transaction caller owns the save and interval dice tape. */
export function settlePersistentAfflictionExposure(conditions:readonly ConditionInstance[],sourceItemId:string,command:Extract<AfflictionBoundary,{kind:'expose'}>,degree:SaveDegree,roll:DieRoller){
 requireState(conditions,command.recipientId);
 const b=publishedAfflictionByItem(sourceItemId);
 if(!b||b.review.definition.kind!=='disease')throw Error('Unsupported persistent exposure');
 if(conditions.some(c=>isCarrier(c)&&c.affliction.occurrence.lifecycle.definitionId===b.review.definition.id))
  return {conditions:[...conditions],dead:false,reason:'unchanged' as const};
 const plan=planAfflictionStageOperations(b.review,command,[],degree,[],roll);
 return settle(conditions,sourceItemId,b,command,plan);
}
type SaveAtBoundary=(input:{conditions:readonly ConditionInstance[];save:'fortitude';dc:number;traits:readonly string[];nowSeconds:number})=>SaveDegree;
/** Settle each due boundary against the CURRENT conditions, in chronological
 * order. The enclosing campaign or encounter transaction commits the result
 * atomically, including the returned terminal vitality intent. */
export function advancePersistentAfflictions(conditions:readonly ConditionInstance[],recipientId:string,nowSeconds:number,save:SaveAtBoundary,roll:DieRoller){
 requireState(conditions,recipientId);
 if(!time(nowSeconds))throw Error('Invalid affliction campaign clock');
 let next=[...conditions],dead=false,settled=0;
 for(;;){
  const carriers=next.filter(isCarrier);
  if(carriers.some(c=>c.affliction.occurrence.lifecycle.startedAt>nowSeconds))throw Error('Reversed affliction campaign clock');
  const carrier=carriers.sort((a,b)=>a.affliction.occurrence.lifecycle.nextSaveAt-b.affliction.occurrence.lifecycle.nextSaveAt)[0];
  if(!carrier||dead||carrier.affliction.occurrence.lifecycle.nextSaveAt>nowSeconds)break;
  const b=bind(carrier,recipientId),occurrence=carrier.affliction.occurrence;
  const command:AfflictionBoundary={kind:'advance',occurrence,nowSeconds:occurrence.lifecycle.nextSaveAt};
  const groups=groupsFor(next,carrier,b),needsSave=afflictionBoundaryRequiresSave(b.review,command,groups);
  const degree=needsSave?save({conditions:next,save:b.save,dc:b.dc,traits:['disease'],nowSeconds:command.nowSeconds}):undefined;
  const plan=planAfflictionStageOperations(b.review,command,groups,degree,[],roll);
  const result=settle(next,carrier.affliction.sourceItemId,b,command,plan);
  next=result.conditions;dead=result.dead;settled++;
 }
 return {conditions:next,dead,settled};
}
