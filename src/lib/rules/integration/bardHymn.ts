import {grantCombatTemporaryHp,expireCombatTemporaryHp} from './combatTemporaryHp';
import type {Combatant, ConditionInstance} from '../../../types/pf2e';
import { applyCombatHealing } from './combatHealing';
import {planSustainDebit,renewConditionSustain,sustainConditionChoices,refreshSelectedSustain} from './combatSustain';
import {startTurnSustainClock} from '../effects/durations';
import {applyCombatActionDebit} from './combatActionDebit';
const hymn=(c:ConditionInstance,sourceId?:string)=>c.name==='Hymn of Healing'&&(!sourceId||c.sourceId===sourceId);
const validTarget=(c:Combatant)=>!c.defeated&&!c.voidHealing&&!c.traits?.some(t=>t.toLowerCase()==='undead');
/** Keep the greater existing temporary HP pool, or replace on ties. Never stack pools. */
function grantHymnTemp(target:Combatant,sourceId:string,amount:number):Combatant{
 return amount>=target.tempHp?{...grantCombatTemporaryHp(target,amount,'hymn:'+sourceId,true),hymnTempHpSourceId:sourceId}:target;
}
export function beginHymn(state:Combatant[],sourceId:string,targetId:string,rank:number):Combatant[]{
 if(!Number.isSafeInteger(rank)||rank<1||rank>10||!state.some(c=>c.id===sourceId&&!c.defeated))return state;
 return state.map(c=>c.id===targetId&&validTarget(c)?grantHymnTemp({...c,conditions:[...c.conditions.filter(k=>!hymn(k,sourceId)),{name:'Hymn of Healing',value:2*rank,sourceId,expiresOnId:sourceId,expiresAt:'end',durationRounds:2,sustainClock:startTurnSustainClock(sourceId,4),sustainSourceKind:'spell',sustainBenefit:'refresh-temporary-hp'}]},sourceId,2*rank):c);
}
export function hymnSustainTarget(state:readonly Combatant[],sourceId:string):Combatant|undefined{
 const matches=sustainConditionChoices(state.filter(validTarget),sourceId,c=>hymn(c,sourceId)&&c.sustainBenefit==='refresh-temporary-hp');
 return matches.length===1?state.find(c=>c.id===matches[0].targetId):undefined;
}
export function sustainHymn(state:Combatant[],sourceId:string):Combatant[]{
 const target=hymnSustainTarget(state,sourceId);
 if(!target)return state;
 return state.map(c=>{
   if(c.id!==target.id)return c;
   const effect=c.conditions.find(k=>hymn(k,sourceId)&&renewConditionSustain(k,sourceId)!==null)!;
   const renewed=refreshSelectedSustain(c,sourceId,effect.name,effect.applicationId??null,k=>hymn(k,sourceId)&&k.sustainBenefit==='refresh-temporary-hp');
   return renewed?grantHymnTemp(renewed,sourceId,effect.value??0):c;
 });
}
/** Debit and benefit are committed in the same state transition. */
export function planSustainHymn(state:Combatant[],sourceId:string,turnOwnerId:string):Combatant[]|null{
 const debit=planSustainDebit(state,sourceId,turnOwnerId);
 if(!debit||!hymnSustainTarget(state,sourceId))return null;
 return sustainHymn(applyCombatActionDebit(state,debit),sourceId);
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
   return {...(expiredTemp?{...expireCombatTemporaryHp(c,'hymn:'+c.hymnTempHpSourceId),hymnTempHpSourceId:undefined}:c),conditions};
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
