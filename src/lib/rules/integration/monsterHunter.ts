import {ownsPublishedFeat} from '../imports/ownedRuleAdmission';
import {ownsReviewedClassFeat} from '../imports/reviewedClassFeatOwnership';
import {spendEsotericWarden} from './priorityClassDefenses';
import type {Combatant,ConditionInstance,DegreeOfSuccess,DailyResources} from '../../../types/pf2e';
import {hasRangerMonsterHunter,hasRangerMonsterWarden,rangerPreyActive} from '../../playerRules';
import {acquiredClassFeat} from '../../playerClassFeatOwnership';
import type {NumericModifier} from '../resolution/modifiers';

export type MonsterHunterReward='Monster Hunter'|'Monster Warden';
/** Known Weaknesses' +1 is the investigator's own only on an attack stratagem. */
const weaknessKnown=(actor:Pick<Combatant,'conditions'>&Partial<Pick<Combatant,'id'|'stratagemMode'>>,againstId:string)=>
 actor.conditions.some(c=>c.name==='Known Weaknesses'&&c.vsId===againstId&&!(c.sourceId===actor.id&&actor.stratagemMode!=='attack'));
const KNOWLEDGE_IS_POWER={source:'feats:ZOr1FUlpJj1q6q3H',name:'Knowledge is Power',className:'magus',level:6} as const;
/** The wizard's feat of the same name: whichever comes first uses it up, in attack as in defense. */
const WIZARDS_KNOWLEDGE='feats:tDTZWLqV2u3PxppS';
const wizardsKnowledge=(a:Combatant)=>ownsPublishedFeat(a,WIZARDS_KNOWLEDGE,['Class','Archetype']);
export const ownsKnowledgeIsPower=(a:Combatant)=>ownsReviewedClassFeat(a,KNOWLEDGE_IS_POWER)||wizardsKnowledge(a);
const knowledgeIds:readonly (string|undefined)[]=[KNOWLEDGE_IS_POWER.source,WIZARDS_KNOWLEDGE];
const knowledgeReward=(name:MonsterHunterReward,defense:'ac'|'save'|'maneuver')=>defense==='maneuver'?undefined:name==='Monster Hunter'?'Knowledge is Power: Attack':defense==='ac'?'Knowledge is Power: AC':'Knowledge is Power: Save';
export function monsterHunterCandidates(actor:Pick<Combatant,'conditions'>&Partial<Pick<Combatant,'id'|'stratagemMode'>>,name:MonsterHunterReward,againstId:string|undefined,defense:'ac'|'save'|'maneuver'='ac'):NumericModifier[]{
 if(!againstId)return [];
 const known=actor.conditions.some(c=>c.name===name&&c.vsId===againstId);
 const other=actor.conditions.some(c=>c.name===knowledgeReward(name,defense)&&c.vsId===againstId&&knowledgeIds.includes(c.applicationId)&&c.expiresAt==='start'&&c.expiresOnId===c.sourceId&&Number.isSafeInteger(c.durationRounds)&&c.durationRounds!>0&&c.durationRounds!<=10);
 return [...(known?[{source:name,type:'circumstance' as const,value:name==='Monster Hunter'?1:2}]:name==='Monster Hunter'&&weaknessKnown(actor,againstId)?[{source:'Known Weaknesses',type:'circumstance' as const,value:1}]:[]),
 ...(other?[{source:KNOWLEDGE_IS_POWER.name,type:'circumstance' as const,value:1}]:[])];
}
/** Modifiers to the next saving throw against one creature: Monster Warden and
 * Predictable!. Both are spent by that save (consumeNextSaveModifiers). */
