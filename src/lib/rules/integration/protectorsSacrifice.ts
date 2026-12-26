import {noteCast} from './recentCasts';
import type {Combatant} from '../../../types/pf2e';
import type {RuleEvent,ReactionChoice,StateChange} from '../core/contracts';
import {isDniSpell} from '../../compendium/contentDni';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {cannotAct,hasCondition} from '../combat/conditionState';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import {spellCastingIssue,rollSpellDisruption} from './spellDisruption';

export const PROTECTORS_SACRIFICE='spells:rQYob0QMJ0I1U2sU';
export const SACRIFICE_PAYMENT='strike.protectors-sacrifice';
const source={id:PROTECTORS_SACRIFICE,kind:'spell' as const,name:"Protector's Sacrifice"};
/** A shared pool of Hit Points and regeneration settle their own damage. */
function ordinaryRecipient(state:readonly Combatant[],a:Combatant){
 return a.side==='pc'&&!a.defeated&&a.currentHp>0&&a.companionKind!=='eidolon'&&!a.mergedFamiliar&&!a.regenerationState&&!state.some(c=>c.masterCombatantId===a.id&&c.companionKind==='eidolon');
}
/** Whoever has the focus spell can cast it: from the Protection domain, or from Blessed Sacrifice. */
function candidate(state:readonly Combatant[],casterId:string,targetId:string,amount:number){
 const caster=state.find(c=>c.id===casterId),target=state.find(c=>c.id===targetId);
 if(!caster||!target||caster===target||caster.masterCombatantId||caster.isSummoned||!ordinaryRecipient(state,caster)||!ordinaryRecipient(state,target)||
    !Number.isSafeInteger(amount)||amount<1||cannotAct(caster)||hasCondition(caster,'Confused')||
    creatureDistanceFt(caster,target)>30||
    isDniSpell(source.name,source.id)||!Number.isSafeInteger(caster.focusPointsCurrent)||(caster.focusPointsCurrent??0)<1)return;
 const spells=(caster.focusSpells??[]).filter(s=>s.name===source.name&&s.publishedSpellSourceId===source.id&&s.isFocus&&!s.isCantrip&&s.actions==='reaction');
 if(spells.length!==1||spellCastingIssue(caster,spells[0])||!combatReactionEligible(caster,{id:source.id,traits:spells[0].traits??['manipulate']}))return;
 return {caster,spell:spells[0],amount:Math.min(amount,3*Math.ceil(caster.level/2))};
}
export function sacrificeCandidates(state:readonly Combatant[],trigger:RuleEvent):ReactionChoice[]{
 if(trigger.data.window!=='protectors-sacrifice'||trigger.targetIds.length!==1||typeof trigger.data.amount!=='number')return [];
 return state.filter(c=>!!candidate(state,c.id,trigger.targetIds[0],Number(trigger.data.amount))).map(c=>({id:JSON.stringify([trigger.id,c.id,source.id]),eventId:trigger.id,reactorId:c.id,actionId:source.id}));
}
export function sacrificePayment(state:readonly Combatant[],choice:ReactionChoice,trigger:RuleEvent,natural:number):StateChange{
 const c=candidate(state,choice.reactorId,trigger.targetIds[0],Number(trigger.data.amount));
 if(!c||!Number.isInteger(natural)||natural<1||natural>20)throw Error('Protector sacrifice unavailable');
 const amount=rollSpellDisruption(c.caster,c.spell,()=>natural,true).success?c.amount:0;
 return {id:choice.id+':pay',type:SACRIFICE_PAYMENT,entityId:c.caster.id,source,data:{targetId:trigger.targetIds[0],eventId:trigger.id,pendingAmount:trigger.data.amount,natural,amount}};
}
/** Those who could take this damage, or part of it, on themselves. */
export const sacrificeCasters=(state:readonly Combatant[],targetId:string,amount:number):string[]=>
 state.filter(c=>!!candidate(state,c.id,targetId,amount)).map(c=>c.id);
export const mayRedirectDamage=(state:readonly Combatant[],targetId:string)=>sacrificeCasters(state,targetId,1).length>0;
export function applySacrificePayment(state:readonly Combatant[],change:StateChange):Combatant[]{
 const {targetId,eventId,pendingAmount,natural,amount}=change.data;
 const c=typeof targetId==='string'&&typeof pendingAmount==='number'?candidate(state,change.entityId,targetId,pendingAmount):undefined;
 if(!c||typeof eventId!=='string'||typeof natural!=='number'||!Number.isInteger(natural)||natural<1||natural>20||
    change.source.id!==source.id||change.source.kind!==source.kind||change.id!==JSON.stringify([eventId,change.entityId,source.id])+':pay'||
    amount!==(rollSpellDisruption(c.caster,c.spell,()=>natural,true).success?c.amount:0))throw Error('Invalid Protector sacrifice receipt');
 const paid=spendCombatReaction(c.caster,{id:source.id,traits:c.spell.traits??['manipulate']});
 return noteCast(state.map(a=>a.id===paid.id?{...paid,focusPointsCurrent:(paid.focusPointsCurrent??0)-1}:a),paid.id);
}
