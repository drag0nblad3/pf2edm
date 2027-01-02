import type {Combatant} from '../../../types/pf2e';
import type {ActionInstance,ReactionChoice,RuleEvent,StateChange} from '../core/contracts';
import {entryReactionBindings,type EntryTriggerBinding} from '../core/entryTriggers';
import {matchesPredicate} from '../core/predicates';
import {triggerOptions as o} from '../core/triggerOptions.mjs';
import {embeddedEntries} from '../imports/compiledEntries';
import {entryPaymentIssue,payEntryAction} from '../resolution/entryPayment';
import type {CompiledEntry} from '../core/contracts';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {reactionStepPlans} from './publishedScuttle';
import type {StrikeGeometry} from './atomicStrike';

/** A creature's own published reaction that raises its AC against the attack
 * that triggered it. Everything about it comes from the compiled entry. */
export const ENTRY_DEFENSE_PAYMENT='strike.entry-defense';
export const ENTRY_DEFENSE_STEP='strike.entry-defense-step';
type Defense={entry:CompiledEntry;binding:EntryTriggerBinding;value:number;stepAfter:boolean};
const byCreature=new Map<string,readonly Defense[]>();
for(const [root,entries] of embeddedEntries)byCreature.set(root,entries.flatMap(entry=>entryReactionBindings({entry,ownerId:root,applicationId:entry.sourceId,order:0}).flatMap(binding=>{
 const {effects}=binding.action,[effect]=effects,{selector,type,scope,value,stepAfter}=effect?.data??{};
 if(effect?.type!=='reaction.check-modifier')return [];
 if(effects.length!==1||selector!=='ac'||type!=='circumstance'||scope!=='triggering-check'||typeof value!=='number')throw Error('Unsupported AC reaction: '+entry.sourceId);
 return [{entry,binding,value,stepAfter:stepAfter===true}];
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
 return defense&&{id:choice.id+':spend',type:ENTRY_DEFENSE_PAYMENT,entityId:actor.id,source:defense.binding.action.source,data:{actionId:choice.actionId,eventId:trigger.id,value:defense.value,...(defense.stepAfter?{stepAfter:true}:{})}};
}
export function applyEntryDefensePayment(state:readonly Combatant[],change:StateChange):Combatant[]{
 const actor=state.find(c=>c.id===change.entityId),defense=actor&&owned(actor).find(d=>d.binding.action.id===change.data.actionId);
 if(change.type!==ENTRY_DEFENSE_PAYMENT||!actor||!defense||change.source.id!==defense.entry.sourceId||change.data.value!==defense.value)throw Error('Invalid AC reaction receipt');
 const paid=payEntryAction(payer(actor,defense));
 return state.map(c=>c.id===paid.id?paid:c);
}
export function planEntryDefenseStep(state:readonly Combatant[],instance:ActionInstance,defenderId:string,attackerId:string,geometry:StrikeGeometry):{change:StateChange;event:RuleEvent}|undefined{
 const defender=state.find(c=>c.id===defenderId),attacker=state.find(c=>c.id===attackerId);
 if(!defender||defender.defeated||defender.currentHp<=0)return;
 const plans=reactionStepPlans(state,defender,{encounter:geometry.encounter,tileMap:geometry.tileMap,strike:geometry});
 if(!plans.length)return;
 const best=[...plans].sort((a,b)=>{
  const da=attacker?creatureDistanceFt({...defender,x:a.x,y:a.y,zFt:a.zFt},attacker):0;
  const db=attacker?creatureDistanceFt({...defender,x:b.x,y:b.y,zFt:b.zFt},attacker):0;
  return db-da||a.x-b.x||a.y-b.y;
 })[0];
 const source={id:ENTRY_DEFENSE_STEP,kind:'creature' as const,name:'Step'};
 const change:StateChange={id:instance.id+':entry-defense-step',type:ENTRY_DEFENSE_STEP,entityId:defender.id,source,data:{x:best.x,y:best.y,zFt:best.zFt}};
 const event:RuleEvent={id:change.id+':move',type:'movement.completed',transactionId:instance.rootId,actorId:defender.id,actionId:ENTRY_DEFENSE_STEP,targetIds:[defender.id],data:{mode:'step',x:best.x,y:best.y,zFt:best.zFt}};
 return {change,event};
}
export function applyEntryDefenseStep(state:readonly Combatant[],change:StateChange,geometry:StrikeGeometry):Combatant[]{
 const defender=state.find(c=>c.id===change.entityId),x=Number(change.data.x),y=Number(change.data.y),zFt=Number(change.data.zFt);
 if(change.type!==ENTRY_DEFENSE_STEP||!defender||!Number.isSafeInteger(x)||!Number.isSafeInteger(y)||!Number.isFinite(zFt))throw Error('Invalid AC reaction step receipt');
 const legal=reactionStepPlans(state,defender,{encounter:geometry.encounter,tileMap:geometry.tileMap,strike:geometry}).some(p=>p.x===x&&p.y===y&&p.zFt===zFt);
 if(!legal)throw Error('AC reaction step target is not a legal Step');
 return state.map(c=>c.id===defender.id?{...c,x,y,zFt}:c);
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
