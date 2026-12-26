import type {Combatant,ConditionName} from '../../../types/pf2e';
import {ownsReviewedClassFeat} from '../imports/reviewedClassFeatOwnership';
import {ownsPublishedFeat} from '../imports/ownedRuleAdmission';
import {exclusiveScopedEffect,removeScopedSource,replaceExclusiveScopedEffect,type SourceScopedEffect} from '../effects/sourceScopedEffects';
import {cannotAct,getConditionValue,hasCondition,reduceLiveCondition,unseenStateFor} from '../combat/conditionState';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {sizeEffect} from '../combat/sizeEffects';
import type {AbilityClock} from './abilityResources';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import {bestialRageActive} from './bestialRage';
import {spendTimedAction,timedActionReady} from './timedActionCooldown';

/** Reactions and free actions whose trigger is something that just happened:
 * the owner gained a condition, gave one to another creature, or saw an ally
 * fall. The shared settlement of conditions and damage leaves a mark on an
 * owner who can answer; the board then asks the player, and the answer is an
 * ordinary action row. */
export const CREATURE_COMFORTS='feats:E6fkmjX6b8Nz5B0y';
export const SAVOR_THE_HUNT='feats:jnXNqqRT5Qhw5Zau';
export const RAZZLE_DAZZLE='feats:VcnOEAM3UR7oS0D5';
export const POLYMORPHIC_ESCAPE='feats:d8lWzMTYq91wOgMN';
export const KEEP_THE_PARTY_GOING='feats:AFEZ3PYAYCdyD1i9';
type Mark=Pick<SourceScopedEffect,'targetId'|'option'>;
interface ConditionResponse {
 id:string;name:string;traits:readonly string[];
 on:'gains'|'causes'|'ally-falls';
 conditions?:readonly ConditionName[];
 free?:true;per?:'hour';
 owns(actor:Combatant):boolean;
 requires?(actor:Combatant,mark?:Mark):boolean;
 /** Whether what was given counts, beyond being new or worse. */
 counts?(condition:Combatant['conditions'][number]):boolean;
 text(actor:Combatant,mark:Mark,state:readonly Combatant[]):string;
 /** The ways to use it, when there is more than yes or no. */
 uses?(actor:Combatant,state:readonly Combatant[]):readonly {label:string;mode:string}[];
}
/** A battle form, Bestial Rage (which gains the morph trait) or a changed size. */
export const underShapeEffect=(actor:Combatant)=>!!actor.battleForm||bestialRageActive(actor)||!!sizeEffect(actor);
const ancestryFeat=(id:string)=>(actor:Combatant)=>ownsPublishedFeat(actor,id,['Ancestry']);
const named=(state:readonly Combatant[],id:string)=>state.find(c=>c.id===id)?.name??'A creature';
export const savoredHp=(actor:Pick<Combatant,'level'>)=>Math.max(1,Math.ceil(actor.level/2));
/** You or an ally within 30 feet, the fallen one included. */
export const partyGoingRecipients=(actor:Combatant,state:readonly Combatant[])=>
 state.filter(c=>c.side===actor.side&&!c.defeated&&creatureDistanceFt(actor,c)<=30);
