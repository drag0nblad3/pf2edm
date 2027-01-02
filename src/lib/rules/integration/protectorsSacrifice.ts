import {noteCast} from './recentCasts';
import type {Combatant} from '../../../types/pf2e';
import type {RuleEvent,ReactionChoice,StateChange} from '../core/contracts';
import {isDniSpell} from '../../compendium/contentDni';
import {isNear} from '../combat/gridGeometry';
import {cannotAct,hasCondition} from '../combat/conditionState';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import {applyNobleBloom,nobleBloomEligible} from './ancestryDamageReactions';
import {killsOutright,type Lethality} from '../effects/survivalReaction';
import {ownsPublishedFeat} from '../imports/ownedRuleAdmission';
import {spellCastingIssue,rollSpellDisruption} from './spellDisruption';

export const PROTECTORS_SACRIFICE='spells:rQYob0QMJ0I1U2sU';
/** Duskwalker, once a day: takes 1 + level of the damage that would drop an ally within 30 feet. */
export const WILLING_DEATH='feats:tP8pws78OOmobWjB';
const willing={id:WILLING_DEATH,kind:'feat' as const,name:'Willing Death'};
/** Noble Bloom: nobody takes the damage. The ally stays at 1 Hit Point, and both are Wounded. */
export const NOBLE_BLOOM='feats:B7VfoCspflTNfmde';
const bloom={id:NOBLE_BLOOM,kind:'feat' as const,name:'Noble Bloom'};
export const isSacrifice=(actionId:string)=>actionId===PROTECTORS_SACRIFICE||actionId===WILLING_DEATH||actionId===NOBLE_BLOOM;
/** Damage that another creature takes, or keeps from landing at all (`prevented`). */
export type DamageSacrifice={casterId:string;amount:number;prevented?:true};
/** The accepted offer as the damage settlement reads it, or nothing when it did not help. */
export const sacrificeFrom=(paid:StateChange|undefined):DamageSacrifice|undefined=>
 paid&&Number(paid.data.amount)>0?{casterId:paid.entityId,amount:Number(paid.data.amount),...(paid.source.id===NOBLE_BLOOM?{prevented:true as const}:{})}:undefined;
export const SACRIFICE_PAYMENT='strike.protectors-sacrifice';
const source={id:PROTECTORS_SACRIFICE,kind:'spell' as const,name:"Protector's Sacrifice"};
/** A shared pool of Hit Points and regeneration settle their own damage. */
function ordinaryRecipient(state:readonly Combatant[],a:Combatant){
 return a.side==='pc'&&!a.defeated&&a.currentHp>0&&a.companionKind!=='eidolon'&&!a.mergedFamiliar&&!a.regenerationState&&!state.some(c=>c.masterCombatantId===a.id&&c.companionKind==='eidolon');
}
function volunteer(state:readonly Combatant[],volunteerId:string,targetId:string,amount:number){
 const actor=state.find(c=>c.id===volunteerId),target=state.find(c=>c.id===targetId);
 if(!actor||!target||actor===target||actor.isSummoned||!ownsPublishedFeat(actor,WILLING_DEATH,['Ancestry'])||!ordinaryRecipient(state,actor)||!ordinaryRecipient(state,target)||
  !Number.isSafeInteger(amount)||amount<target.currentHp+target.tempHp||actor.daily?.classFeatureDailyUses?.includes(WILLING_DEATH)||!isNear(actor,target,30)||
  !combatReactionEligible(actor,{id:WILLING_DEATH,traits:['duskwalker']}))return;
 return {actor,amount:Math.min(amount,1+actor.level)};
}
function bloomer(state:readonly Combatant[],leshyId:string,allyId:string,amount:number,{critical=false,nonlethal=false,death=false}:Lethality){
 const leshy=state.find(c=>c.id===leshyId),ally=state.find(c=>c.id===allyId);
 if(!leshy||!ally||leshy.isSummoned||!ordinaryRecipient(state,ally)||!Number.isSafeInteger(amount)||amount<ally.currentHp+ally.tempHp||!isNear(leshy,ally,30)||
  !nobleBloomEligible(leshy,ally,0,death||killsOutright(ally,amount,critical,nonlethal)))return;
 return {leshy,amount:amount-(ally.currentHp+ally.tempHp-1)};
}
const lethalityOf=(d:RuleEvent['data']):Lethality=>({critical:d.critical===true,nonlethal:d.nonlethal===true,death:d.death===true});
/** Whoever has the focus spell can cast it: from the Protection domain, or from Blessed Sacrifice. */
function candidate(state:readonly Combatant[],casterId:string,targetId:string,amount:number){
 const caster=state.find(c=>c.id===casterId),target=state.find(c=>c.id===targetId);
 if(!caster||!target||caster===target||caster.masterCombatantId||caster.isSummoned||!ordinaryRecipient(state,caster)||!ordinaryRecipient(state,target)||
    !Number.isSafeInteger(amount)||amount<1||cannotAct(caster)||hasCondition(caster,'Confused')||
    !isNear(caster,target,30)||
    isDniSpell(source.name,source.id)||!Number.isSafeInteger(caster.focusPointsCurrent)||(caster.focusPointsCurrent??0)<1)return;
 const spells=(caster.focusSpells??[]).filter(s=>s.name===source.name&&s.publishedSpellSourceId===source.id&&s.isFocus&&!s.isCantrip&&s.actions==='reaction');
 if(spells.length!==1||spellCastingIssue(caster,spells[0])||!combatReactionEligible(caster,{id:source.id,traits:spells[0].traits??['manipulate']}))return;
 return {caster,spell:spells[0],amount:Math.min(amount,3*Math.ceil(caster.level/2))};
}
export function sacrificeCandidates(state:readonly Combatant[],trigger:RuleEvent):ReactionChoice[]{
 if(trigger.data.window!=='protectors-sacrifice'||trigger.targetIds.length!==1||typeof trigger.data.amount!=='number')return [];
 return sacrificeOffers(state,trigger.targetIds[0],Number(trigger.data.amount),lethalityOf(trigger.data)).map(({casterId,actionId})=>({id:JSON.stringify([trigger.id,casterId,actionId]),eventId:trigger.id,reactorId:casterId,actionId}));
}
export function sacrificePayment(state:readonly Combatant[],choice:ReactionChoice,trigger:RuleEvent,roll:()=>number):StateChange{
 if(choice.actionId===WILLING_DEATH){
  const v=volunteer(state,choice.reactorId,trigger.targetIds[0],Number(trigger.data.amount));
  if(!v)throw Error('Willing Death unavailable');
  return {id:choice.id+':pay',type:SACRIFICE_PAYMENT,entityId:v.actor.id,source:willing,data:{targetId:trigger.targetIds[0],eventId:trigger.id,pendingAmount:trigger.data.amount,amount:v.amount}};
 }
 if(choice.actionId===NOBLE_BLOOM){
  const how=lethalityOf(trigger.data),b=bloomer(state,choice.reactorId,trigger.targetIds[0],Number(trigger.data.amount),how);
  if(!b)throw Error('Noble Bloom unavailable');
  return {id:choice.id+':pay',type:SACRIFICE_PAYMENT,entityId:b.leshy.id,source:bloom,data:{targetId:trigger.targetIds[0],eventId:trigger.id,pendingAmount:trigger.data.amount,amount:b.amount,critical:how.critical===true,nonlethal:how.nonlethal===true}};
 }
 const natural=roll(),c=candidate(state,choice.reactorId,trigger.targetIds[0],Number(trigger.data.amount));
 if(!c||!Number.isInteger(natural)||natural<1||natural>20)throw Error('Protector sacrifice unavailable');
 const amount=rollSpellDisruption(c.caster,c.spell,()=>natural,true).success?c.amount:0;
 return {id:choice.id+':pay',type:SACRIFICE_PAYMENT,entityId:c.caster.id,source,data:{targetId:trigger.targetIds[0],eventId:trigger.id,pendingAmount:trigger.data.amount,natural,amount}};
}
/** Those who could take this damage, or part of it, on themselves. */
export const sacrificeOffers=(state:readonly Combatant[],targetId:string,amount:number,how:Lethality={}):{casterId:string;actionId:string}[]=>
 state.flatMap(c=>[...(candidate(state,c.id,targetId,amount)?[{casterId:c.id,actionId:PROTECTORS_SACRIFICE}]:[]),...(volunteer(state,c.id,targetId,amount)?[{casterId:c.id,actionId:WILLING_DEATH}]:[]),...(bloomer(state,c.id,targetId,amount,how)?[{casterId:c.id,actionId:NOBLE_BLOOM}]:[])]);
