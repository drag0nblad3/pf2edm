import {compiledSoundSuppressed} from '../effects/compiledEffects';
import {submergedWaterFootprint} from '../combat/waterMovement';
import type {Combatant,SpellEntry,GridTile} from '../../../types/pf2e';
import {actionDisruption,sensoryConsequences} from '../effects/conditionChecks';
import {canConcentrateWhileRaging} from '../../playerRules';
import {projectCombatConditions,combatActionRestrictions} from './combatConditionProjection';
import {explicitEffectTraitImmunities} from './creatureImmunity';
import {wispSpellImmune} from './wispSpellImmunity';
import {resolveFlatCheck,type DieRoller} from '../resolution/checks';

type SpellTraits=Pick<SpellEntry,'id'|'traits'|'isSpellAttack'>&Partial<Pick<SpellEntry,'damageType'|'damageComponents'>>;
const normalized=(traits?:readonly string[])=>[...new Set((traits??[]).map(t=>t.trim().toLowerCase()).filter(Boolean))];
/** Preserve explicit legacy missing-trait policy at the caller; never infer
 * auditory, mental, visual or manipulate from a spell name or damage. */
export function spellActionTraits(spell:SpellTraits,assumeManipulateWhenUnknown=false):string[]{
 const traits=normalized(spell.traits);
 if(spell.traits===undefined&&assumeManipulateWhenUnknown)traits.push('manipulate');
 if(spell.isSpellAttack&&!traits.includes('attack'))traits.push('attack');
 return traits;
}
/** Shared casting permission, independent of targeting, cost and spell-slot ownership. */
export function spellCastingIssue(caster:Pick<Combatant,'conditions'|'defeated'|'finisherUsed'>&Partial<Combatant>,spell:SpellTraits,tileMap?:Map<string,GridTile>):string|undefined{
 const traits=spellActionTraits(spell,true);
 if(compiledSoundSuppressed(caster)&&(!traits.includes('subtle')||traits.includes('sonic')||spell.damageType==='sonic'||spell.damageComponents?.some(p=>p.type==='sonic')))return 'Silence prohibits verbal casting and sonic attacks';
 if(tileMap&&traits.includes('fire')&&typeof caster.x==='number'&&typeof caster.y==='number'&&submergedWaterFootprint(caster as Combatant,tileMap))return 'Fire spells cannot be cast underwater';
 if(combatActionRestrictions(caster,{id:spell.id,traits}).length)return 'Casting action restricted';
 if(caster.finisherUsed&&traits.includes('attack'))return 'Attack prohibited after Finisher';
 if(!canConcentrateWhileRaging(caster,traits,'cast-a-spell'))return 'Concentrate prohibited while raging';
}
/** Call after action and casting resource debit, before spell effects. The
 * shared flat-check rule chooses the highest DC for the same consequence. */
export function spellDisruptionRequirement(caster:Pick<Combatant,'conditions'>,spell:SpellTraits,assumeManipulateWhenUnknown=false){
 return actionDisruption(projectCombatConditions(caster),{id:spell.id,traits:spellActionTraits(spell,assumeManipulateWhenUnknown),castsSpell:true});
}
export function rollSpellDisruption(caster:Pick<Combatant,'conditions'>,spell:SpellTraits,roll:DieRoller,assumeManipulateWhenUnknown=false){
 const requirement=spellDisruptionRequirement(caster,spell,assumeManipulateWhenUnknown);
 if(!requirement)return {success:true,natural:null,dc:null,sources:[] as readonly string[]};
 return {...resolveFlatCheck(requirement.dc,roll),sources:requirement.sources};
}
/** Only definite immunity to the currently supported incoming effect traits.
 * Damage-type defenses and source-specific immunity have separate owners. */
export function spellEffectImmunity(target:Pick<Combatant,'conditions'|'immunities'>&Partial<Pick<Combatant,'id'|'side'|'sourceEnemyId'|'monsterSaveRoot'>>,spell:SpellTraits&Partial<Pick<SpellEntry,'publishedSpellSourceId'|'name'|'sourceBook'|'rank'|'ruleStatus'|'targetType'>>):string[]{
 const traits=normalized(spell.traits);
 const senses=sensoryConsequences(projectCombatConditions(target),{visionOnlyPrecise:false,incomingTraits:traits});
 const targeting=spell.targetType==='singleEnemy'||spell.targetType==='singleAlly'||spell.targetType==='multiEnemy'||spell.targetType==='self'?'limited':spell.targetType==='aoeBurst'||spell.targetType==='aoeCone'||spell.targetType==='aoeLine'||spell.targetType==='emanation'?'area':undefined;
 const result=explicitEffectTraitImmunities(target,traits,targeting);
 if(wispSpellImmune(target,spell))result.push('spell-immunity');
 if(senses.auditoryImmune)result.push('auditory');
 if(senses.visualImmune)result.push('visual');
 return result;
}
