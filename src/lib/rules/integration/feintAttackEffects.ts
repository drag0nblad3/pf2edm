import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import type {Combatant,DegreeOfSuccess} from '../../../types/pf2e';
import {refreshScopedEffect,hasScopedEffect} from '../effects/sourceScopedEffects';

const feintSource='native:basic-feint';
const tumbleSource='native:tumble-behind';
const scope=(actor:Combatant,targetId:string,sourceId:string,option:string)=>({ownerId:actor.id,targetId,sourceId,option});
const has=(actor:Combatant,targetId:string,sourceId:string,option:string)=>hasScopedEffect(actor.sourceScopedEffects??[],scope(actor,targetId,sourceId,option));
function mark(actor:Combatant,targetId:string,sourceId:string,option:string,remaining:number):Combatant{
 if(actor.id===targetId)return actor;
 return {...actor,sourceScopedEffects:refreshScopedEffect(actor.sourceScopedEffects??[],scope(actor,targetId,sourceId,option),{kind:'turns',actorId:actor.id,boundary:'end',remaining})};
}
/** Basic Feint has a melee-only success, independent longer critical success,
 * and a reversed critical failure clock on the feinter. */
export function recordBasicFeint(actor:Combatant,targetId:string,degree:DegreeOfSuccess):Combatant{
 if(degree==='failure')return actor;
 return mark(actor,targetId,feintSource,degree,degree==='success'?1:2);
}
export function ownsTumbleBehind(actor:Combatant):boolean{
 return actor.side==='pc'&&actor.level>=1&&!!actor.feats?.some(f=>/^tumble behind(?: \(rogue\)| \(swashbuckler\))?$/i.test(f.name.trim())&&f.category==='Class'&&f.level<=actor.level);
}
export function recordTumbleBehind(actor:Combatant,targetId:string,degree:DegreeOfSuccess):Combatant{
 return ownsTumbleBehind(actor)&&(degree==='success'||degree==='criticalSuccess')?mark(actor,targetId,tumbleSource,'next-attack',1):actor;
}
/** Shared Stratagem (investigator L2, feats:N4wCUZH2KG6FoGqh): a stratagem
 * hit makes the target off-guard to the designated ally's next attack before
 * the start of the investigator's next turn. Stored on the ally. */
export const SHARED_STRATAGEM_SOURCE='feats:N4wCUZH2KG6FoGqh';
export const ownsSharedStratagem=(a:Combatant)=>a.side==='pc'&&a.className?.trim().toLowerCase()==='investigator'&&a.level>=2&&!!a.feats?.some(f=>f.category==='Class'&&f.level<=a.level&&f.name.trim().toLowerCase()==='shared stratagem');
export function recordSharedStratagem(ally:Combatant,targetId:string,investigatorId:string):Combatant{
 if(ally.id===targetId)return ally;
 return {...ally,sourceScopedEffects:refreshScopedEffect(ally.sourceScopedEffects??[],scope(ally,targetId,SHARED_STRATAGEM_SOURCE,'next-attack'),{kind:'turns',actorId:investigatorId,boundary:'start',remaining:1})};
}
const contortionistSource='feats:JO3mcFvxjRp1V8XK';
/** Emotional Push (bard L2, feats:WLFvgbP8aQRhNHgZ): the target is off-guard
 * against the bard's next attack before the end of the bard's next turn. */
export const EMOTIONAL_PUSH_SOURCE='feats:WLFvgbP8aQRhNHgZ';
export function ownsEmotionalPush(actor:Combatant):boolean{
 return actor.side==='pc'&&!actor.masterCombatantId&&!!actor.feats?.some(f=>f.category==='Class'&&f.level<=actor.level&&f.name.trim().toLowerCase()==='emotional push');
}
export function recordEmotionalPush(actor:Combatant,targetId:string,ownTurn:boolean):Combatant{
 return ownsEmotionalPush(actor)?mark(actor,targetId,EMOTIONAL_PUSH_SOURCE,'next-attack',ownTurn?2:1):actor;
}
/** Unlike Tumble Behind, only the next attack against this exact creature
 * consumes the benefit. It survives the current end turn and expires at
 * the end of the owner's next turn. */
export function recordContortionistEscape(actor:Combatant,targetId:string,degree:DegreeOfSuccess,skill:string){
 return skill==='acrobatics'&&(degree==='success'||degree==='criticalSuccess')&&ownedArchetypeGrant(actor,'contortionist')?
  mark(actor,targetId,contortionistSource,'next-attack',2):actor;
}
/** Divine Disharmony (thaumaturge L1, feats:fUR72e3t7p2IcqqG): the target is
 * off-guard to the thaumaturge's attacks, not to anyone else's, until the end
 * of this turn (success) or of the next one (critical success). */
