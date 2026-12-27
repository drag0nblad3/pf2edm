import {itemActivationTraits} from '../spellcasting/itemSpellActivation';
import {compiledSoundSuppressed} from '../effects/compiledEffects';
import {submergedWaterFootprint} from '../combat/waterMovement';
import type {Combatant,SpellEntry,GridTile} from '../../../types/pf2e';
import {actionDisruption,sensoryConsequences} from '../effects/conditionChecks';
import {canConcentrateWhileRaging} from '../../playerRules';
import {projectCombatConditions,combatActionRestrictions} from './combatConditionProjection';
import {explicitEffectTraitImmunities} from './creatureImmunity';
import {wispSpellImmune} from './wispSpellImmunity';
import {castTradition} from '../spellcasting/castTradition';
import {resolveFlatCheck,type DieRoller} from '../resolution/checks';
import {ownsReviewedClassFeat} from '../imports/reviewedClassFeatOwnership';
import {ownsActionSource} from '../exploration/authoredSkillActions';

type SpellTraits=Pick<SpellEntry,'id'|'traits'|'isSpellAttack'>&Partial<Pick<SpellEntry,'name'|'tradition'|'damageType'|'damageComponents'|'itemActivation'|'sustainedRepeat'>>;
const normalized=(traits?:readonly string[])=>[...new Set((traits??[]).map(t=>t.trim().toLowerCase()).filter(Boolean))];
/** What a spell's traits are when only its attack is repeated: those its text
 * names, or else the cast's without its gestures. */
export const repeatTraits=<T extends readonly string[]|undefined>(spell:Pick<SpellEntry,'sustainedRepeat'>,cast:T):T|readonly string[]=>
 !spell.sustainedRepeat?cast:spell.sustainedRepeat.ownTraits??cast?.filter(t=>t.toLowerCase()!=='manipulate')??cast;
/** Preserve explicit legacy missing-trait policy at the caller; never infer
 * auditory, mental, visual or manipulate from a spell name or damage. */
export function spellActionTraits(spell:SpellTraits,assumeManipulateWhenUnknown=false):string[]{
 // Sustaining a spell is not casting it: only concentrate, and what the repeat itself does.
 const traits=normalized(spell.itemActivation?itemActivationTraits(spell.traits??[],spell.itemActivation):repeatTraits(spell,spell.traits));
 if(spell.traits===undefined&&assumeManipulateWhenUnknown)traits.push('manipulate');
 if(spell.isSpellAttack&&!traits.includes('attack'))traits.push('attack');
 return traits;
}
/** Shared casting permission, independent of targeting, cost and spell-slot ownership. */
export function spellCastingIssue(caster:Pick<Combatant,'conditions'|'defeated'|'finisherUsed'>&Partial<Combatant>,spell:SpellTraits,tileMap?:Map<string,GridTile>):string|undefined{
 const traits=spellActionTraits(spell,true);
 if(caster.conditions.some(c=>c.name==='No Divine Spells')&&!spell.sustainedRepeat&&castTradition(caster,spell)==='divine')return 'Divine spells cannot be cast during this effect';
 if(caster.battleForm)return 'A battle form cannot cast spells or activate items';
 if(compiledSoundSuppressed(caster)&&(!spell.sustainedRepeat&&(!spell.itemActivation||!!spell.itemActivation.mode)&&!traits.includes('subtle')||traits.includes('sonic')||spell.damageType==='sonic'||spell.damageComponents?.some(p=>p.type==='sonic')))return 'Silence prohibits verbal casting and sonic attacks';
 if(tileMap&&traits.includes('fire')&&typeof caster.x==='number'&&typeof caster.y==='number'&&submergedWaterFootprint(caster as Combatant,tileMap))return 'Fire spells cannot be cast underwater';
 if(combatActionRestrictions(caster,{id:spell.id,traits}).length)return 'Casting action restricted';
 if(caster.finisherUsed&&traits.includes('attack'))return 'Attack prohibited after Finisher';
 if(!canConcentrateWhileRaging(caster,traits,'cast-a-spell'))return 'Concentrate prohibited while raging';
}
/** Call after action and casting resource debit, before spell effects. The
 * shared flat-check rule chooses the highest DC for the same consequence. */
