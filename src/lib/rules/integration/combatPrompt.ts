import type { Combatant } from '../../../types/pf2e';
import type { RuleSnapshot } from '../core/transactions';
import type { ReactionDecision } from '../core/contracts';
const labels:Record<string,string>={
 'reaction:intercept-attack':'Intercept Attack — take damage for ally',
 'reaction:reactive-strike':'Reactive Strike',
 'reaction:nimble-dodge':'Nimble Dodge',
 'reaction:shield-block':'Shield Block',
 'reaction:magic-shield-block':'Shield spell — Block',
 'reaction:phase-familiar':'Phase Familiar',
 'actions:vhO1f7oTD2s3Ncg9':'Intercept Attack — take physical damage instead',
 'reaction:orc-ferocity':'Orc Ferocity (once per day)',
 'reaction:reactive-shield':'Reactive Shield',
 'fortune:hero-point':'Spend Hero Point — reroll',
 'reaction:ancestry-save:Call on Ancient Blood':'Call on Ancient Blood',
 'reaction:ancestry-save:Orc Superstition':'Orc Superstition',
 'reaction:ancestry-save:Leshy Superstition':'Leshy Superstition',
 'fortune:ancestry-save:Halfling Luck':'Halfling Luck — reroll',
 "fortune:ancestry-save:Cat's Luck":"Cat's Luck — roll again and keep better result",
};
export function pendingCombatPrompt(snapshot:RuleSnapshot<Combatant[]>){
 const pending=snapshot.pending;
 if(!pending)return null;
 const first=pending.choices[0];
 if(!first)throw Error('Pending combat transaction has no reaction options');
 const reactor=pending.workingState.find(c=>c.id===first.reactorId);
 const trigger=pending.events.find(e=>e.id===first.eventId);
 const roll=trigger?.data.window==='hero'?{natural:Number(trigger.data.natural),total:Number(trigger.data.total)}:undefined;
 const actionId=pending.request.actionId;
 const actionLabel=/^(activity|basic):/.test(actionId)?actionId.split(':')[1].split('-').map(x=>x[0].toUpperCase()+x.slice(1)).join(' '):actionId;
 const rootActor=pending.workingState.find(c=>c.id===pending.request.actorId);
 return {transactionId:pending.request.id,windowId:pending.windowId,revision:snapshot.revision,
   reactorId:first.reactorId,reactorName:reactor?.name??'Creature',reactorSide:reactor?.side,
   rootActorName:rootActor?.name??'Creature',actionId:pending.request.actionId,
   roll,actionLabel,
   position:rootActor?{x:rootActor.x,y:rootActor.y}:undefined,
   choices:pending.choices.map(c=>({id:c.id,label:labels[c.actionId]??c.actionId,actionId:c.actionId}))};
}
/** IDs are bound to the observed window, not to any mutable selected unit. */
export function combatPromptDecision(prompt:NonNullable<ReturnType<typeof pendingCombatPrompt>>,choiceId:string|null):ReactionDecision{
 if(choiceId!==null&&!prompt.choices.some(c=>c.id===choiceId))throw Error('Choice not offered');
 return {id:JSON.stringify([prompt.transactionId,prompt.windowId,choiceId]),transactionId:prompt.transactionId,windowId:prompt.windowId,choiceId};
}
