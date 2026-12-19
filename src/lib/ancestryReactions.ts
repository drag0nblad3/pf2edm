import {CRINGE_IMMUNITY,ownsSourceImmunity,sourceImmunityBlocks} from './rules/integration/combatSourceImmunity';
import type {DurationClockContext} from './rules/effects/durations';
import {combatReactionEligible,spendCombatReaction} from './rules/integration/combatReactionDebit';
import {isMassiveDamage,effectiveMaxHp} from './rules/effects/vitality';
import type {Combatant,DailyResources,DegreeOfSuccess,SaveKey,SkillKey} from '../types/pf2e';
import {hasNativeAncestryFeat,ownsAncestryFeat} from './ancestryFeatEffects';
import {hasActorHeritage} from './ancestryHeritageRules';
import {dyingAfterDamage} from './rules/integration/dyingState';
import {matchesAncestryFeat} from './ancestryFeatSlots';
import {ownedFixedAncestrySource} from './ancestryAcquisition';
import type {NumericModifier} from './rules/resolution/modifiers';
export const ancestryReactionNames={halflingLuck:'Halfling Luck',catLuck:"Cat's Luck",ferocity:'Orc Ferocity',orcSuperstition:'Orc Superstition',leshySuperstition:'Leshy Superstition'} as const;
/** Post-roll fortune rerolls offered after a failed check. Spiritual Guides is
 * the class entry (barbarian); its once-per-day record is daily.classFeatureDailyUses. */
export type AncestryLuckName='Halfling Luck'|"Cat's Luck"|'Spiritual Guides';
export type AncestryDailyUse=AncestryLuckName|'Orc Ferocity'|'Resilient Chassis';
export type AncestryMagicSaveReaction='Call on Ancient Blood'|'Orc Superstition'|'Leshy Superstition';
export type LuckContext={kind:'skill';skill:SkillKey}|{kind:'save';save:SaveKey};
const failed=(d:DegreeOfSuccess)=>d==='failure'||d==='criticalFailure';
const order:Record<DegreeOfSuccess,number>={criticalFailure:0,failure:1,success:2,criticalSuccess:3};
const reactionBlockedConditions=new Set(['Unconscious','Dying','Paralyzed','Petrified','Confused','Stunned']);
const canSpendAncestryReaction=combatReactionEligible;
export function ownsAncestryAbility(actor:Combatant,name:AncestryDailyUse):boolean{
 if(name==='Resilient Chassis')return actor.side==='pc'&&!actor.masterCombatantId&&!!actor.sourceCharacterId&&hasActorHeritage(actor,'Automaton','Defensive Automaton')&&(ownedFixedAncestrySource(actor.feats??[],actor.level,{feat:name,sourceId:'feats:0JIhsbC919xazONb'},'7d3884d3ef447afbb4434ec4d0802cceaa615ac7')?.level??0)>=5;
 const trait=name==='Halfling Luck'?'halfling':name==="Cat's Luck"?'catfolk':'orc';
 return actor.side==='pc'&&!actor.masterCombatantId&&!!actor.sourceCharacterId&&actor.id==='comb-pc-'+actor.sourceCharacterId&&
  !!actor.playerAncestry&&!!actor.playerHeritage&&matchesAncestryFeat([trait],actor.playerAncestry,actor.playerHeritage)&&hasNativeAncestryFeat(actor.feats??[],name);
}
export function ancestryLuckOptions(actor:Combatant,context:LuckContext|undefined,degree:DegreeOfSuccess,fortune=false):AncestryLuckName[]{
 if(!context||fortune||!failed(degree)||actor.defeated||actor.conditions.some(c=>reactionBlockedConditions.has(c.name)))return [];
 const ready=(n:AncestryLuckName)=>ownsAncestryAbility(actor,n)&&!(actor.daily?.ancestryUses??[]).includes(n);
 const out:AncestryLuckName[]=[];
 if(ready(ancestryReactionNames.halflingLuck))out.push('Halfling Luck');
 const luckyBreak=(ownedFixedAncestrySource(actor.feats??[],actor.level,{feat:'Lucky Break',sourceId:'feats:lF5B49zbDG61sxXa'},'7d3884d3ef447afbb4434ec4d0802cceaa615ac7')?.level??0)>=5;
 if(ready(ancestryReactionNames.catLuck)&&(context.kind==='save'&&(context.save==='reflex'||luckyBreak)||context.kind==='skill'&&luckyBreak&&['acrobatics','athletics'].includes(context.skill)))out.push("Cat's Luck");
 if(context.kind==='skill'&&degree==='failure'&&spiritualGuidesReady(actor))out.push('Spiritual Guides');
 return out;
}
/** Spiritual Guides (PC1 barbarian L4, feats:cEu8BUS41dlPyPGW): spirit
 * instinct, once per day, a reaction (concentrate) after failing (not critically)
 * a skill check; reroll and take the second result. Rage forbids it (no rage trait).
 * Perception checks aren't offered yet: the luck contexts cover skills and saves. */
