import {CRINGE_IMMUNITY,EMPATHETIC_PLEA_IMMUNITY,SQUAWK_IMMUNITY,ownsSourceImmunity,sourceImmunityBlocks} from './rules/integration/combatSourceImmunity';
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
const ancestryDailyUseKeys=["Halfling Luck", "Cat's Luck", "Spiritual Guides", "Orc Ferocity", "Resilient Chassis", "Plane-Stepping Dash", "Elemental Assault", "Know Oneself", "Avenge in Glory", "Let's Try That Again", "Chance Death", "Deliberate Death", "Willing Death", "Empty Vessel", "Mirror-Trickery", "Salt Wound", "Theoretical Acumen", "Caretaker's Restoration", "Emit Defensive Odor", "Decompose", "Ask the Bones", "Aeonbound", "Internal Cohesion", "Fisheye", "Saoc Astrology:1", "Saoc Astrology:2", "Saoc Astrology:3", "Ancestral Recollection"] as const;
export type AncestryDailyUse=typeof ancestryDailyUseKeys[number];
export function isAncestryDailyUse(key:unknown):key is AncestryDailyUse{return typeof key==='string'&&ancestryDailyUseKeys.some(k=>k===key);}
export type AncestryMagicSaveReaction='Call on Ancient Blood'|'Orc Superstition'|'Leshy Superstition';
export type LuckContext={kind:'skill';skill:SkillKey}|{kind:'save';save:SaveKey};
const failed=(d:DegreeOfSuccess)=>d==='failure'||d==='criticalFailure';
const order:Record<DegreeOfSuccess,number>={criticalFailure:0,failure:1,success:2,criticalSuccess:3};
const reactionBlockedConditions=new Set(['Unconscious','Dying','Paralyzed','Petrified','Confused','Stunned']);
const canSpendAncestryReaction=combatReactionEligible;
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
function ownsReactionFeat(actor:Combatant,trait:string,feat:string,sourceId:string):boolean{
 return actor.side==='pc'&&!actor.masterCombatantId&&!!actor.sourceCharacterId&&!!actor.playerAncestry&&!!actor.playerHeritage&&
  (trait==='reincarnated'||matchesAncestryFeat([trait],actor.playerAncestry,actor.playerHeritage))&&
  !!ownedFixedAncestrySource(actor.feats??[],actor.level,{feat,sourceId},revision);
}
export function ownsAncestryAbility(actor:Combatant,name:AncestryDailyUse):boolean{
 if(name==='Resilient Chassis')return actor.side==='pc'&&!actor.masterCombatantId&&!!actor.sourceCharacterId&&hasActorHeritage(actor,'Automaton','Defensive Automaton')&&(ownedFixedAncestrySource(actor.feats??[],actor.level,{feat:name,sourceId:'feats:0JIhsbC919xazONb'},revision)?.level??0)>=5;
 if(name==='Know Oneself')return ownsReactionFeat(actor,'human','Know Oneself','feats:shp63QZvw9xvkVvC');
 if(name==='Avenge in Glory')return ownsReactionFeat(actor,'dwarf','Avenge in Glory','feats:gKDRnsBPBdhJB0FI');
 if(name==="Let's Try That Again")return ownsReactionFeat(actor,'reincarnated',"Let's Try That Again",'feats:XKAPPvPpS4b8rSFp');
 if(name==='Elemental Assault')return ownsReactionFeat(actor,'suli','Elemental Assault','feats:OKSsFlHY5UKc4dKu');
 if(name==='Plane-Stepping Dash')return ownsReactionFeat(actor,'jotunborn','Plane-Stepping Dash','feats:s6C5jtru8j0sONa6');
 if(name==='Chance Death')return ownsReactionFeat(actor,'duskwalker','Chance Death','feats:uiNRrdnJe0GOzy6Q');
 if(name==='Deliberate Death')return ownsReactionFeat(actor,'duskwalker','Deliberate Death','feats:30e9SdbmI3t5OJQE');
 if(name==='Willing Death')return ownsReactionFeat(actor,'duskwalker','Willing Death','feats:tP8pws78OOmobWjB');
 if(name==='Empty Vessel')return ownsReactionFeat(actor,'reflection','Clone-Risen','feats:StsFnks3lQU9YYpB');
 if(name==='Mirror-Trickery')return ownsReactionFeat(actor,'reflection','Mirror-Risen','feats:FHK4ZEl8SkGOpKdF');
 if(name==='Salt Wound')return ownsReactionFeat(actor,'undine','Brinesoul','feats:dmEMftRe8P5iPDKo');
 if(name==='Theoretical Acumen')return ownsReactionFeat(actor,'gnome','Theoretical Acumen','feats:MXkklchuimVSHZyd');
 if(name==="Caretaker's Restoration")return ownsReactionFeat(actor,'jotunborn',"Caretaker's Restoration",'feats:5lqVFVTA98M6E80o');
 if(name==='Emit Defensive Odor')return ownsReactionFeat(actor,'athamaru','Emit Defensive Odor','feats:dpwUwH1xX48ufXVy');
 if(name==='Decompose')return ownsReactionFeat(actor,'ardande','Moldersoul','feats:i5VCpYIZYQEWgY5S');
 if(name==='Ask the Bones')return ownsReactionFeat(actor,'kholo','Ask the Bones','feats:Om6WLsTsIt6Ku3JQ');
 const trait=name==='Halfling Luck'?'halfling':name==="Cat's Luck"?'catfolk':'orc';
 return actor.side==='pc'&&!actor.masterCombatantId&&!!actor.sourceCharacterId&&actor.id==='comb-pc-'+actor.sourceCharacterId&&
  !!actor.playerAncestry&&!!actor.playerHeritage&&matchesAncestryFeat([trait],actor.playerAncestry,actor.playerHeritage)&&hasNativeAncestryFeat(actor.feats??[],name);
}
export function ancestryLuckOptions(actor:Combatant,context:LuckContext|undefined,degree:DegreeOfSuccess,fortune=false):AncestryLuckName[]{
 if(!context||fortune||!failed(degree)||actor.defeated||actor.conditions.some(c=>reactionBlockedConditions.has(c.name)))return [];
 const ready=(n:AncestryLuckName)=>ownsAncestryAbility(actor,n)&&!(actor.daily?.ancestryUses??[]).includes(n);
 const out:AncestryLuckName[]=[];
 if(ready(ancestryReactionNames.halflingLuck))out.push('Halfling Luck');
 const luckyBreak=(ownedFixedAncestrySource(actor.feats??[],actor.level,{feat:'Lucky Break',sourceId:'feats:lF5B49zbDG61sxXa'},revision)?.level??0)>=5;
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
export function hasSpentAncestryDailyUse(daily:DailyResources|undefined,name:AncestryDailyUse):boolean{
 return (daily?.ancestryUses??[]).includes(name);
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

const hasTrait=(traits:readonly string[]|undefined,trait:string)=>traits?.some(t=>t.trim().toLowerCase()===trait)===true;
const ragingConcentrateBlocked=(actor:Combatant)=>actor.conditions.some(c=>c.name==='Raging')&&!actor.conditions.some(c=>c.name==='Moment of Clarity');

/** Know Oneself (feats:shp63QZvw9xvkVvC, Human ↺ 1/day, fortune):
 * Upgrade a critical failure on a saving throw against an emotion effect to failure. */
export function knowOneselfEligible(actor:Combatant,degree:DegreeOfSuccess,traits?:readonly string[],fortuneUsed=false):boolean{
 return degree==='criticalFailure'&&!fortuneUsed&&hasTrait(traits,'emotion')&&canSpendAncestryReaction(actor)&&
  ownsReactionFeat(actor,'human','Know Oneself','feats:shp63QZvw9xvkVvC')&&!(actor.daily?.ancestryUses??[]).includes('Know Oneself');
}
export function applyKnowOneself(actor:Combatant,degree:DegreeOfSuccess,traits?:readonly string[],fortuneUsed=false):{actor:Combatant;degree:DegreeOfSuccess}{
 if(!knowOneselfEligible(actor,degree,traits,fortuneUsed))throw Error('Know Oneself reaction is not eligible');
 return {actor:{...spendCombatReaction(actor),daily:spendAncestryDailyUse(actor.daily,'Know Oneself')},degree:'failure'};
}

/** All This Will Happen Again (feats:Un8aEKnVULYAzP5L, Samsaran ↺, fortune):
 * Reroll a failed or critically failed Will save against an emotion effect with a +1 status bonus. */
export function allThisWillHappenAgainEligible(actor:Combatant,save:SaveKey,degree:DegreeOfSuccess,traits?:readonly string[],fortuneUsed=false):boolean{
 return save==='will'&&failed(degree)&&!fortuneUsed&&hasTrait(traits,'emotion')&&canSpendAncestryReaction(actor)&&
  ownsReactionFeat(actor,'samsaran','All This Will Happen Again','feats:Un8aEKnVULYAzP5L');
}
export function applyAllThisWillHappenAgain(actor:Combatant,save:SaveKey,degree:DegreeOfSuccess,traits?:readonly string[],fortuneUsed=false):{actor:Combatant;modifier:NumericModifier}{
 if(!allThisWillHappenAgainEligible(actor,save,degree,traits,fortuneUsed))throw Error('All This Will Happen Again reaction is not eligible');
 return {actor:spendCombatReaction(actor),modifier:{source:'feats:Un8aEKnVULYAzP5L',type:'status',value:1}};
}

/** Let's Try That Again (feats:XKAPPvPpS4b8rSFp, Reincarnated ↺ 1/day, fortune):
 * Reroll a failed skill check and use the new result. */
export function letsTryThatAgainEligible(actor:Combatant,degree:DegreeOfSuccess,fortuneUsed=false):boolean{
 return degree==='failure'&&!fortuneUsed&&canSpendAncestryReaction(actor)&&
  ownsReactionFeat(actor,'reincarnated',"Let's Try That Again",'feats:XKAPPvPpS4b8rSFp')&&!(actor.daily?.ancestryUses??[]).includes("Let's Try That Again");
}
export function applyLetsTryThatAgain(actor:Combatant,degree:DegreeOfSuccess,fortuneUsed=false):{actor:Combatant}{
 if(!letsTryThatAgainEligible(actor,degree,fortuneUsed))throw Error("Let's Try That Again reaction is not eligible");
 return {actor:{...spendCombatReaction(actor),daily:spendAncestryDailyUse(actor.daily,"Let's Try That Again")}};
}

/** Nanite Surge (feats:JS24EjgLYcHB9E3T, Android ↺ 1/hr, concentrate) &
 * Community Knowledge (feats:d8SK0BQmTZiJ0VT7, Kashrishi ↺ 1/hr, concentrate, occult):
 * +2 status bonus to a triggering skill check requiring 3 actions or fewer. */
export type AncestrySkillBoostReaction='Nanite Surge'|'Community Knowledge';
export function ancestrySkillBoostReactions(actor:Combatant,actionCost:number):AncestrySkillBoostReaction[]{
 if(actionCost>3||!canSpendAncestryReaction(actor)||ragingConcentrateBlocked(actor))return [];
 const out:AncestrySkillBoostReaction[]=[];
 if(ownsReactionFeat(actor,'android','Nanite Surge','feats:JS24EjgLYcHB9E3T'))out.push('Nanite Surge');
 if(ownsReactionFeat(actor,'kashrishi','Community Knowledge','feats:d8SK0BQmTZiJ0VT7'))out.push('Community Knowledge');
 return out;
}
export function applyAncestrySkillBoostReaction(actor:Combatant,reaction:AncestrySkillBoostReaction,actionCost:number):{actor:Combatant;modifier:NumericModifier;dimLightRadiusFt?:number}{
 if(!ancestrySkillBoostReactions(actor,actionCost).includes(reaction))throw Error(`${reaction} reaction is not eligible`);
 const sourceId=reaction==='Nanite Surge'?'feats:JS24EjgLYcHB9E3T':'feats:d8SK0BQmTZiJ0VT7';
 return {actor:spendCombatReaction(actor),modifier:{source:sourceId,type:'status',value:2},...(reaction==='Nanite Surge'?{dimLightRadiusFt:10}:{})};
}

/** Reassuring Presence (feats:95PmHIS041KiYIks, Anadi ↺):
 * Decrease an ally's newly gained Frightened condition value by 1 (within 30 ft). */
export function reassuringPresenceEligible(actor:Combatant,ally:Combatant,distanceFt:number,frightenedValue:number):boolean{
 return actor.id!==ally.id&&(actor.side==='enemy')===(ally.side==='enemy')&&distanceFt<=30&&frightenedValue>=1&&
  canSpendAncestryReaction(actor)&&ownsReactionFeat(actor,'anadi','Reassuring Presence','feats:95PmHIS041KiYIks');
}
export function applyReassuringPresence(actor:Combatant,ally:Combatant,distanceFt:number,frightenedValue:number):{actor:Combatant;reducedFrightenedValue:number}{
 if(!reassuringPresenceEligible(actor,ally,distanceFt,frightenedValue))throw Error('Reassuring Presence reaction is not eligible');
 return {actor:spendCombatReaction(actor),reducedFrightenedValue:Math.max(0,frightenedValue-1)};
}

/** Avenge in Glory (feats:gKDRnsBPBdhJB0FI, Dwarf ↺ 1/day):
 * When an ally within 30 ft gains Dying, gain temp HP = level (1 min) and +1 circ to attack & damage while temp HP lasts. */
export function avengeInGloryEligible(actor:Combatant,ally:Combatant,distanceFt:number):boolean{
 return actor.id!==ally.id&&(actor.side==='enemy')===(ally.side==='enemy')&&distanceFt<=30&&canSpendAncestryReaction(actor)&&
  ownsReactionFeat(actor,'dwarf','Avenge in Glory','feats:gKDRnsBPBdhJB0FI')&&!(actor.daily?.ancestryUses??[]).includes('Avenge in Glory');
}
export function applyAvengeInGlory(actor:Combatant,ally:Combatant,distanceFt:number):{actor:Combatant;tempHpGained:number}{
 if(!avengeInGloryEligible(actor,ally,distanceFt))throw Error('Avenge in Glory reaction is not eligible');
 const tempHpGained=Math.max(1,actor.level);
 const spent=spendCombatReaction(actor);
 return {
  tempHpGained,
  actor:{
   ...spent,
   tempHp:Math.max(spent.tempHp,tempHpGained),
   daily:spendAncestryDailyUse(spent.daily,'Avenge in Glory'),
   conditions:[...spent.conditions.filter(c=>c.name!=='Avenge in Glory'),{name:'Avenge in Glory',value:1,durationRounds:10,expiresOnId:actor.id,expiresAt:'start'}],
  },
 };
}

/** Savor the Hunt (feats:jnXNqqRT5Qhw5Zau, Bugbear ↺ 1/hr):
 * When you cause a visible creature to become Frightened, gain ceil(level/2) temp HP until start of next turn. */
export function savorTheHuntEligible(actor:Combatant,canSeeTarget:boolean):boolean{
 return canSeeTarget&&canSpendAncestryReaction(actor)&&ownsReactionFeat(actor,'bugbear','Savor the Hunt','feats:jnXNqqRT5Qhw5Zau');
}
export function applySavorTheHunt(actor:Combatant,canSeeTarget:boolean):{actor:Combatant;tempHpGained:number}{
 if(!savorTheHuntEligible(actor,canSeeTarget))throw Error('Savor the Hunt reaction is not eligible');
 const tempHpGained=Math.max(1,Math.ceil(actor.level/2));
 const spent=spendCombatReaction(actor);
 return {tempHpGained,actor:{...spent,tempHp:Math.max(spent.tempHp,tempHpGained)}};
}

/** Unexpected Shift (feats:AgR1OPBHDvwV5wKD, Gnome ↺):
 * DC 16 flat check: on success, gain resistance to all damage equal to level vs triggering effect + Dazzled 1 round. */
export function unexpectedShiftEligible(actor:Combatant,damage:number):boolean{
 return Number.isFinite(damage)&&damage>0&&canSpendAncestryReaction(actor)&&ownsReactionFeat(actor,'gnome','Unexpected Shift','feats:AgR1OPBHDvwV5wKD');
}
export function applyUnexpectedShift(actor:Combatant,damage:number,flatRoll:number):{actor:Combatant;succeeded:boolean;resistanceAll:number;saveBonus:number}{
 if(!unexpectedShiftEligible(actor,damage))throw Error('Unexpected Shift reaction is not eligible');
 const spent=spendCombatReaction(actor);
 const succeeded=flatRoll>=16;
 if(!succeeded)return {actor:spent,succeeded:false,resistanceAll:0,saveBonus:0};
 return {
  actor:{...spent,conditions:[...spent.conditions.filter(c=>c.name!=='Dazzled'),{name:'Dazzled',durationRounds:1,expiresOnId:actor.id,expiresAt:'start'}]},
  succeeded:true,
  resistanceAll:Math.max(1,actor.level),
  saveBonus:2,
 };
}

/** Collapse (feats:TtlbpGchHOoWc4HN, Skeleton ↺ 1/10min):
 * Reduce critical Strike damage to normal hit (un-double), fall Prone and become Collapsed until Standing. */
export function collapseEligible(actor:Combatant,criticalStrike:boolean):boolean{
 return criticalStrike&&canSpendAncestryReaction(actor)&&ownsReactionFeat(actor,'skeleton','Collapse','feats:TtlbpGchHOoWc4HN');
}
export function applyCollapse(actor:Combatant,criticalStrike:boolean):{actor:Combatant;undoubleDamage:boolean}{
 if(!collapseEligible(actor,criticalStrike))throw Error('Collapse reaction is not eligible');
 const spent=spendCombatReaction(actor);
 const nextConditions=[...spent.conditions];
 if(!nextConditions.some(c=>c.name==='Prone'))nextConditions.push({name:'Prone'});
 if(!nextConditions.some(c=>c.name==='Collapsed'))nextConditions.push({name:'Collapsed'});
 return {actor:{...spent,conditions:nextConditions},undoubleDamage:true};
}

/** Polymorphic Escape (feats:d8lWzMTYq91wOgMN, Yaoguai ↺):
 * DC 16 flat check when you would become Grabbed, Immobilized, Prone, or Restrained: ignore triggering condition. */
const polyEscapeTargets=new Set(['Grabbed','Immobilized','Prone','Restrained']);
export function polymorphicEscapeEligible(actor:Combatant,conditionName:string):boolean{
 return polyEscapeTargets.has(conditionName)&&canSpendAncestryReaction(actor)&&ownsReactionFeat(actor,'yaoguai','Polymorphic Escape','feats:d8lWzMTYq91wOgMN');
}
export function applyPolymorphicEscape(actor:Combatant,conditionName:string,flatRoll:number):{actor:Combatant;ignored:boolean;canStep:boolean}{
 if(!polymorphicEscapeEligible(actor,conditionName))throw Error('Polymorphic Escape reaction is not eligible');
 const succeeded=flatRoll>=16;
 return {actor:spendCombatReaction(actor),ignored:succeeded,canStep:succeeded};
}

/** Shadow Blending (feats:H95Gh2nKUp9NKFuR, Fetchling ↺):
 * Increase concealment/hidden flat check DC by +2 when concealed/hidden due to dim light or darkness. */
export function shadowBlendingEligible(actor:Combatant,dimOrDarkConcealment:boolean):boolean{
 return dimOrDarkConcealment&&canSpendAncestryReaction(actor)&&ownsReactionFeat(actor,'fetchling','Shadow Blending','feats:H95Gh2nKUp9NKFuR');
}
export function applyShadowBlending(actor:Combatant,dimOrDarkConcealment:boolean,baseDc:number):{actor:Combatant;flatCheckDc:number}{
 if(!shadowBlendingEligible(actor,dimOrDarkConcealment))throw Error('Shadow Blending reaction is not eligible');
 return {actor:spendCombatReaction(actor),flatCheckDc:baseDc+2};
}

/** Spray Ink (feats:6ZM8ZtLa4wwkrVJE, Cecaelia Merfolk ↺ 1/hr):
 * Trigger: hit by a melee Strike. Attacker becomes Dazzled until they use an Interact action to remove the ink. */
export function sprayInkEligible(defender:Combatant,meleeHit:boolean):boolean{
 return meleeHit&&canSpendAncestryReaction(defender)&&defender.playerHeritage?.trim().toLowerCase()==='cecaelia merfolk'&&
  ownsReactionFeat(defender,'merfolk','Spray Ink','feats:6ZM8ZtLa4wwkrVJE');
}
export function applySprayInk(defender:Combatant,attacker:Combatant,meleeHit:boolean):{defender:Combatant;attacker:Combatant}{
 if(!sprayInkEligible(defender,meleeHit))throw Error('Spray Ink reaction is not eligible');
 const nextAttacker:Combatant={
  ...attacker,
  conditions:[...attacker.conditions.filter(c=>!(c.name==='Dazzled'&&c.note==='Spray Ink')),{name:'Dazzled',note:'Spray Ink',sourceId:defender.id}],
 };
 return {defender:spendCombatReaction(defender),attacker:nextAttacker};
}

/** Reflective Defense (feats:Bi79QIvSE9JxJGkp, Talos ↺ 1/10min, light):
 * Trigger: visible attacker within 30 ft targets you while you are in dim or bright light.
 * Attacker rolls Reflex save vs class DC or is Dazzled until end of your next turn. */
export function reflectiveDefenseEligible(defender:Combatant,distanceFt:number,canSeeAttacker:boolean,inLight:boolean):boolean{
 return distanceFt<=30&&canSeeAttacker&&inLight&&canSpendAncestryReaction(defender)&&
  ownsReactionFeat(defender,'talos','Reflective Defense','feats:Bi79QIvSE9JxJGkp');
}
export function applyReflectiveDefense(defender:Combatant,attacker:Combatant,distanceFt:number,canSeeAttacker:boolean,inLight:boolean,saveDegree:DegreeOfSuccess):{defender:Combatant;attacker:Combatant;dazzled:boolean}{
 if(!reflectiveDefenseEligible(defender,distanceFt,canSeeAttacker,inLight))throw Error('Reflective Defense reaction is not eligible');
 const dazzled=failed(saveDegree);
 const nextAttacker:Combatant=dazzled
  ?{...attacker,conditions:[...attacker.conditions.filter(c=>!(c.name==='Dazzled'&&c.sourceId===defender.id)),{name:'Dazzled',durationRounds:2,expiresOnId:defender.id,expiresAt:'end',sourceId:defender.id}]}
  :attacker;
 return {defender:spendCombatReaction(defender),attacker:nextAttacker,dazzled};
}

/** Keep the Party Going (feats:AFEZ3PYAYCdyD1i9, Faun ↺, emotion/mental):
 * Ally reduced to 0 HP -> Performance vs level DC -> grant self or ally within 30 ft
 * level (crit: 2×level) temp HP for 1 minute. */
export function keepThePartyGoingEligible(actor:Combatant,fallenAlly:Combatant,canSeeAlly:boolean):boolean{
 return actor.id!==fallenAlly.id&&(actor.side==='enemy')===(fallenAlly.side==='enemy')&&canSeeAlly&&canSpendAncestryReaction(actor)&&
  ownsReactionFeat(actor,'faun','Keep the Party Going','feats:AFEZ3PYAYCdyD1i9');
}
export function applyKeepThePartyGoing(actor:Combatant,recipient:Combatant,distanceToRecipientFt:number,degree:DegreeOfSuccess):{actor:Combatant;recipient:Combatant;tempHpGained:number}{
 if(distanceToRecipientFt>30||(actor.side==='enemy')!==(recipient.side==='enemy'))throw Error('Keep the Party Going recipient must be self or ally within 30 feet');
 const spent=spendCombatReaction(actor);
 const tempHpGained=degree==='criticalSuccess'?Math.max(1,actor.level)*2:degree==='success'?Math.max(1,actor.level):0;
 if(!tempHpGained)return {actor:spent,recipient,tempHpGained:0};
 if(recipient.id===actor.id){
  const updated={...spent,tempHp:Math.max(spent.tempHp,tempHpGained)};
  return {actor:updated,recipient:updated,tempHpGained};
 }
 return {actor:spent,recipient:{...recipient,tempHp:Math.max(recipient.tempHp,tempHpGained)},tempHpGained};
}

/** Empathetic Plea (feats:MS53Ds75BT379ZFm, Gnome ↺, auditory/emotion/mental/visual):
 * Before attack roll by creature you haven't acted hostile toward: Diplomacy vs Will DC.
 * Crit: attack wasted + cannot act hostile until start of its next turn;
 * Success: -2/-4/-6/-8 circ penalty to Strike damage vs you by Diplomacy rank;
 * Failure/CritFail: attacker immune for 24h. */
export function empatheticPleaEligible(defender:Combatant,attacker:Combatant,actedHostileTowardAttacker:boolean,clock?:DurationClockContext):boolean{
 if(actedHostileTowardAttacker||!canSpendAncestryReaction(defender)||!ownsSourceImmunity(defender,EMPATHETIC_PLEA_IMMUNITY))return false;
 if(sourceImmunityBlocks(attacker,EMPATHETIC_PLEA_IMMUNITY,defender.id,clock))return false;
 const immunities=new Set((attacker.immunities??[]).map(i=>i.trim().toLowerCase()));
 const traits=new Set((attacker.traits??[]).map(t=>t.trim().toLowerCase()));
 if(immunities.has('emotion')||immunities.has('mental')||immunities.has('auditory')||immunities.has('visual')||traits.has('mindless'))return false;
 return true;
}
export function empatheticPleaDamagePenalty(defender:Pick<Combatant,'skillRanks'>):number{
 const rank=defender.skillRanks?.diplomacy??0;
 return rank>=8?8:rank>=6?6:rank>=4?4:2;
}
export function applyEmpatheticPlea(defender:Combatant,attacker:Combatant,degree:DegreeOfSuccess):{defender:Combatant;attacker:Combatant;attackWasted:boolean;damagePenalty:number;becomesImmune:boolean}{
 const spent=spendCombatReaction(defender);
 if(degree==='criticalSuccess')return {defender:spent,attacker,attackWasted:true,damagePenalty:0,becomesImmune:false};
 if(degree==='success'){
  const penalty=empatheticPleaDamagePenalty(defender);
  const nextAttacker:Combatant={
   ...attacker,
   conditions:[...attacker.conditions.filter(c=>!(c.name==='Empathetic Plea'&&c.vsId===defender.id)),{name:'Empathetic Plea',value:penalty,vsId:defender.id,durationRounds:1,expiresOnId:attacker.id,expiresAt:'start'}],
  };
  return {defender:spent,attacker:nextAttacker,attackWasted:false,damagePenalty:penalty,becomesImmune:false};
 }
 return {defender:spent,attacker,attackWasted:false,damagePenalty:0,becomesImmune:true};
}

/** Life-Giving Magic (feats:hSzNtRNwrma81Eeq, Gnome ↺ 1/min) &
 * Maiden's Mending (feats:Hmgy0GJKIawAiqHE, Changeling ↺ 1/min):
 * Gain max(1, floor(level/2)) temp HP until end of next turn after casting qualifying spell. */
export type AncestryCastTempHpReaction='Life-Giving Magic'|"Maiden's Mending";
export function ancestryCastTempHpReactions(actor:Combatant,opts:{gnomeInnate?:boolean;changelingInnate?:boolean;nonCantripOccult?:boolean}):AncestryCastTempHpReaction[]{
 if(!canSpendAncestryReaction(actor))return [];
 const out:AncestryCastTempHpReaction[]=[];
 if(opts.gnomeInnate&&ownsReactionFeat(actor,'gnome','Life-Giving Magic','feats:hSzNtRNwrma81Eeq'))out.push('Life-Giving Magic');
 if((opts.changelingInnate||opts.nonCantripOccult)&&ownsReactionFeat(actor,'changeling',"Maiden's Mending",'feats:Hmgy0GJKIawAiqHE'))out.push("Maiden's Mending");
 return out;
}
export function applyAncestryCastTempHpReaction(actor:Combatant,reaction:AncestryCastTempHpReaction,opts:{gnomeInnate?:boolean;changelingInnate?:boolean;nonCantripOccult?:boolean}):{actor:Combatant;tempHpGained:number}{
 if(!ancestryCastTempHpReactions(actor,opts).includes(reaction))throw Error(`${reaction} reaction is not eligible`);
 const tempHpGained=Math.max(1,Math.floor(actor.level/2));
 const spent=spendCombatReaction(actor);
 return {tempHpGained,actor:{...spent,tempHp:Math.max(spent.tempHp,tempHpGained)}};
}

/** Keep up Appearances (feats:pQQhrcj1u6hUUc8L, Human ↺):
 * When affected by an emotion effect, compare Deception total against observers' Perception DCs. */
export function keepUpAppearancesEligible(actor:Combatant,traits?:readonly string[]):boolean{
 return hasTrait(traits,'emotion')&&canSpendAncestryReaction(actor)&&ownsReactionFeat(actor,'human','Keep up Appearances','feats:pQQhrcj1u6hUUc8L');
}
export function applyKeepUpAppearances(actor:Combatant,traits:readonly string[]|undefined,deceptionTotal:number,observers:readonly Pick<Combatant,'id'|'perception'>[]):{actor:Combatant;trickedObserverIds:string[]}{
 if(!keepUpAppearancesEligible(actor,traits))throw Error('Keep up Appearances reaction is not eligible');
 const trickedObserverIds=observers.filter(o=>deceptionTotal>=10+o.perception).map(o=>o.id);
 return {actor:spendCombatReaction(actor),trickedObserverIds};
}

/** Squawk! (feats:CCmiEmS7ZgyQUfhn, Tengu ↺):
 * Critically fail Deception, Diplomacy, or Intimidation vs a non-tengu -> upgrade to failure; witness immune 24h. */
export function squawkEligible(actor:Combatant,skill:SkillKey,degree:DegreeOfSuccess,target:Pick<Combatant,'id'|'traits'|'playerAncestry'|'playerHeritage'|'sourceScopedEffects'>,clock?:DurationClockContext):boolean{
 if(degree!=='criticalFailure'||!['deception','diplomacy','intimidation'].includes(skill))return false;
 if(!canSpendAncestryReaction(actor)||!ownsSourceImmunity(actor,SQUAWK_IMMUNITY))return false;
 const targetIsTengu=target.traits?.some(t=>t.trim().toLowerCase()==='tengu')===true||(!!target.playerAncestry&&matchesAncestryFeat(['tengu'],target.playerAncestry,target.playerHeritage??''));
 if(targetIsTengu)return false;
 return !sourceImmunityBlocks(target as Combatant,SQUAWK_IMMUNITY,actor.id,clock);
}
export function applySquawk(actor:Combatant,skill:SkillKey,degree:DegreeOfSuccess,target:Pick<Combatant,'id'|'traits'|'playerAncestry'|'playerHeritage'|'sourceScopedEffects'>,clock?:DurationClockContext):{actor:Combatant;degree:DegreeOfSuccess}{
 if(!squawkEligible(actor,skill,degree,target,clock))throw Error('Squawk! reaction is not eligible');
 return {actor:spendCombatReaction(actor),degree:'failure'};
}

/** Bounce Boost (feats:rR4uViPbbKRzf9TE, Tripkee ↺):
 * Adjacent ally High Jumps or Long Jumps -> +1/+2/+3/+4 circ by Athletics rank + +2 ft High / +5 ft Long distance. */
export function bounceBoostEligible(actor:Combatant,ally:Combatant,distanceFt:number,jumpKind:'high-jump'|'long-jump'):boolean{
 return actor.id!==ally.id&&(actor.side==='enemy')===(ally.side==='enemy')&&distanceFt<=5&&(jumpKind==='high-jump'||jumpKind==='long-jump')&&
  canSpendAncestryReaction(actor)&&ownsReactionFeat(actor,'tripkee','Bounce Boost','feats:rR4uViPbbKRzf9TE');
}
export function applyBounceBoost(actor:Combatant,ally:Combatant,distanceFt:number,jumpKind:'high-jump'|'long-jump'):{actor:Combatant;modifier:NumericModifier;extraDistanceFt:number}{
 if(!bounceBoostEligible(actor,ally,distanceFt,jumpKind))throw Error('Bounce Boost reaction is not eligible');
 const rank=actor.skillRanks?.athletics??0;
 const bonus=rank>=8?4:rank>=6?3:rank>=4?2:1;
 return {actor:spendCombatReaction(actor),modifier:{source:'feats:rR4uViPbbKRzf9TE',type:'circumstance',value:bonus},extraDistanceFt:jumpKind==='high-jump'?2:5};
}

/** Hunter's Defense (feats:KYTSvAEqK7KAyVwi, Tripkee ↺ 1/hr):
 * Visible animal/beast/elemental/fey/fungus/plant attacks you -> attack targets Nature DC instead of AC. */
const huntersDefenseTraits=new Set(['animal','beast','elemental','fey','fungus','plant']);
export function huntersDefenseEligible(defender:Combatant,attacker:Pick<Combatant,'traits'>,canSeeAttacker:boolean):boolean{
 return canSeeAttacker&&!!attacker.traits?.some(t=>huntersDefenseTraits.has(t.trim().toLowerCase()))&&
  canSpendAncestryReaction(defender)&&ownsReactionFeat(defender,'tripkee',"Hunter's Defense",'feats:KYTSvAEqK7KAyVwi');
}
export function applyHuntersDefense(defender:Combatant,attacker:Pick<Combatant,'traits'>,canSeeAttacker:boolean):{defender:Combatant;targetDc:number}{
 if(!huntersDefenseEligible(defender,attacker,canSeeAttacker))throw Error("Hunter's Defense reaction is not eligible");
 return {defender:spendCombatReaction(defender),targetDc:10+(defender.skills?.nature??0)};
}

/** Sudden Mindfulness (feats:qT68NpouO667sUMA, Vanara ↺):
 * Success on save vs Fascinated or Dazzled -> critical success, and causing creature is Off-Guard to you until end of next turn. */
export function suddenMindfulnessEligible(actor:Combatant,degree:DegreeOfSuccess,inflictedConditions?:readonly string[]):boolean{
 const matches=inflictedConditions?.some(c=>{const k=c.trim().toLowerCase();return k==='fascinated'||k==='dazzled';})===true;
 return degree==='success'&&matches&&canSpendAncestryReaction(actor)&&ownsReactionFeat(actor,'vanara','Sudden Mindfulness','feats:qT68NpouO667sUMA');
}
export function applySuddenMindfulness(actor:Combatant,degree:DegreeOfSuccess,inflictedConditions:readonly string[]|undefined,sourceCreature?:Combatant):{actor:Combatant;degree:DegreeOfSuccess;sourceCreature?:Combatant}{
 if(!suddenMindfulnessEligible(actor,degree,inflictedConditions))throw Error('Sudden Mindfulness reaction is not eligible');
 const nextSource:Combatant|undefined=sourceCreature
  ?{...sourceCreature,conditions:[...sourceCreature.conditions.filter(c=>!(c.name==='Off-Guard'&&c.vsId===actor.id)),{name:'Off-Guard',vsId:actor.id,durationRounds:2,expiresOnId:actor.id,expiresAt:'end'}]}
  :undefined;
 return {actor:spendCombatReaction(actor),degree:'criticalSuccess',sourceCreature:nextSource};
}

/** Chance Death (feats:uiNRrdnJe0GOzy6Q, Duskwalker ↺ 1/day, fortune):
 * Would die from failed recovery check or saving throw -> reroll and use new result. */
export function chanceDeathEligible(actor:Combatant,wouldDieFromCheck:boolean,fortuneUsed=false):boolean{
 return wouldDieFromCheck&&!fortuneUsed&&canSpendAncestryReaction(actor)&&
  ownsReactionFeat(actor,'duskwalker','Chance Death','feats:uiNRrdnJe0GOzy6Q')&&!(actor.daily?.ancestryUses??[]).includes('Chance Death');
}
export function applyChanceDeath(actor:Combatant,wouldDieFromCheck:boolean,fortuneUsed=false):{actor:Combatant}{
 if(!chanceDeathEligible(actor,wouldDieFromCheck,fortuneUsed))throw Error('Chance Death reaction is not eligible');
 return {actor:{...spendCombatReaction(actor),daily:spendAncestryDailyUse(actor.daily,'Chance Death')}};
}

/** Deliberate Death (feats:30e9SdbmI3t5OJQE, Duskwalker ↺ 1/day):
 * About to gain Dying from a creature within melee reach -> make a melee Strike against it before falling unconscious. */
export function deliberateDeathEligible(actor:Combatant,attackerWithinMeleeReach:boolean):boolean{
 return attackerWithinMeleeReach&&canSpendAncestryReaction(actor)&&
  ownsReactionFeat(actor,'duskwalker','Deliberate Death','feats:30e9SdbmI3t5OJQE')&&!(actor.daily?.ancestryUses??[]).includes('Deliberate Death');
}
export function applyDeliberateDeath(actor:Combatant,attackerWithinMeleeReach:boolean):{actor:Combatant;strikeAuthorized:true}{
 if(!deliberateDeathEligible(actor,attackerWithinMeleeReach))throw Error('Deliberate Death reaction is not eligible');
 return {actor:{...spendCombatReaction(actor),daily:spendAncestryDailyUse(actor.daily,'Deliberate Death')},strikeAuthorized:true};
}

/** Willing Death (feats:tP8pws78OOmobWjB, Duskwalker ↺ 1/day):
 * Ally within 30 ft takes damage that would drop them to 0 HP & Dying -> redirect (1 + level) damage to yourself (ignoring IWR). */
export function willingDeathEligible(actor:Combatant,ally:Combatant,distanceFt:number,incomingDamage:number):boolean{
 return actor.id!==ally.id&&(actor.side==='enemy')===(ally.side==='enemy')&&distanceFt<=30&&
  Number.isFinite(incomingDamage)&&incomingDamage>0&&ally.currentHp>0&&incomingDamage>=ally.currentHp+ally.tempHp&&
  canSpendAncestryReaction(actor)&&ownsReactionFeat(actor,'duskwalker','Willing Death','feats:tP8pws78OOmobWjB')&&
  !(actor.daily?.ancestryUses??[]).includes('Willing Death');
}
export function applyWillingDeath(actor:Combatant,ally:Combatant,distanceFt:number,incomingDamage:number):{actor:Combatant;redirectedDamage:number;remainingAllyDamage:number}{
 if(!willingDeathEligible(actor,ally,distanceFt,incomingDamage))throw Error('Willing Death reaction is not eligible');
 const redirectedDamage=Math.min(incomingDamage,1+Math.max(1,actor.level));
 return {
  actor:{...spendCombatReaction(actor),daily:spendAncestryDailyUse(actor.daily,'Willing Death')},
  redirectedDamage,
  remainingAllyDamage:Math.max(0,incomingDamage-redirectedDamage),
 };
}

/** Unbowed, Unbroken -> Unwavering Resilience (feats:TZQUhuEjSPSVe0oS, Ardande ↺):
 * +1 circ to save vs poison, disease, or mental; on crit success gain level temp HP for 1 min. */
export function unwaveringResilienceEligible(actor:Combatant,traits?:readonly string[]):boolean{
 return (hasTrait(traits,'poison')||hasTrait(traits,'disease')||hasTrait(traits,'mental'))&&canSpendAncestryReaction(actor)&&
  ownsReactionFeat(actor,'ardande','Unbowed, Unbroken','feats:TZQUhuEjSPSVe0oS');
}
export function applyUnwaveringResilience(actor:Combatant,traits?:readonly string[]):{actor:Combatant;modifier:NumericModifier;critSuccessTempHp:number}{
 if(!unwaveringResilienceEligible(actor,traits))throw Error('Unwavering Resilience reaction is not eligible');
 return {actor:spendCombatReaction(actor),modifier:{source:'feats:TZQUhuEjSPSVe0oS',type:'circumstance',value:1},critSuccessTempHp:Math.max(1,actor.level)};
}

/** Faultspawn -> Find Fault (feats:D5beAl2SwNcT3brp, Nephilim ↺, concentrate):
 * +1 circ to save vs spell or magic effect (+2 if divine from worshipper of grudge deity). */
export function findFaultEligible(actor:Combatant,traits?:readonly string[],isSpell=false):boolean{
 return !ragingConcentrateBlocked(actor)&&isMagicalSaveEffect(traits,isSpell)&&canSpendAncestryReaction(actor)&&
  ownsReactionFeat(actor,'nephilim','Faultspawn','feats:D5beAl2SwNcT3brp');
}
export function applyFindFault(actor:Combatant,traits?:readonly string[],isSpell=false,fromGrudgeDeityWorshipper=false):{actor:Combatant;modifier:NumericModifier}{
 if(!findFaultEligible(actor,traits,isSpell))throw Error('Find Fault reaction is not eligible');
 const bonus=fromGrudgeDeityWorshipper&&hasTrait(traits,'divine')?2:1;
 return {actor:spendCombatReaction(actor),modifier:{source:'feats:D5beAl2SwNcT3brp',type:'circumstance',value:bonus}};
}

/** Clone-Risen -> Empty Vessel (feats:StsFnks3lQU9YYpB, Reflection ↺ 1/day, concentrate):
 * +2 circ to Will saves and resistance equal to level against mental damage from triggering mental effect. */
export function emptyVesselEligible(actor:Combatant,traits?:readonly string[],mentalDamage=false):boolean{
 return !ragingConcentrateBlocked(actor)&&(mentalDamage||hasTrait(traits,'mental'))&&canSpendAncestryReaction(actor)&&
  ownsReactionFeat(actor,'reflection','Clone-Risen','feats:StsFnks3lQU9YYpB')&&!(actor.daily?.ancestryUses??[]).includes('Empty Vessel');
}
export function applyEmptyVessel(actor:Combatant,traits?:readonly string[],mentalDamage=false):{actor:Combatant;willModifier:NumericModifier;mentalResistance:number}{
 if(!emptyVesselEligible(actor,traits,mentalDamage))throw Error('Empty Vessel reaction is not eligible');
 return {
  actor:{...spendCombatReaction(actor),daily:spendAncestryDailyUse(actor.daily,'Empty Vessel')},
  willModifier:{source:'feats:StsFnks3lQU9YYpB',type:'circumstance',value:2},
  mentalResistance:Math.max(1,actor.level),
 };
}

/** Mirror-Risen -> Mirror-Trickery (feats:FHK4ZEl8SkGOpKdF, Reflection ↺ 1/day, concentrate/illusion/occult/visual):
 * When you would be hit by a Strike, attacker attempts DC 11 flat check; on fail, downgrade crit->hit or hit->miss. */
export function mirrorTrickeryEligible(actor:Combatant,strikeDegree:DegreeOfSuccess):boolean{
 return !ragingConcentrateBlocked(actor)&&(strikeDegree==='success'||strikeDegree==='criticalSuccess')&&canSpendAncestryReaction(actor)&&
  ownsReactionFeat(actor,'reflection','Mirror-Risen','feats:FHK4ZEl8SkGOpKdF')&&!(actor.daily?.ancestryUses??[]).includes('Mirror-Trickery');
}
export function applyMirrorTrickery(actor:Combatant,strikeDegree:DegreeOfSuccess,attackerFlatRoll:number):{actor:Combatant;degree:DegreeOfSuccess;tricked:boolean}{
 if(!mirrorTrickeryEligible(actor,strikeDegree))throw Error('Mirror-Trickery reaction is not eligible');
 const tricked=attackerFlatRoll<11;
 const nextDegree:DegreeOfSuccess=!tricked?strikeDegree:strikeDegree==='criticalSuccess'?'success':'failure';
 return {actor:{...spendCombatReaction(actor),daily:spendAncestryDailyUse(actor.daily,'Mirror-Trickery')},degree:nextDegree,tricked};
}

/** Smokesoul -> Smoke Blending (feats:lqhhvDJAjPw6LZy5, Sylph ↺) &
 * Mistsoul -> Mist Blending (feats:TYoE0GDF0URwQqZI, Undine ↺):
 * Increase flat check DC by +2 when Concealed or Hidden due to fog, haze, mist, or smoke. */
export function vaporBlendingEligible(actor:Combatant,obscuredByFogHazeMistSmoke:boolean):'Smoke Blending'|'Mist Blending'|undefined{
 if(!obscuredByFogHazeMistSmoke||!canSpendAncestryReaction(actor))return undefined;
 if(ownsReactionFeat(actor,'sylph','Smokesoul','feats:lqhhvDJAjPw6LZy5'))return 'Smoke Blending';
 if(ownsReactionFeat(actor,'undine','Mistsoul','feats:TYoE0GDF0URwQqZI'))return 'Mist Blending';
 return undefined;
}
export function applyVaporBlending(actor:Combatant,obscuredByFogHazeMistSmoke:boolean,baseDc:number):{actor:Combatant;flatCheckDc:number;reaction:'Smoke Blending'|'Mist Blending'}{
 const reaction=vaporBlendingEligible(actor,obscuredByFogHazeMistSmoke);
 if(!reaction)throw Error('Smoke/Mist Blending reaction is not eligible');
 return {actor:spendCombatReaction(actor),flatCheckDc:baseDc+2,reaction};
}

/** Brinesoul -> Salt Wound (feats:dmEMftRe8P5iPDKo, Undine ↺ 1/day):
 * Blooded injured attacker hits you with melee Strike -> Fort save vs higher of class/spell DC;
 * fail: 1d6 persistent acid + Sickened 1; crit fail: 2d6 persistent acid + Sickened 2. */
export function saltWoundEligible(defender:Combatant,attacker:Pick<Combatant,'currentHp'|'maxHp'|'traits'>,meleeHit:boolean,hasBlood=true):boolean{
 return meleeHit&&hasBlood&&attacker.currentHp<attacker.maxHp&&canSpendAncestryReaction(defender)&&
  ownsReactionFeat(defender,'undine','Brinesoul','feats:dmEMftRe8P5iPDKo')&&!(defender.daily?.ancestryUses??[]).includes('Salt Wound');
}
export function applySaltWound(defender:Combatant,attacker:Combatant,meleeHit:boolean,saveDegree:DegreeOfSuccess,hasBlood=true):{defender:Combatant;attacker:Combatant;persistentAcidFormula?:string;sickenedValue:number}{
 if(!saltWoundEligible(defender,attacker,meleeHit,hasBlood))throw Error('Salt Wound reaction is not eligible');
 const spent={...spendCombatReaction(defender),daily:spendAncestryDailyUse(defender.daily,'Salt Wound')};
 if(!failed(saveDegree))return {defender:spent,attacker,sickenedValue:0};
 const crit=saveDegree==='criticalFailure';
 const persistentAcidFormula=crit?'2d6':'1d6';
 const sickenedValue=crit?2:1;
 const existingSickened=attacker.conditions.find(c=>c.name==='Sickened')?.value??0;
 const nextConditions=[
  ...attacker.conditions.filter(c=>c.name!=='Sickened'),
  {name:'Sickened' as const,value:Math.max(existingSickened,sickenedValue)},
  {name:'Persistent Damage' as const,damageType:'acid',damageFormula:persistentAcidFormula,sourceId:defender.id},
 ];
 return {defender:spent,attacker:{...attacker,conditions:nextConditions},persistentAcidFormula,sickenedValue};
}

/** Razzle-Dazzle (feats:VcnOEAM3UR7oS0D5, Gnome ◇ 1/hr):
 * Extend the duration of Blinded or Dazzled you inflict by 1 round. */
export function razzleDazzleEligible(actor:Combatant,conditionName:string):boolean{
 return (conditionName==='Blinded'||conditionName==='Dazzled')&&!actor.defeated&&actor.currentHp>0&&
  ownsReactionFeat(actor,'gnome','Razzle-Dazzle','feats:VcnOEAM3UR7oS0D5');
}
export function applyRazzleDazzle(actor:Combatant,conditionName:string,baseDurationRounds:number):{durationRounds:number}{
 if(!razzleDazzleEligible(actor,conditionName))throw Error('Razzle-Dazzle is not eligible');
 return {durationRounds:baseDurationRounds+1};
}

/** Courteous Comeback (feats:DwnnmTNOvpLbp7jJ, Human ◇, fortune):
 * Reroll a critically failed Diplomacy check in a settlement (1/month per settlement). */
export function courteousComebackEligible(actor:Combatant,skill:SkillKey,degree:DegreeOfSuccess,inSettlement:boolean,usedInSettlementThisMonth=false,fortuneUsed=false):boolean{
 return skill==='diplomacy'&&degree==='criticalFailure'&&inSettlement&&!usedInSettlementThisMonth&&!fortuneUsed&&
  !actor.defeated&&actor.currentHp>0&&ownsReactionFeat(actor,'human','Courteous Comeback','feats:DwnnmTNOvpLbp7jJ');
}

/** Caretaker's Restoration (feats:5lqVFVTA98M6E80o, Jotunborn ◇ 1/day):
 * Held/worn/wielded item becomes Broken (not destroyed) -> restore to Broken Threshold + 1 HP. */
export function caretakersRestorationEligible(actor:Combatant,itemHp:number,brokenThreshold:number):boolean{
 return itemHp>0&&itemHp<=brokenThreshold&&!actor.defeated&&actor.currentHp>0&&
  ownsReactionFeat(actor,'jotunborn',"Caretaker's Restoration",'feats:5lqVFVTA98M6E80o')&&
  !(actor.daily?.ancestryUses??[]).includes("Caretaker's Restoration");
}
export function applyCaretakersRestoration(actor:Combatant,itemHp:number,brokenThreshold:number):{actor:Combatant;restoredHp:number}{
 if(!caretakersRestorationEligible(actor,itemHp,brokenThreshold))throw Error("Caretaker's Restoration is not eligible");
 return {actor:{...actor,daily:spendAncestryDailyUse(actor.daily,"Caretaker's Restoration")},restoredHp:brokenThreshold+1};
}

/** Theoretical Acumen (feats:MXkklchuimVSHZyd, Gnome ◇ 1/day):
 * After succeeding Recall Knowledge to identify a creature, once before end of next turn substitute
 * that skill's modifier/DC vs that creature. */
export function theoreticalAcumenEligible(actor:Combatant,recallDegree:DegreeOfSuccess):boolean{
 return (recallDegree==='success'||recallDegree==='criticalSuccess')&&!actor.defeated&&actor.currentHp>0&&
  ownsReactionFeat(actor,'gnome','Theoretical Acumen','feats:MXkklchuimVSHZyd')&&
  !(actor.daily?.ancestryUses??[]).includes('Theoretical Acumen');
}
export function applyTheoreticalAcumen(actor:Combatant,recallDegree:DegreeOfSuccess,targetId:string,skill:SkillKey,skillModifier:number):{actor:Combatant}{
 if(!theoreticalAcumenEligible(actor,recallDegree))throw Error('Theoretical Acumen is not eligible');
 return {
  actor:{
   ...actor,
   daily:spendAncestryDailyUse(actor.daily,'Theoretical Acumen'),
   conditions:[
    ...actor.conditions.filter(c=>c.name!=='Theoretical Acumen'),
    {name:'Theoretical Acumen',vsId:targetId,value:skillModifier,note:skill,durationRounds:2,expiresOnId:actor.id,expiresAt:'end'},
   ],
  },
 };
}

