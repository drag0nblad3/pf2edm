import {grantSustainedTemporaryHp,expireCombatTemporaryHp,reconcileCombatTemporaryHp} from './combatTemporaryHp';
import type {Combatant, ConditionInstance} from '../../../types/pf2e';
import { applyCombatHealing } from './combatHealing';
import {planSustainCondition,sustainConditionChoices,refreshSustainApplication} from './combatSustain';
import {startTurnSustainClock} from '../effects/durations';
const hymn=(c:ConditionInstance,sourceId?:string)=>c.name==='Hymn of Healing'&&(!sourceId||c.sourceId===sourceId);
const validTarget=(c:Combatant)=>!c.defeated&&!c.voidHealing&&!c.traits?.some(t=>t.toLowerCase()==='undead');
export function beginHymn(state:Combatant[],sourceId:string,targetId:string,rank:number):Combatant[]{
 if(!Number.isSafeInteger(rank)||rank<1||rank>10||!state.some(c=>c.id===sourceId&&!c.defeated))return state;
 const effect:ConditionInstance={name:'Hymn of Healing',value:2*rank,sourceId,expiresOnId:sourceId,expiresAt:'end',durationRounds:2,sustainClock:startTurnSustainClock(sourceId,4),sustainSourceKind:'spell',sustainBenefit:'refresh-temporary-hp'};
 return state.map(c=>c.id===targetId&&validTarget(c)?grantSustainedTemporaryHp({...c,conditions:[...c.conditions.filter(k=>!hymn(k,sourceId)),effect]},effect):c);
}
const hymnChoice=(state:readonly Combatant[],sourceId:string)=>{
 const matches=sustainConditionChoices(state.filter(validTarget),sourceId,c=>hymn(c,sourceId)&&c.sustainBenefit==='refresh-temporary-hp');
 return matches.length===1?matches[0]:undefined;
};
export function hymnSustainTarget(state:readonly Combatant[],sourceId:string):Combatant|undefined{
 const choice=hymnChoice(state,sourceId);
 return choice?state.find(c=>c.id===choice.targetId):undefined;
}
export function sustainHymn(state:Combatant[],sourceId:string):Combatant[]{
 const choice=hymnChoice(state,sourceId);
 return choice?refreshSustainApplication(state,sourceId,choice.targetId,choice.name,choice.applicationId)??state:state;
}
export function planSustainHymn(state:Combatant[],sourceId:string,turnOwnerId:string):Combatant[]|null{
 const choice=hymnChoice(state,sourceId);
 return choice?planSustainCondition(state,sourceId,turnOwnerId,choice.targetId,choice.name,choice.applicationId):null;
}
/** Duration and temporary-HP boundaries still occur in an incapacitated
 * caster's initiative slot. A missing source, unlike an inactive source,
 * has no further encounter clock. */
export function expireHymnTurnGrants(state:Combatant[],startingIds:readonly string[]):Combatant[]{
 const ids=new Set(startingIds);
 const activeSources=new Set(state.map(c=>c.id));
 return state.map(c=>{
   const expiredTemp=c.hymnTempHpSourceId&&(ids.has(c.hymnTempHpSourceId)||!activeSources.has(c.hymnTempHpSourceId));
   const conditions=c.conditions.flatMap(k=>{
     if(!hymn(k))return [k];
     if(!k.sourceId||!activeSources.has(k.sourceId))return [];
     return [k];
   });
   return reconcileCombatTemporaryHp({... (expiredTemp?{...expireCombatTemporaryHp(c,'hymn:'+c.hymnTempHpSourceId),hymnTempHpSourceId:undefined}:c),conditions});
 });
}
/** After normal duration ticks, apply the largest fast healing value. */
export function startHymnTurn(state:Combatant[],startingIds:readonly string[]):Combatant[]{
 const ids=new Set(startingIds);
 let next=expireHymnTurnGrants(state,startingIds);
 for(const id of ids){
   const recipient=next.find(c=>c.id===id&&validTarget(c));
   if(!recipient)continue;
   const amount=Math.max(0,...recipient.conditions.filter(k=>hymn(k)).map(k=>k.value??0));
   if(amount>0)next=applyCombatHealing(next,id,amount).state;
 }
 return next;
}