/** Whether some amount of damage could be moved to another creature. */
export const mayRedirectDamage=(state:readonly Combatant[],targetId:string)=>sacrificeOffers(state,targetId,Number.MAX_SAFE_INTEGER).length>0||state.some(c=>nobleBloomEligible(c,state.find(t=>t.id===targetId)??c,0));
export function applySacrificePayment(state:readonly Combatant[],change:StateChange):Combatant[]{
 const {targetId,eventId,pendingAmount,natural,amount}=change.data;
 if(change.source.id===WILLING_DEATH){
  const v=typeof targetId==='string'&&typeof pendingAmount==='number'?volunteer(state,change.entityId,targetId,pendingAmount):undefined;
  if(!v||typeof eventId!=='string'||change.id!==JSON.stringify([eventId,change.entityId,WILLING_DEATH])+':pay'||amount!==v.amount)throw Error('Invalid Willing Death receipt');
  const paid=spendCombatReaction(v.actor,{id:WILLING_DEATH,traits:['duskwalker']});
  return state.map(a=>a.id===paid.id?{...paid,daily:{...paid.daily,classFeatureDailyUses:[...paid.daily?.classFeatureDailyUses??[],WILLING_DEATH]}}:a);
 }
 if(change.source.id===NOBLE_BLOOM){
  const b=typeof targetId==='string'&&typeof pendingAmount==='number'?bloomer(state,change.entityId,targetId,pendingAmount,lethalityOf(change.data)):undefined;
  if(!b||typeof eventId!=='string'||change.id!==JSON.stringify([eventId,change.entityId,NOBLE_BLOOM])+':pay'||amount!==b.amount)throw Error('Invalid Noble Bloom receipt');
  return applyNobleBloom(state,b.leshy.id,targetId as string,0);
 }
 const c=typeof targetId==='string'&&typeof pendingAmount==='number'?candidate(state,change.entityId,targetId,pendingAmount):undefined;
 if(!c||typeof eventId!=='string'||typeof natural!=='number'||!Number.isInteger(natural)||natural<1||natural>20||
    change.source.id!==source.id||change.source.kind!==source.kind||change.id!==JSON.stringify([eventId,change.entityId,source.id])+':pay'||
    amount!==(rollSpellDisruption(c.caster,c.spell,()=>natural,true).success?c.amount:0))throw Error('Invalid Protector sacrifice receipt');
 const paid=spendCombatReaction(c.caster,{id:source.id,traits:c.spell.traits??['manipulate']});
 return noteCast(state.map(a=>a.id===paid.id?{...paid,focusPointsCurrent:(paid.focusPointsCurrent??0)-1}:a),paid.id);
}