export function nextSaveModifiers(actor:Pick<Combatant,'conditions'>,againstId:string|undefined):NumericModifier[]{
 return [...monsterHunterCandidates(actor,'Monster Warden',againstId,'save'),
  ...actor.conditions.flatMap((c):NumericModifier[]=>againstId&&c.vsId===againstId&&c.nextSaveModifier?[{source:c.name,type:'circumstance',value:c.nextSaveModifier}]:[])];
}
export function consumeNextSaveModifiers(conditions:ConditionInstance[],againstId:string):ConditionInstance[]{
 return consumeMonsterHunterReward(conditions,'Monster Warden',againstId,'save').flatMap(c=>c.vsId===againstId&&c.nextSaveModifier?c.nextAttack?[]:[{...c,nextSaveModifier:undefined}]:[c]);
}
/** A save against this creature has been rolled: every bonus to the next one is used. */
export function spendNextSave(actor:Combatant,againstId:string):Combatant{
 const spent=spendEsotericWarden(actor,againstId,'save');
 return {...spent,conditions:consumeNextSaveModifiers(spent.conditions,againstId)};
}
/** Roll settlement, not preview or a failed visibility flat check, consumes the reward. */
export function consumeMonsterHunterReward(conditions:ConditionInstance[],name:MonsterHunterReward,againstId:string,defense:'ac'|'save'|'maneuver'='ac'):ConditionInstance[]{
 return conditions.filter(c=>!((c.name===name||name==='Monster Hunter'&&c.name==='Known Weaknesses'||c.name===knowledgeReward(name,defense)&&c.applicationId===KNOWLEDGE_IS_POWER.source||
  c.applicationId===WIZARDS_KNOWLEDGE&&name==='Monster Warden'&&defense!=='maneuver')&&c.vsId===againstId));
}
/** A stable key identifies an individual, never an entire monster type.
 * Legacy/checkpoint-only creatures retain the encounter-local fallback. */
export function monsterHunterCreatureKey(target:Combatant):string|undefined{
 return target.monsterHunterCreatureKey?.trim()||undefined;
}
export function alreadyGrantedMonsterHunter(hunter:Combatant,target:Combatant):boolean{
 const key=monsterHunterCreatureKey(target);
 return !!hunter.monsterHunterGrantedIds?.includes(target.id)||!!key&&!!hunter.daily?.monsterHunterDailyGrants?.includes(key);
}
export function canTellMonsterHunter(hunter:Combatant,ally:Combatant):boolean{
 if(ally.id===hunter.id)return !hunter.defeated;
 if(ally.side!==hunter.side||ally.defeated||ally.conditions.some(c=>['Deafened','Unconscious'].includes(c.name)))return false;
 // Explicit selection adjudicates actual communication. Reject known
 // incompatible languages, but do not infer unknown companion languages.
 if(hunter.languages?.length&&ally.languages?.length&&!hunter.languages.some(l=>ally.languages!.some(a=>a.toLowerCase()===l.toLowerCase())))return false;
 return true;
}
/** Explicitly chosen recipients only; no global automatic party sharing. */
export function grantMonsterHunterRewards(state:readonly Combatant[],hunterId:string,targetId:string,degree:DegreeOfSuccess|undefined,toldIds:readonly string[]):Combatant[]{
 const hunter=state.find(c=>c.id===hunterId),target=state.find(c=>c.id===targetId);
 if(!hunter||!target||hunter.defeated||target.defeated||target.side!=='enemy'||degree!=='criticalSuccess'||
   !hasRangerMonsterHunter(hunter)||!rangerPreyActive(hunter,targetId)||alreadyGrantedMonsterHunter(hunter,target))return [...state];
 const recipients=new Set([hunterId,...toldIds]),warden=hasRangerMonsterWarden(hunter);
 return state.map(c=>{
   if(!recipients.has(c.id)||!canTellMonsterHunter(hunter,c))return c;
   const grant=(name:MonsterHunterReward,conditions:ConditionInstance[])=>conditions.some(k=>k.name===name&&k.vsId===targetId)?conditions:[...conditions,{name,vsId:targetId,sourceId:hunterId}];
   const attack=grant('Monster Hunter',c.conditions);
   return {...c,conditions:warden?grant('Monster Warden',attack):attack,...(c.id===hunterId?{monsterHunterGrantedIds:[...(c.monsterHunterGrantedIds??[]),targetId],...(monsterHunterCreatureKey(target)?{daily:{...c.daily,monsterHunterDailyGrants:[...new Set([...(c.daily?.monsterHunterDailyGrants??[]),monsterHunterCreatureKey(target)!])]}}:{})}:{})};
 });
}

