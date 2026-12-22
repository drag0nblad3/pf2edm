import type {Combatant} from '../../../types/pf2e';
import {ownsAncestryAbility} from '../../ancestryReactions';
import type {EntryTriggerBinding} from '../core/entryTriggers';
import {entryReactionBindings} from '../core/entryTriggers';
import type {CompiledEntry} from '../core/contracts';
import {matchesPredicate} from '../core/predicates';
import {triggerOptions as o} from '../core/triggerOptions.mjs';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import {compiledEntry} from '../imports/compiledEntries';
import {dyingAfterDamage} from '../integration/dyingState';
import {entryPaymentIssue,payEntryAction} from '../resolution/entryPayment';
import {effectiveMaxHp,isMassiveDamage} from './vitality';

type SurvivalReaction={entry:CompiledEntry;binding:EntryTriggerBinding;owned(actor:Combatant):boolean;spentBefore?(actor:Combatant):boolean};
/** A reaction that keeps its owner at 1 Hit Point and raises Wounded by 1. The
 * damage owner settles exactly that, so any other published result is refused. */
function survival(sourceId:string,owned:SurvivalReaction['owned'],spentBefore?:SurvivalReaction['spentBefore']):SurvivalReaction{
 const entry=compiledEntry(sourceId),bindings=entryReactionBindings({entry,ownerId:'owner',applicationId:sourceId,order:0});
 const effects=bindings[0]?.action.effects??[],[effect]=effects;
 if(bindings.length!==1||effects.length!==1||effect.type!=='reaction.survive'||effect.data.hitPoints!==1||effect.data.wounded!==1)throw Error('Not a survival reaction: '+sourceId);
 return {entry,binding:bindings[0],owned,spentBefore};
}
const reactions:readonly SurvivalReaction[]=[
 // Saves made before entry pools recorded this use by name.
 survival('feats:PlhPpdwIV0rIAJ8K',a=>ownsAncestryAbility(a,'Orc Ferocity'),a=>a.daily?.ancestryUses?.includes('Orc Ferocity')===true),
 survival('feats:P10KdjTbRcgXG0JM',a=>!!ownedArchetypeGrant(a,'ferocityMimicry')),
];
const payer=(actor:Combatant,r:SurvivalReaction)=>({actor,entry:r.entry,actionId:r.binding.action.id});
export const ownsSurvivalReaction=(actor:Combatant):boolean=>reactions.some(r=>r.owned(actor));

/** Damage must already include resistances and weaknesses; temporary Hit
 * Points absorb it first. Death from massive damage or Dying never offers it. */
function available(actor:Combatant,damage:number,critical:boolean,nonlethal:boolean):SurvivalReaction|undefined{
 if(actor.side!=='pc'||actor.currentHp<=0||!Number.isSafeInteger(damage))return;
 const drained=Math.max(0,...actor.conditions.filter(c=>c.name==='Drained').map(c=>c.value??1));
 const survivable=!isMassiveDamage(damage,effectiveMaxHp(actor.maxHp,drained,actor.level??1))&&(nonlethal||!dyingAfterDamage(actor,critical).dead);
 const options=[o.targetsSelf,...(damage>=actor.currentHp+actor.tempHp?[o.toZero]:[]),...(survivable?[o.survivable]:[])];
 return reactions.find(r=>r.owned(actor)&&!r.spentBefore?.(actor)&&!entryPaymentIssue(payer(actor,r))&&
  matchesPredicate(r.binding.trigger.predicate,{source:r.binding.action.source,actionId:r.binding.action.id,actorId:actor.id,targetIds:[actor.id],traits:{},options,facts:{}}));
}
export function survivalReactionEligible(actor:Combatant,damage:number,critical:boolean,nonlethal=false):boolean{
 return !!available(actor,damage,critical,nonlethal);
}
/** Reaction and daily use together. The damage owner calls this once, in the
 * same transition that leaves the owner at 1 Hit Point. */
export function paySurvivalReaction(actor:Combatant,damage:number,critical:boolean,nonlethal=false):Combatant{
 const reaction=available(actor,damage,critical,nonlethal);
 if(!reaction)throw Error('Survival reaction no longer eligible');
 return payEntryAction(payer(actor,reaction));
}
/** Daily uses that a revived owner no longer has. */
export function exhaustSurvivalReactions(actor:Combatant):string[]{
 return reactions.filter(r=>r.owned(actor)).flatMap(r=>r.entry.resources.map(p=>p.id));
}
