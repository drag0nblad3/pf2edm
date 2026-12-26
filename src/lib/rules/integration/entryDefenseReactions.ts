import type {Combatant} from '../../../types/pf2e';
import type {ReactionChoice,RuleEvent,StateChange} from '../core/contracts';
import {entryReactionBindings,type EntryTriggerBinding} from '../core/entryTriggers';
import {matchesPredicate} from '../core/predicates';
import {triggerOptions as o} from '../core/triggerOptions.mjs';
import {embeddedEntries} from '../imports/compiledEntries';
import {entryPaymentIssue,payEntryAction} from '../resolution/entryPayment';
import type {CompiledEntry} from '../core/contracts';

/** A creature's own published reaction that raises its AC against the attack
 * that triggered it. Everything about it comes from the compiled entry. */
export const ENTRY_DEFENSE_PAYMENT='strike.entry-defense';
type Defense={entry:CompiledEntry;binding:EntryTriggerBinding;value:number};
const byCreature=new Map<string,readonly Defense[]>();
for(const [root,entries] of embeddedEntries)byCreature.set(root,entries.flatMap(entry=>entryReactionBindings({entry,ownerId:root,applicationId:entry.sourceId,order:0}).flatMap(binding=>{
 const {effects}=binding.action,[effect]=effects,{selector,type,scope,value}=effect?.data??{};
 if(effect?.type!=='reaction.check-modifier')return [];
 if(effects.length!==1||selector!=='ac'||type!=='circumstance'||scope!=='triggering-check'||typeof value!=='number')throw Error('Unsupported AC reaction: '+entry.sourceId);
 return [{entry,binding,value}];
})));
/** The stat block must still list the ability: an authored variant that drops
 * it does not keep the reaction. */
const owned=(actor:Combatant)=>(actor.side==='enemy'&&actor.recallCreatureId?byCreature.get(actor.recallCreatureId)??[]:[])
 .filter(d=>actor.abilities?.some(a=>a.name===d.binding.action.source.name&&a.actions==='reaction'));
const payer=(actor:Combatant,d:Defense)=>({actor,entry:d.entry,actionId:d.binding.action.id});

/** The +AC values this creature could pay for, for the attack window to test. */
export const entryDefenseValues=(actor:Combatant):number[]=>owned(actor).map(d=>d.value);
/** A game-run creature spends this reaction only when it changes the attack's
 * degree (user, 2026-12-21). So it is offered once the final roll is known,
 * whether the published trigger is being targeted or being hit. `turning` lists the values
 * that change the degree; `sawAttacker` is as of the attack, because attacking
 * reveals a hidden attacker. */
export function entryDefenseChoices(actor:Combatant,trigger:RuleEvent,turning:readonly number[],sawAttacker:boolean):ReactionChoice[]{
 const ready=owned(actor).filter(d=>['check.before','check.degree'].includes(d.binding.trigger.event)&&turning.includes(d.value)&&!entryPaymentIssue(payer(actor,d)));
 if(!ready.length)return [];
 const options=[o.attack,o.targetsSelf,...(sawAttacker?[o.seen]:[]),...(actor.conditions.some(c=>c.name==='Encumbered')?[]:[o.unencumbered]),o.hit];
 return ready.filter(d=>matchesPredicate(d.binding.trigger.predicate,{source:d.binding.action.source,actionId:d.binding.action.id,actorId:trigger.actorId,targetIds:[actor.id],traits:{},options,facts:{}}))
  .map(d=>({id:JSON.stringify([trigger.id,actor.id,d.binding.action.id]),eventId:trigger.id,reactorId:actor.id,actionId:d.binding.action.id}));
}
export function entryDefensePayment(actor:Combatant,choice:ReactionChoice,trigger:RuleEvent):StateChange|undefined{
 const defense=owned(actor).find(d=>d.binding.action.id===choice.actionId);
 return defense&&{id:choice.id+':spend',type:ENTRY_DEFENSE_PAYMENT,entityId:actor.id,source:defense.binding.action.source,data:{actionId:choice.actionId,eventId:trigger.id,value:defense.value}};
}
export function applyEntryDefensePayment(state:readonly Combatant[],change:StateChange):Combatant[]{
 const actor=state.find(c=>c.id===change.entityId),defense=actor&&owned(actor).find(d=>d.binding.action.id===change.data.actionId);
 if(change.type!==ENTRY_DEFENSE_PAYMENT||!actor||!defense||change.source.id!==defense.entry.sourceId||change.data.value!==defense.value)throw Error('Invalid AC reaction receipt');
 const paid=payEntryAction(payer(actor,defense));
 return state.map(c=>c.id===paid.id?paid:c);
}

/** A creature's own published Shield Block. Its native owner is the player's:
 * the same Hardness, shield damage and reaction debit. */
const blocksByCreature=new Map([...embeddedEntries].map(([root,entries])=>[root,entries.flatMap(entry=>entryReactionBindings({entry,ownerId:root,applicationId:entry.sourceId,order:0}).filter(binding=>{
 const {effects}=binding.action;
 if(effects[0]?.type!=='reaction.shield-block')return false;
 if(effects.length!==1||effects[0].data.prevents!=='hardness'||entry.resources.length)throw Error('Unsupported Shield Block: '+entry.sourceId);
 return true;
}))]));
export function ownsEntryShieldBlock(actor:Combatant,trigger:RuleEvent,options:readonly string[]):boolean{
 return actor.side==='enemy'&&!!actor.recallCreatureId&&trigger.actorId!==actor.id&&(blocksByCreature.get(actor.recallCreatureId)??[]).some(b=>
  actor.abilities?.some(a=>a.name===b.action.source.name&&a.actions==='reaction')&&b.trigger.event===trigger.type&&
  matchesPredicate(b.trigger.predicate,{source:b.action.source,actionId:b.action.id,actorId:trigger.actorId,targetIds:[actor.id],traits:{},options,facts:{}}));
}
