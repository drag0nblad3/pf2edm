import type {Combatant} from '../../../types/pf2e';
import {ownsAncestryAbility} from '../../ancestryReactions';
import type {EntryTriggerBinding} from '../core/entryTriggers';
import {entryReactionBindings} from '../core/entryTriggers';
import type {CompiledEntry,Predicate,RuleSource} from '../core/contracts';
import {matchesPredicate} from '../core/predicates';
import {triggerOptions as o} from '../core/triggerOptions.mjs';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import {compiledEntry} from '../imports/compiledEntries';
import {dyingAfterDamage} from '../integration/dyingState';
import {spendItemUse} from '../resolution/itemUses';
import {entryPaymentIssue,payEntryAction} from '../resolution/entryPayment';
import {affixedArmorDose} from '../integration/affixedArmorActivation';
import {canActivateAffixed} from '../integration/affixedDose';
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
/** What keeps its owner up: `true` is an owned reaction, a source ID is the
 * talisman on the worn armor, which costs no reaction. */
export type SurvivalChoice=true|string;
export const survivalActionId=(choice:SurvivalChoice)=>choice===true?'reaction:orc-ferocity':choice;
/** Whether lethal damage to this creature may need its player's answer. */
export const mayChooseSurvival=(actor:Combatant):boolean=>actor.reactionAvailable&&reactions.some(r=>r.owned(actor))||survivalTalisman(actor)!==undefined;
function survivalTalisman(actor:Combatant){
 const dose=affixedArmorDose(actor),survive=dose?.talisman.survive;
 return dose&&survive&&canActivateAffixed(actor)?{...survive,source:dose.talisman.source,stock:dose.stock}:undefined;
}

/** Whether this much damage kills rather than knocks out: massive damage, or a dying value at the limit. */
export function killsOutright(actor:Combatant,damage:number,critical:boolean,nonlethal:boolean):boolean{
 const drained=Math.max(0,...actor.conditions.filter(c=>c.name==='Drained').map(c=>c.value??1));
 return isMassiveDamage(damage,effectiveMaxHp(actor.maxHp,drained,actor.level??1))||!nonlethal&&dyingAfterDamage(actor,critical).dead;
}
/** Damage must already include resistances and weaknesses; temporary Hit
 * Points absorb it first. Death from massive damage or Dying never offers it. */
function available(actor:Combatant,damage:number,critical:boolean,nonlethal:boolean):{reaction?:SurvivalReaction;talisman?:NonNullable<ReturnType<typeof survivalTalisman>>}{
 if(actor.side!=='pc'||actor.currentHp<=0||!Number.isSafeInteger(damage))return {};
 const survivable=!killsOutright(actor,damage,critical,nonlethal);
 const options=[o.targetsSelf,...(damage>=actor.currentHp+actor.tempHp?[o.toZero]:[]),...(survivable?[o.survivable]:[])];
 const triggered=(source:RuleSource,actionId:string,predicate:Predicate|undefined)=>matchesPredicate(predicate,{source,actionId,actorId:actor.id,targetIds:[actor.id],traits:{},options,facts:{}});
 const talisman=survivalTalisman(actor);
 return {talisman:talisman&&triggered(talisman.source,talisman.source.id,talisman.predicate)?talisman:undefined,reaction:reactions.find(r=>r.owned(actor)&&!r.spentBefore?.(actor)&&!entryPaymentIssue(payer(actor,r))&&
  triggered(r.binding.action.source,r.binding.action.id,r.binding.trigger.predicate))};
}
/** How deadly a hit is, for the reactions to being taken to 0 Hit Points. */
export interface Lethality {critical?:boolean;nonlethal?:boolean;/** It kills outright at 0 Hit Points, which no reaction to a knockout answers. */death?:boolean}
/** Everything the player may answer this damage with. */
export function survivalChoices(actor:Combatant,damage:number,critical:boolean,nonlethal=false):SurvivalChoice[]{
 const {reaction,talisman}=available(actor,damage,critical,nonlethal);
 return [...(reaction?[true as const]:[]),...(talisman?[talisman.source.id]:[])];
}
export function survivalReactionEligible(actor:Combatant,damage:number,critical:boolean,nonlethal=false):boolean{
 return survivalChoices(actor,damage,critical,nonlethal).length>0;
}
/** What the spent talisman does. Its healing roll belongs to the damage. */
export function spendSurvivalTalisman(actor:Combatant,damage:number,critical:boolean,nonlethal=false){
 const {talisman}=available(actor,damage,critical,nonlethal);
 if(!talisman)throw Error('Survival talisman no longer eligible');
 return {healing:talisman.healing,enfeebled:talisman.enfeebled,sourceId:talisman.source.id,applicationId:talisman.stock.id,consumables:spendItemUse(actor,talisman.stock.id).consumables};
}
/** Reaction and daily use together. The damage owner calls this once, in the
 * same transition that leaves the owner at 1 Hit Point. */
export function paySurvivalReaction(actor:Combatant,damage:number,critical:boolean,nonlethal=false):Combatant{
 const {reaction}=available(actor,damage,critical,nonlethal);
 if(!reaction)throw Error('Survival reaction no longer eligible');
 return payEntryAction(payer(actor,reaction));
}
/** Daily uses that a revived owner no longer has. */
export function exhaustSurvivalReactions(actor:Combatant):string[]{
 return reactions.filter(r=>r.owned(actor)).flatMap(r=>r.entry.resources.map(p=>p.id));
}
