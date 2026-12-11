import { hasTrait } from './traitRegistry.ts';
import type { TraitSet } from './traitRegistry.ts';

/**
 * Source-agnostic trait applicability. The resolver supplies authoritative facts
 * and applies scoped exceptions to stable rule IDs. No rolls, mutation, resource
 * accounting or condition-specific flat checks occur here.
 */
export interface TraitRequirement {
  readonly ruleId: string;
  readonly result: 'met'|'not-met'|'unresolved';
  readonly reason: string;
}
function requirement(ruleId:string,value:boolean|undefined,reason:string):TraitRequirement {
  return {ruleId,result:value===undefined?'unresolved':value?'met':'not-met',reason};
}
export interface ActionTraitFacts {
  /** Current turn owner, not simply whether an encounter is in progress. */
  readonly onOwnTurn?:boolean;
  /** Current applicable MAP, including specific exceptions, determined by C. */
  readonly affectedByMAP?:boolean;
  /** Derived from D's current-turn finisher lock, not last action's tag. */
  readonly attackLocked?:boolean;
  readonly hasPanache?:boolean;
  /** Only the authored class/action requires this; the trait alone does not. */
  readonly finisherRequiresEligibleWeapon?:boolean;
  /** Derive from the character's actual Precise Strike rules, not a hardcoded weapon name. */
  readonly finisherWeaponEligible?:boolean;
  readonly canProduceRequiredSound?:boolean;
  readonly inEncounter?:boolean;
  /** D derives these from committed state/frequency history, not action names. */
  readonly raging?:boolean;
  readonly flourishAvailable?:boolean;
  readonly stanceAvailable?:boolean;
  readonly transcendenceAvailable?:boolean;
  readonly tacticAvailable?:boolean;
  readonly unstableAvailable?:boolean;
}
export function actionTraitRequirements(traits:TraitSet,facts:ActionTraitFacts):readonly TraitRequirement[]{
  if(traits.inputs.some(t=>t.scope!=='action')) throw Error('Action trait requirements need an action binding');
  const checks:TraitRequirement[]=[];
  const add=(id:string,v:boolean|undefined,reason:string)=>checks.push(requirement('trait:'+id,v,reason));
  if(hasTrait(traits,'attack')) add('attack:finisher-lock',facts.attackLocked===undefined?undefined:!facts.attackLocked,'An earlier Finisher prohibits further Attack actions during this turn.');
  if(hasTrait(traits,'press')){
    add('press:own-turn',facts.onOwnTurn,'Press requires the actor’s own turn.');
    add('press:map',facts.affectedByMAP,'Press requires currently applicable multiple attack penalty.');
  }
  if(hasTrait(traits,'finisher')){
    add('finisher:panache',facts.hasPanache,'Finisher requires panache.');
    if(facts.finisherRequiresEligibleWeapon) add('finisher:weapon',facts.finisherWeaponEligible,'Finisher requires an eligible weapon or unarmed attack under the applicable class feature.');
  }
  if(hasTrait(traits,'auditory')) add('auditory:production',facts.canProduceRequiredSound,'The actor must be able to produce the required sound.');
  if(hasTrait(traits,'rage')) add('rage:active',facts.raging,'Rage abilities require an active Rage.');
  if(hasTrait(traits,'concentrate')&&!hasTrait(traits,'rage')) add('concentrate:rage',facts.raging===undefined?undefined:!facts.raging,'Concentrate actions without Rage are prohibited while raging unless specifically permitted.');
  if(hasTrait(traits,'flourish')) add('flourish:frequency',facts.flourishAvailable,'Flourish frequency is exhausted for the applicable rules scope.');
  if(hasTrait(traits,'stance')){
    add('stance:encounter',facts.inEncounter,'A stance can be entered only in encounter mode.');
    add('stance:cooldown',facts.stanceAvailable,'A stance action cannot be repeated until its one-round cooldown expires.');
  }
  if(hasTrait(traits,'transcendence')) add('transcendence:source',facts.transcendenceAvailable,'Transcendence requires an empowered owned ikon and available round use.');
  if(hasTrait(traits,'unstable')) add('unstable:source',facts.unstableAvailable,'Unstable actions require a functioning innovation.');
  if(hasTrait(traits,'tactic')) add('tactic:source',facts.tacticAvailable,'Tactics require an acquired prepared tactic and a visible banner.');
  return checks;
}
export interface EffectTraitFacts {
  /** These are about this effect component and this target, not the whole action. */
  readonly targetCanHearEffect?:boolean;
  readonly targetCanSeeEffect?:boolean;
  readonly targetUnderstandsLanguage?:boolean;
}
/** Call separately for each authored component. E.g. Point Out has a visual
 * component and a conditional communication mechanic; do not require all
 * targets to hear an unrelated visual component. Unknown facts require review. */
export function effectTraitRequirements(traits:TraitSet,facts:EffectTraitFacts):readonly TraitRequirement[]{
  if(traits.inputs.some(t=>t.scope!=='effect')) throw Error('Effect trait requirements need an effect binding');
  const checks:TraitRequirement[]=[];
  if(hasTrait(traits,'auditory')) checks.push(requirement('trait:auditory:hear',facts.targetCanHearEffect,'Target must hear the sound-dependent effect component.'));
  if(hasTrait(traits,'visual')) checks.push(requirement('trait:visual:see',facts.targetCanSeeEffect,'Target must see the vision-dependent effect component.'));
  if(hasTrait(traits,'linguistic')) checks.push(requirement('trait:linguistic:understand',facts.targetUnderstandsLanguage,'Target must understand the language of the effect.'));
  return checks;
}