/** Three independent next-check benefits, shared only with explicitly told
 * allies, all expiring ten rounds after the qualifying check. */
export function grantRecallCombatRewards(state:readonly Combatant[],hunterId:string,targetId:string,degree:DegreeOfSuccess|undefined,toldIds:readonly string[]):Combatant[]{
 const next=grantMonsterHunterRewards(state,hunterId,targetId,degree,toldIds);
 const owner=next.find(c=>c.id===hunterId),target=next.find(c=>c.id===targetId);
 if(!owner||!target||owner.defeated||degree!=='criticalSuccess'||!ownsKnowledgeIsPower(owner))return next;
 const told=(c:Combatant)=>(c.id===hunterId||toldIds.includes(c.id))&&canTellMonsterHunter(owner,c),lasts={sourceId:hunterId,applicationId:WIZARDS_KNOWLEDGE,durationRounds:10,expiresOnId:hunterId,expiresAt:'start' as const};
 if(wizardsKnowledge(owner)){
  const kept=(c:Combatant,vsIds:readonly string[])=>c.conditions.filter(k=>!(k.applicationId===WIZARDS_KNOWLEDGE&&k.sourceId===hunterId&&vsIds.includes(k.vsId??'')));
  const knowers=next.filter(told).map(c=>c.id);
  return next.map(c=>c.id===targetId?{...c,conditions:[...kept(c,knowers),...knowers.map(id=>({name:'Item Effect' as const,note:'Knowledge is Power',vsId:id,nextSaveModifier:-1,nextAttack:{acPenalty:1,attackerId:id},...lasts}))]}:
   knowers.includes(c.id)?{...c,conditions:[...kept(c,[targetId]),...(['Knowledge is Power: AC','Knowledge is Power: Save'] as const).map(name=>({name,vsId:targetId,...lasts}))]}:c);
 }
 const names=['Knowledge is Power: Attack','Knowledge is Power: AC','Knowledge is Power: Save'] as const;
 return next.map(c=>c.id!==hunterId&&!toldIds.includes(c.id)||!canTellMonsterHunter(owner,c)?c:{...c,conditions:[...c.conditions.filter(k=>!(names.some(n=>n===k.name)&&k.sourceId===hunterId&&k.vsId===targetId)),...names.map(name=>({name,vsId:targetId,sourceId:hunterId,applicationId:KNOWLEDGE_IS_POWER.source,durationRounds:10,expiresOnId:hunterId,expiresAt:'start' as const}))]});
}

/** Additional Recollection (L6 Ranger, feats:nU0r77AZXMXIlti6, free action):
 * when you succeed or critically succeed at Recall Knowledge on your hunted prey,
 * immediately attempt Recall Knowledge about a different creature. */
export const ADDITIONAL_RECOLLECTION='feats:nU0r77AZXMXIlti6';
export function additionalRecollectionTargets(state:readonly Combatant[],actor:Combatant,preyId:string,degree:DegreeOfSuccess|undefined,sees:(a:Combatant,b:Combatant)=>boolean):Combatant[]{
 if(actor.side!=='pc'||actor.defeated||degree!=='success'&&degree!=='criticalSuccess'||!acquiredClassFeat(actor,'ranger','additional recollection',6)||!rangerPreyActive(actor,preyId))return [];
 return state.filter(c=>c.side==='enemy'&&!c.defeated&&c.id!==preyId&&sees(actor,c));
}

