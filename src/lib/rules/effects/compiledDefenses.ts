import type {Combatant} from '../../../types/pf2e';
import type {RuleEvent} from '../core/contracts';
import {entryReactionBindings,type EntryTriggerBinding} from '../core/entryTriggers';
import {matchesPredicate} from '../core/predicates';
import {compiledDefenseEntries,hasActionGrant,type CompiledDefenseId} from '../imports/actionGrants';
import {compiledEntry} from '../imports/compiledEntries';

/** The reactions a defender makes against one attack, played from their
 * compiled entries. The effect type names the native owner that settles it. */
const owners={'reaction:nimble-dodge':'reaction.check-modifier','reaction:reactive-shield':'reaction.raise-shield','reaction:shield-block':'reaction.shield-block'} as const satisfies Record<CompiledDefenseId,string>;
const defenses=new Map<CompiledDefenseId,readonly EntryTriggerBinding[]>(compiledDefenseEntries.map(({actionId,entryId},order)=>{
 const bindings=entryReactionBindings({entry:compiledEntry(entryId),ownerId:actionId,applicationId:actionId,order}),effects=bindings[0]?.action.effects??[];
 if(!bindings.length||effects.length!==1||effects[0].type!==owners[actionId])throw Error('Not a compiled defense: '+entryId);
 return [actionId,bindings];
}));
const effectOf=(id:CompiledDefenseId)=>defenses.get(id)![0].action.effects[0];
const dodge=effectOf('reaction:nimble-dodge').data;
if(dodge.selector!=='ac'||dodge.type!=='circumstance'||dodge.scope!=='triggering-check'||typeof dodge.value!=='number'||effectOf('reaction:reactive-shield').data.appliesTo!=='triggering-check'||effectOf('reaction:shield-block').data.prevents!=='hardness')
 throw Error('A compiled defense states something its native owner does not do');

/** `options` are the facts the attack window can prove about this defender. */
export function compiledDefenseTriggered(id:CompiledDefenseId,event:RuleEvent,defenderId:string,options:readonly string[]):boolean{
 return event.actorId!==defenderId&&defenses.get(id)!.some(b=>b.trigger.event===event.type&&matchesPredicate(b.trigger.predicate,
  {source:b.action.source,actionId:id,actorId:event.actorId,targetIds:[defenderId],traits:{},options,facts:{}}));
}
export const nimbleDodgeBonus=(actor:Combatant):number=>hasActionGrant(actor,'reaction:nimble-dodge')?Number(dodge.value):0;