const RESPONSES:readonly ConditionResponse[]=[
 {id:CREATURE_COMFORTS,name:'Creature Comforts',on:'gains',conditions:['Frightened'],traits:['barbarian','druid'],
  owns:a=>['barbarian','druid'].some(className=>ownsReviewedClassFeat(a,{source:CREATURE_COMFORTS,name:'Creature Comforts',className,level:4},true)),
  requires:a=>underShapeEffect(a)&&getConditionValue(a,'Frightened')>0,
  text:a=>a.name+' became frightened '+getConditionValue(a,'Frightened')+'. Reduce it by 1 as a reaction?'},
 {id:POLYMORPHIC_ESCAPE,name:'Polymorphic Escape',on:'gains',conditions:['Grabbed','Immobilized','Prone','Restrained'],traits:['yaoguai'],owns:ancestryFeat(POLYMORPHIC_ESCAPE),
  requires:(a,m)=>!m||m.option.split(',').some(n=>hasCondition(a,n as ConditionName)),
  text:(a,m)=>a.name+' became '+m.option.toLowerCase().replace(/,/g,' and ')+'. Change shape to escape? A DC 16 flat check ignores it and lets you Step.'},
 {id:SAVOR_THE_HUNT,name:'Savor the Hunt',on:'causes',conditions:['Frightened'],traits:['bugbear'],per:'hour',owns:ancestryFeat(SAVOR_THE_HUNT),
  requires:a=>savoredHp(a)>a.tempHp,
  text:(a,m,s)=>a.name+' frightened '+named(s,m.targetId)+'. Gain '+savoredHp(a)+' temporary Hit Points until your next turn?'},
 {id:RAZZLE_DAZZLE,name:'Razzle-Dazzle',on:'causes',conditions:['Blinded','Dazzled'],traits:['gnome'],free:true,per:'hour',owns:ancestryFeat(RAZZLE_DAZZLE),
  counts:c=>Number.isSafeInteger(c.durationRounds)&&c.durationRounds!>0,
  text:(_a,m,s)=>named(s,m.targetId)+' is '+m.option.toLowerCase()+'. Make it last 1 round longer?'},
 {id:KEEP_THE_PARTY_GOING,name:'Keep the Party Going',on:'ally-falls',traits:['emotion','faun','mental'],owns:ancestryFeat(KEEP_THE_PARTY_GOING),
  text:(_a,m,s)=>named(s,m.targetId)+' fell. Attempt a Performance check to grant temporary Hit Points?',
  uses:(a,s)=>partyGoingRecipients(a,s).map(c=>({label:c.id===a.id?'Use the reaction on yourself':'Use the reaction on '+c.name,mode:c.id}))},
];
const ids=new Set(RESPONSES.map(r=>r.id));
const mayAnswer=(c:Combatant)=>c.side==='pc'&&!c.defeated&&!!c.feats?.some(f=>ids.has(f.publishedFeatSourceId??''));
const action=(r:ConditionResponse)=>({id:r.id,traits:[...r.traits]});
const able=(actor:Combatant,r:ConditionResponse,mark?:Mark)=>!actor.defeated&&actor.currentHp>0&&
 (r.free?!cannotAct(actor):combatReactionEligible(actor,action(r)))&&r.requires?.(actor,mark)!==false;
const markOf=(actor:Combatant,r:ConditionResponse)=>exclusiveScopedEffect(actor.sourceScopedEffects??[],actor.id,r.id);
const marked=(actor:Combatant,r:ConditionResponse,mark:Mark):Combatant=>({...actor,sourceScopedEffects:replaceExclusiveScopedEffect(actor.sourceScopedEffects??[],actor.id,r.id,
 {...mark,duration:{kind:'turns',actorId:actor.id,boundary:'start',remaining:1}})});