/** Known Weaknesses (investigator L1, feats:iWvpq3uDZcXvBJj8): Devise a
 * Stratagem includes a Recall Knowledge check. On a critical success the
 * allies told gain +1 circumstance to their next attack roll against the
 * subject before the investigator's next turn. */
export const ownsKnownWeaknesses=(a:Combatant)=>a.side==='pc'&&acquiredClassFeat(a,'investigator','known weaknesses',1);
export function grantKnownWeaknesses(state:readonly Combatant[],investigatorId:string,targetId:string,degree:DegreeOfSuccess|undefined,toldIds:readonly string[]):Combatant[]{
 const teller=state.find(c=>c.id===investigatorId);
 if(!teller||degree!=='criticalSuccess'||!ownsKnownWeaknesses(teller))return [...state];
 return state.map(c=>c.id!==investigatorId&&!toldIds.includes(c.id)||!canTellMonsterHunter(teller,c)?c:{...c,conditions:[...c.conditions.filter(k=>!(k.name==='Known Weaknesses'&&k.vsId===targetId)),
  {name:'Known Weaknesses' as const,vsId:targetId,sourceId:investigatorId,durationRounds:1,expiresAt:'start' as const,expiresOnId:investigatorId}]});
}
/** Devise a Stratagem's d20, rolled once any Recall Knowledge check with it is done. */
export function withStratagemRoll(a:Combatant,targetId:string,d20:number,round:number):Combatant{
 return {...a,combatAssessmentOffer:undefined,devisedRoll:d20,devisedTargetId:targetId,stratagemTargetId:targetId,devisedThisTurn:true,devisedRound:round,stratagemMode:a.className?.toLowerCase()==='investigator'?'pending':'attack',stratagemUseInt:true};
}

/** Materialize only a uniquely identified living individual. Unmatched
 * pending rewards remain in the daily state until that creature reappears. */
export function restoreMonsterHunterRewards(state:readonly Combatant[]):Combatant[]{
 return state.map(c=>{
  if(c.side!=='pc'||c.defeated||!c.daily?.monsterHunterPending?.length)return c;
  let conditions=c.conditions;
  for(const pending of c.daily.monsterHunterPending){
   const matches=state.filter(t=>t.side==='enemy'&&!t.defeated&&monsterHunterCreatureKey(t)===pending.creatureKey);
   if(matches.length!==1)continue;
   const id=matches[0].id;
   for(const [name,active] of [['Monster Hunter',pending.attack],['Monster Warden',pending.defense]] as const){
    if(active&&!conditions.some(k=>k.name===name&&k.vsId===id))conditions=[...conditions,{name,vsId:id}];
   }
  }
  return conditions===c.conditions?c:{...c,conditions};
 });
}
/** Settlement rebuilds pending rewards from live conditions, so consumed
 * attack/defense bonuses cannot reappear when the next encounter begins. */
export function settleMonsterHunterDaily(actor:Combatant,state:readonly Combatant[]):DailyResources|undefined{
 const pending=new Map((actor.daily?.monsterHunterPending??[]).map(p=>[p.creatureKey,p]));
 for(const target of state.filter(t=>t.side==='enemy')){
  const key=monsterHunterCreatureKey(target);
  if(!key)continue;
  if(state.filter(t=>t.side==='enemy'&&monsterHunterCreatureKey(t)===key).length!==1)continue;
  pending.delete(key);
  if(target.defeated||actor.defeated)continue;
  const attack=actor.conditions.some(c=>c.name==='Monster Hunter'&&c.vsId===target.id);
  const defense=actor.conditions.some(c=>c.name==='Monster Warden'&&c.vsId===target.id);
  if(attack||defense)pending.set(key,{creatureKey:key,attack,defense});
 }
 if(!actor.daily&&!pending.size)return;
 return {...actor.daily,monsterHunterPending:[...pending.values()]};
}