export const DIVINE_DISHARMONY_SOURCE='feats:fUR72e3t7p2IcqqG';
export function recordDivineDisharmony(actor:Combatant,targetId:string,degree:DegreeOfSuccess):Combatant{
 return degree==='success'||degree==='criticalSuccess'?mark(actor,targetId,DIVINE_DISHARMONY_SOURCE,'attacks',degree==='success'?1:2):actor;
}
/** Off-Guard is one typed circumstance penalty even if effects overlap. */
export function feintAttackOffGuard(target:Combatant,attacker:Combatant,melee:boolean):boolean{
 return melee&&(has(attacker,target.id,feintSource,'success')||has(attacker,target.id,feintSource,'criticalSuccess')||has(target,attacker.id,feintSource,'criticalFailure'))||
  ownsTumbleBehind(attacker)&&has(attacker,target.id,tumbleSource,'next-attack')||
  !!ownedArchetypeGrant(attacker,'contortionist')&&has(attacker,target.id,contortionistSource,'next-attack')||
  ownsEmotionalPush(attacker)&&has(attacker,target.id,EMOTIONAL_PUSH_SOURCE,'next-attack')||
  has(attacker,target.id,SHARED_STRATAGEM_SOURCE,'next-attack')||
  has(attacker,target.id,DIVINE_DISHARMONY_SOURCE,'attacks');
}
/** Consume an attempted attack, including an unsuccessful targeting check.
 * Tumble Behind is for the next attack, whereas Feint requires a melee
 * attack against the specific foe. Longer critical effects remain. */
export function consumeFeintAttackEffects(actor:Combatant,targetId:string,melee:boolean):Combatant{
 const effects=actor.sourceScopedEffects;
 if(!effects?.length)return actor;
 const next=effects.filter(e=>e.ownerId!==actor.id||!(e.sourceId===tumbleSource&&e.option==='next-attack'||(e.sourceId===contortionistSource||e.sourceId===EMOTIONAL_PUSH_SOURCE||e.sourceId===SHARED_STRATAGEM_SOURCE)&&e.targetId===targetId&&e.option==='next-attack'||melee&&e.targetId===targetId&&e.sourceId===feintSource&&e.option==='success'));
 return next.length===effects.length?actor:{...actor,sourceScopedEffects:next};
}

// Overextending Feint (rogue) and Goading Feint (swashbuckler, feats:hXYnwpi95E77qfAu) share one effect.
const overextendSource='native:rogue-overextending-feint';
export function ownsOverextendingFeint(actor:Combatant):boolean{
 return actor.side==='pc'&&actor.level>=1&&(actor.skillRanks?.deception??0)>=2&&!!actor.feats?.some(f=>f.category==='Class'&&['overextending feint','goading feint'].includes(f.name.trim().toLowerCase())&&f.level<=actor.level);
}
/** This alternative Feint result is stored on the feinter, but expires on
 * the affected opponent's next end turn. Ordinary success is consumed only
 * when that opponent actually rolls an attack against the feinter. */
export function recordOverextendingFeint(actor:Combatant,targetId:string,degree:DegreeOfSuccess):Combatant{
 if(!ownsOverextendingFeint(actor)||actor.id===targetId||(degree!=='success'&&degree!=='criticalSuccess'))return actor;
 return {...actor,sourceScopedEffects:refreshScopedEffect(actor.sourceScopedEffects??[],scope(actor,targetId,overextendSource,degree),{kind:'turns',actorId:targetId,boundary:'end',remaining:1})};
}
export function overextendingFeintPenalty(attacker:Pick<Combatant,'id'>,defender:Combatant|null|undefined):number{
 return defender&&ownsOverextendingFeint(defender)&&['success','criticalSuccess'].some(option=>has(defender,attacker.id,overextendSource,option))?-2:0;
}
export function consumeOverextendingFeint(defender:Combatant,attackerId:string):Combatant{
 const effects=defender.sourceScopedEffects;
 if(!effects?.length)return defender;
 const next=effects.filter(e=>e.ownerId!==defender.id||e.targetId!==attackerId||e.sourceId!==overextendSource||e.option!=='success');
 return effects.length===next.length?defender:{...defender,sourceScopedEffects:next};
}
/** Emotional Push reaction offer after a creature fails its save against an
 * emotion spell. The shared ordered damage-window tape records the choice,
 * so live settlement and receipt replay take the same path. */
export function settleEmotionalPushResponses(state:Combatant[],targetId:string,degree:DegreeOfSuccess,traits:readonly string[]|undefined,turnOwnerId:string,
 offer:(reactorId:string,actionId:string,targetId:string)=>boolean,unseen:(target:Combatant,observer:Combatant)=>string|null|undefined):Combatant[]{
 const target=state.find(c=>c.id===targetId);
 if(!target||target.side!=='enemy'||target.defeated||(degree!=='failure'&&degree!=='criticalFailure')||!traits?.some(t=>t.trim().toLowerCase()==='emotion'))return state;
 let working=state;
 for(const owner of state){
  const actor=working.find(c=>c.id===owner.id)!;
  if(!ownsEmotionalPush(actor)||actor.defeated||actor.currentHp<=0||!combatReactionEligible(actor,{id:EMOTIONAL_PUSH_SOURCE,traits:['bard','concentrate']})||unseen(target,actor)==='undetected')continue;
  if(!offer(actor.id,'reaction:emotional-push',targetId))continue;
  working=working.map(c=>c.id===actor.id?recordEmotionalPush(spendCombatReaction(c,{id:EMOTIONAL_PUSH_SOURCE,traits:['bard','concentrate']}),targetId,turnOwnerId===actor.id):c);
 }
 return working;
}
