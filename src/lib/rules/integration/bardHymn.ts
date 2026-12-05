import {grantCombatTemporaryHp,expireCombatTemporaryHp} from './combatTemporaryHp';
import type {Combatant, ConditionInstance} from '../../../types/pf2e';
import { applyCombatHealing } from './combatHealing';
const hymn=(c:ConditionInstance,sourceId?:string)=>c.name==='Hymn of Healing'&&(!sourceId||c.sourceId===sourceId);
const validTarget=(c:Combatant)=>!c.defeated&&!c.voidHealing&&!c.traits?.some(t=>t.toLowerCase()==='undead');
/** Keep the greater existing temporary HP pool, or replace on ties. Never stack pools. */
function grantHymnTemp(target:Combatant,sourceId:string,amount:number):Combatant{
 return amount>=target.tempHp?{...grantCombatTemporaryHp(target,amount,'hymn:'+sourceId,true),hymnTempHpSourceId:sourceId}:target;
}
export function beginHymn(state:Combatant[],sourceId:string,targetId:string,rank:number):Combatant[]{
 if(!Number.isSafeInteger(rank)||rank<1||rank>10||!state.some(c=>c.id===sourceId&&!c.defeated))return state;
 return state.map(c=>c.id===targetId&&validTarget(c)?grantHymnTemp({...c,conditions:[...c.conditions.filter(k=>!hymn(k,sourceId)),{name:'Hymn of Healing',value:2*rank,sourceId,expiresOnId:sourceId,expiresAt:'end',durationRounds:2,hymnRoundsRemaining:4,hymnSustainedThisTurn:true}]},sourceId,2*rank):c);
}
export function hymnSustainTarget(state:readonly Combatant[],sourceId:string):Combatant|undefined{
 return state.find(c=>validTarget(c)&&c.conditions.some(k=>hymn(k,sourceId)&&!k.hymnSustainedThisTurn&&(k.hymnRoundsRemaining??0)>0&&(k.durationRounds??0)>0));
}
export function sustainHymn(state:Combatant[],sourceId:string):Combatant[]{
 const target=hymnSustainTarget(state,sourceId);
 if(!target)return state;
 return state.map(c=>{
   if(c.id!==target.id)return c;
   const effect=c.conditions.find(k=>hymn(k,sourceId))!;
   return grantHymnTemp({...c,conditions:c.conditions.map(k=>k===effect?{...k,hymnSustainedThisTurn:true,durationRounds:2}:k)},sourceId,effect.value??0);
 });
}
/** After normal duration ticks, cap at four rounds and apply the largest fast healing value. */
export function startHymnTurn(state:Combatant[],startingIds:readonly string[]):Combatant[]{
 const ids=new Set(startingIds);
 const activeSources=new Set(state.filter(c=>!c.defeated).map(c=>c.id));
 let next=state.map(c=>{
   const expiredTemp=c.hymnTempHpSourceId&&(ids.has(c.hymnTempHpSourceId)||!activeSources.has(c.hymnTempHpSourceId));
   const conditions=c.conditions.flatMap(k=>{
     if(!hymn(k))return [k];
     if(!k.sourceId||!activeSources.has(k.sourceId))return [];
     if(!ids.has(k.sourceId))return [k];
     const left=(k.hymnRoundsRemaining??0)-1;
     return left>0?[{...k,hymnRoundsRemaining:left,hymnSustainedThisTurn:false}]:[];
   });
   return {...(expiredTemp?{...expireCombatTemporaryHp(c,'hymn:'+c.hymnTempHpSourceId),hymnTempHpSourceId:undefined}:c),conditions};
 });
 for(const id of ids){
   const recipient=next.find(c=>c.id===id&&validTarget(c));
   if(!recipient)continue;
   const amount=Math.max(0,...recipient.conditions.filter(k=>hymn(k)).map(k=>k.value??0));
   if(amount>0)next=applyCombatHealing(next,id,amount).state;
 }
 return next;
}