export function spellDisruptionRequirement(caster:Pick<Combatant,'conditions'>,spell:SpellTraits,assumeManipulateWhenUnknown=false){
 return actionDisruption(projectCombatConditions(caster),{id:spell.id,traits:spellActionTraits(spell,assumeManipulateWhenUnknown),castsSpell:!spell.sustainedRepeat&&(!spell.itemActivation||!!spell.itemActivation.mode)});
}
export function rollSpellDisruption(caster:Pick<Combatant,'conditions'>,spell:SpellTraits,roll:DieRoller,assumeManipulateWhenUnknown=false){
 const requirement=spellDisruptionRequirement(caster,spell,assumeManipulateWhenUnknown);
 if(!requirement)return {success:true,natural:null,dc:null,sources:[] as readonly string[]};
 return {...resolveFlatCheck(requirement.dc,roll),sources:requirement.sources};
}
/** Only definite immunity to the currently supported incoming effect traits.
 * Damage-type defenses and source-specific immunity have separate owners. */
export function spellEffectImmunity(target:Pick<Combatant,'conditions'|'immunities'>&Partial<Pick<Combatant,'id'|'side'|'sourceEnemyId'|'monsterSaveRoot'|'traits'>>,spell:SpellTraits&Partial<Pick<SpellEntry,'publishedSpellSourceId'|'name'|'sourceBook'|'rank'|'ruleStatus'|'targetType'>>,origin?:Parameters<typeof explicitEffectTraitImmunities>[3]):string[]{
 const traits=normalized(spell.traits);
 const senses=sensoryConsequences(projectCombatConditions(target),{visionOnlyPrecise:false,incomingTraits:traits});
 const targeting=spell.targetType==='singleEnemy'||spell.targetType==='singleAlly'||spell.targetType==='multiEnemy'||spell.targetType==='self'?'limited':spell.targetType==='aoeBurst'||spell.targetType==='aoeCone'||spell.targetType==='aoeLine'||spell.targetType==='emanation'?'area':undefined;
 const result=explicitEffectTraitImmunities(target,traits,targeting,origin);
 if(wispSpellImmune(target,spell))result.push('spell-immunity');
 if(senses.auditoryImmune)result.push('auditory');
 if(senses.visualImmune)result.push('visual');
 return result;
}


/** Reaction interruption recovery is separate from the mandatory flat
 * checks imposed by Grabbed, Stupefied, Deafened, and similar conditions.
 * Resolve one best eligible protection for each disrupting reaction. */
export function reactionSpellRecovery(actor:Combatant,roll:DieRoller){
 const candidates:{source:string;dc:number}[]=[];
 const common='feats:uiGsVmvRfujQQRlK',magus='feats:FoJd0oiEQ9mF5KS9',animist='feats:wEMZv0MIBktiwgxH';
 const cls=actor.className?.trim().toLowerCase()??'';
 if(['bard','cleric','druid','magus','necromancer','oracle','psychic','sorcerer','witch','wizard'].includes(cls)&&
    ownsReviewedClassFeat(actor,{source:common,name:'Steady Spellcasting',className:cls,level:6},true))candidates.push({source:common,dc:15});
 if(ownsReviewedClassFeat(actor,{source:magus,name:'Steady Spellcasting (Magus)',className:'magus',level:4},true))candidates.push({source:magus,dc:15});
 if(ownsReviewedClassFeat(actor,{source:animist,name:'Apparition Stabilization',className:'animist',level:6},true)){
  const third=actor.level>=7&&ownsActionSource(actor,'class-features:bRAjde9LlavcOUuM',7);
  const fourth=actor.level>=15&&ownsActionSource(actor,'class-features:avLo2Jl3mNWssp0W',15);
  candidates.push({source:animist,dc:fourth?10:third?13:15});
 }
 const best=candidates.sort((a,b)=>a.dc-b.dc)[0];
 if(!best||actor.defeated||actor.currentHp<=0)return;
 return {...resolveFlatCheck(best.dc,roll),source:best.source};
}