const sees=(actor:Combatant,other:Combatant)=>!hasCondition(actor,'Blinded')&&!['hidden','undetected'].includes(String(unseenStateFor(other,actor)));
/** Called with what a grant changed: marks a new or worse condition of the owner's. */
export function markConditionResponses(actor:Combatant,conditions:Combatant['conditions'],before:Combatant['conditions']):Combatant{
 return RESPONSES.reduce((next,r)=>{
  if(r.on!=='gains'||next.side!=='pc'||!next.feats?.length)return next;
  const gained=r.conditions!.filter(n=>getConditionValue({...next,conditions},n)>getConditionValue({...next,conditions:before},n));
  if(!gained.length||!r.owns(next)||!able({...next,conditions},r))return next;
  return marked(next,r,{targetId:next.id,option:gained.join(',')});
 },actor);
}
/** Marks owners who just gave another creature a new or worse condition. */
export function markCausedConditions<S extends readonly Combatant[]>(before:readonly Combatant[],after:S):S|Combatant[]{
 return answerers(after,'causes',(owner,r)=>{
  for(const c of after){
   const old=before.find(o=>o.id===c.id);
   if(!old||c.id===owner.id||old.conditions===c.conditions||!sees(owner,c))continue;
   const given=c.conditions.find(k=>k.sourceId===owner.id&&r.conditions!.includes(k.name)&&r.counts?.(k)!==false&&getConditionValue(c,k.name)>getConditionValue(old,k.name));
   if(given)return {targetId:c.id,option:given.name};
  }
 });
}
/** Marks owners who just saw an ally reduced to 0 Hit Points. */
export function markFallenAllies<S extends readonly Combatant[]>(before:readonly Combatant[],after:S):S|Combatant[]{
 return answerers(after,'ally-falls',owner=>{
  const fallen=after.find(c=>c.id!==owner.id&&c.side===owner.side&&c.currentHp<=0&&(before.find(o=>o.id===c.id)?.currentHp??0)>0&&sees(owner,c));
  return fallen&&{targetId:fallen.id,option:'fallen'};
 });
}
function answerers<S extends readonly Combatant[]>(state:S,on:ConditionResponse['on'],find:(owner:Combatant,r:ConditionResponse)=>Mark|undefined):S|Combatant[]{
 if(!state.some(mayAnswer))return state;
 const next=state.map(c=>!mayAnswer(c)?c:RESPONSES.reduce((owner,r)=>{
  const mark=r.on===on&&r.owns(owner)&&able(owner,r)?find(owner,r):undefined;
  return mark?marked(owner,r,mark):owner;
 },c));
 return next.some((c,i)=>c!==state[i])?next:state;
}
/** Answers waiting for the player. Without a clock, hourly limits are left to the action itself. */
export function openConditionResponses(state:readonly Combatant[],clock?:AbilityClock):{key:string;actorId:string;actionId:string;name:string;text:string;uses:readonly {label:string;mode:string}[]}[]{
 return state.flatMap(actor=>!actor.sourceScopedEffects?.length?[]:RESPONSES.flatMap(r=>{
  const mark=markOf(actor,r);
  if(!mark||!r.owns(actor)||!able(actor,r,mark)||r.per&&clock&&!timedActionReady(actor,r.id,clock,3600))return [];
  return [{key:mark.id,actorId:actor.id,actionId:r.id,name:r.name,text:r.text(actor,mark,state),uses:r.uses?.(actor,state)??[{label:r.free?'Use it':'Use the reaction',mode:'use'}]}];
 }));
}
/** Clears the mark and, when accepted, pays; undefined when the trigger has passed. */
export function takeConditionResponse(actor:Combatant,actionId:string,accept:boolean,clock?:AbilityClock):{actor:Combatant;mark:Mark}|undefined{
 const r=RESPONSES.find(r=>r.id===actionId),mark=r&&r.owns(actor)?markOf(actor,r):undefined;
 if(!r||!mark)return;
 const unmarked={...actor,sourceScopedEffects:removeScopedSource(actor.sourceScopedEffects??[],actor.id,r.id)};
 if(!accept)return {actor:unmarked,mark};
 if(!able(actor,r,mark)||r.per&&(!clock||!timedActionReady(actor,r.id,clock,3600)))return;
 const paid=r.free?unmarked:spendCombatReaction(unmarked,action(r));
 return {actor:r.per?spendTimedAction(paid,r.id,clock!,3600):paid,mark};
}
/** Creature Comforts: frightened is 1 lower. */
export function answerConditionResponse(actor:Combatant,actionId:string,accept:boolean):Combatant|undefined{
 const taken=takeConditionResponse(actor,actionId,accept)?.actor;
 return taken&&accept?{...taken,conditions:reduceLiveCondition(taken.conditions,'Frightened',1)}:taken;
}