const SPIRITUAL_GUIDES='feats:cEu8BUS41dlPyPGW';
function spiritualGuidesReady(actor:Combatant):boolean{
 return actor.side==='pc'&&actor.className?.trim().toLowerCase()==='barbarian'&&/spirit instinct/i.test([actor.playerSubclass,...(actor.playerSpecials??[])].join(' '))&&
  !!actor.feats?.some(f=>f.category==='Class'&&f.name.trim().toLowerCase()==='spiritual guides'&&f.level<=actor.level)&&actor.level>=4&&
  !(actor.daily?.classFeatureDailyUses??[]).includes(SPIRITUAL_GUIDES)&&!actor.conditions.some(c=>c.name==='Raging')&&
  combatReactionEligible(actor,{id:'feat:spiritual-guides',traits:['concentrate','fortune'],reaction:true});
}
/** What using a luck reroll costs: the daily record, plus the reaction for Spiritual Guides. */
export function payAncestryLuck<T extends Combatant>(actor:T,name:AncestryLuckName):T{
 if(name!=='Spiritual Guides')return {...actor,daily:spendAncestryDailyUse(actor.daily,name)};
 const paid=spendCombatReaction(actor,{id:'feat:spiritual-guides',traits:['concentrate','fortune'],reaction:true});
 return {...paid,daily:{...paid.daily,classFeatureDailyUses:[...paid.daily?.classFeatureDailyUses??[],SPIRITUAL_GUIDES]}};
}
export function spendAncestryDailyUse(daily:DailyResources|undefined,name:AncestryDailyUse):DailyResources{
 return {...daily,ancestryUses:[...new Set([...(daily?.ancestryUses??[]),name])]};
}
export function selectAncestryLuckRoll(name:AncestryLuckName,first:number,second:number,degreeOf:(natural:number)=>DegreeOfSuccess):number{
 if(name==='Halfling Luck'||name==='Spiritual Guides')return second;
 const a=order[degreeOf(first)],b=order[degreeOf(second)];
 return a>b||a===b&&first>second?first:second;
}

/** Damage must already include IWR, and temporary HP absorbs it first.
 * A lethal threshold (including Doomed/Wounded) never offers Ferocity. */
export function orcFerocityEligible(actor:Combatant,damage:number,critical:boolean,nonlethal=false):boolean{
 return ownsAncestryAbility(actor,ancestryReactionNames.ferocity)&&combatReactionEligible(actor)&&actor.currentHp>0&&
  !actor.daily?.ancestryUses?.includes('Orc Ferocity')&&
  Number.isSafeInteger(damage)&&damage>=actor.currentHp+actor.tempHp&&!isMassiveDamage(damage,effectiveMaxHp(actor.maxHp,Math.max(0,...actor.conditions.filter(c=>c.name==='Drained').map(c=>c.value??1)),actor.level??1))&&
  (nonlethal||!dyingAfterDamage(actor,critical).dead);
}

/** Shared magic-save defensive reactions:
 * - Call on Ancient Blood (Ancient-Blooded Dwarf, heritages:yL6944LrPo2HNdEJ)
 * - Orc Superstition (feats:EFhh3AenX7wtAmrs, concentrate — blocked while Raging without Moment of Clarity)
 * - Leshy Superstition (feats:fYVFBnv9aVHv1UNg)
 * All trigger before rolling a save against a spell or magical effect for +1 circumstance. */
const magicalTraits=new Set(['magical','arcane','divine','occult','primal']);
export function isMagicalSaveEffect(traits?:readonly string[],isSpell=false):boolean{
 return isSpell||Boolean(traits?.some(t=>magicalTraits.has(t.trim().toLowerCase())));
}
export function ancestryMagicSaveReactions(actor:Combatant,traits?:readonly string[],isSpell=false):AncestryMagicSaveReaction[]{
 if(actor.side!=='pc'||actor.masterCombatantId||!canSpendAncestryReaction(actor)||!isMagicalSaveEffect(traits,isSpell))return [];
 const out:AncestryMagicSaveReaction[]=[];
 if(hasActorHeritage(actor,'Dwarf','Ancient-Blooded Dwarf'))out.push('Call on Ancient Blood');
 const ragingBlocked=actor.conditions.some(c=>c.name==='Raging')&&!actor.conditions.some(c=>c.name==='Moment of Clarity');
 if(!ragingBlocked&&ownsAncestryFeat(actor,'orc',ancestryReactionNames.orcSuperstition))out.push('Orc Superstition');
 if(ownsAncestryFeat(actor,'leshy',ancestryReactionNames.leshySuperstition))out.push('Leshy Superstition');
 return out;
}
export function applyAncestryMagicSaveReaction(actor:Combatant,reaction:AncestryMagicSaveReaction,traits?:readonly string[],isSpell=false):{actor:Combatant;modifier:NumericModifier}{
 if(!ancestryMagicSaveReactions(actor,traits,isSpell).includes(reaction))throw Error(`${reaction} reaction is not eligible`);
 return {actor:spendCombatReaction(actor),modifier:{source:`reaction:${reaction}`,type:'circumstance',value:1}};
}

/** Cringe (feats:WoKiYMCXV27szBdy, Kobold L1 ↺, traits: emotion, kobold, mental, visual):
 * Trigger: a creature you are aware of critically succeeds on a Strike against you and would deal damage.
 * Attacker takes a circumstance penalty equal to your level + 2 to Strike damage after doubling,
 * then is immune to your Cringe for 24 hours. */
export function cringeEligible(defender:Combatant,attacker:Combatant,criticalStrike:boolean,damageAmount:number,awareOfAttacker:boolean,clock?:DurationClockContext):boolean{
 if(!criticalStrike||!Number.isFinite(damageAmount)||damageAmount<=0||!awareOfAttacker)return false;
 if(!canSpendAncestryReaction(defender)||!ownsSourceImmunity(defender,CRINGE_IMMUNITY))return false;
 if(sourceImmunityBlocks(attacker,CRINGE_IMMUNITY,defender.id,clock))return false;
 const immunities=new Set((attacker.immunities??[]).map(i=>i.trim().toLowerCase()));
 const traits=new Set((attacker.traits??[]).map(t=>t.trim().toLowerCase()));
 if(immunities.has('emotion')||immunities.has('mental')||immunities.has('visual')||traits.has('mindless'))return false;
 return true;
}
export function cringeDamagePenalty(defender:Pick<Combatant,'level'>):number{
 return Math.max(1,defender.level)+2;
}
