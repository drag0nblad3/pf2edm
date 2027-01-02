import {effectiveCombatSkillRank} from './rules/integration/temporaryMutagenSkills';
import {skillFortune} from './rules/combat/attackMisfortune';
import {CRINGE_IMMUNITY,ownsSourceImmunity,sourceImmunityBlocks} from './rules/integration/combatSourceImmunity';
import type {DurationClockContext} from './rules/effects/durations';
import {combatReactionEligible,spendCombatReaction} from './rules/integration/combatReactionDebit';
import {grantCombatTemporaryHp} from './rules/integration/combatTemporaryHp';
import type {Combatant,DailyResources,DegreeOfSuccess,SaveKey,SkillKey} from '../types/pf2e';
import {acumenForSave,spendAcumen} from './rules/integration/theoreticalAcumen';
import {resolveEffectiveSave} from './rules/combat/statistics';
import {hasNativeAncestryFeat,ownsAncestryFeat} from './ancestryFeatEffects';
import {hasActorHeritage} from './ancestryHeritageRules';
import {matchesAncestryFeat} from './ancestryFeatSlots';
import {ownedFixedAncestrySource} from './ancestryAcquisition';
import type {NumericModifier} from './rules/resolution/modifiers';
import {hasScopedEffect,refreshScopedEffect,removeScopedSource} from './rules/effects/sourceScopedEffects';
export const ancestryReactionNames={halflingLuck:'Halfling Luck',catLuck:"Cat's Luck",ferocity:'Orc Ferocity',orcSuperstition:'Orc Superstition',leshySuperstition:'Leshy Superstition'} as const;
/** Post-roll fortune rerolls offered after a failed check. Spiritual Guides is
 * the class entry (barbarian); its once-per-day record is daily.classFeatureDailyUses. */
export type AncestryLuckName='Elven Persistence'|'Halfling Luck'|"Cat's Luck"|"Let's Try That Again"|'Spiritual Guides';
const ancestryDailyUseKeys=["Halfling Luck", "Cat's Luck", "Spiritual Guides", "Orc Ferocity", "Resilient Chassis", "Plane-Stepping Dash", "Elemental Assault", "Let's Try That Again", "Empty Vessel", "Emit Defensive Odor", "Decompose", "Ask the Bones", "Aeonbound", "Internal Cohesion", "Fisheye", "Saoc Astrology:1", "Saoc Astrology:2", "Saoc Astrology:3", "Ancestral Recollection", "Elven Persistence", "Mask of Rejection", "Noble Bloom"] as const;
export type AncestryDailyUse=typeof ancestryDailyUseKeys[number];
export function isAncestryDailyUse(key:unknown):key is AncestryDailyUse{return typeof key==='string'&&ancestryDailyUseKeys.some(k=>k===key);}
export type AncestryMagicSaveReaction='Call on Ancient Blood'|'Orc Superstition'|'Leshy Superstition'|'Find Fault'|'Unwavering Resilience'|'Empty Vessel'|'Theoretical Acumen';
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
 if(name==="Let's Try That Again")return ownsReactionFeat(actor,'reincarnated',"Let's Try That Again",'feats:XKAPPvPpS4b8rSFp');
 if(name==='Elemental Assault')return ownsReactionFeat(actor,'suli','Elemental Assault','feats:OKSsFlHY5UKc4dKu');
 if(name==='Plane-Stepping Dash')return ownsReactionFeat(actor,'jotunborn','Plane-Stepping Dash','feats:s6C5jtru8j0sONa6');
 if(name==='Empty Vessel')return ownsReactionFeat(actor,'reflection','Clone-Risen','feats:StsFnks3lQU9YYpB');
 if(name==='Emit Defensive Odor')return ownsReactionFeat(actor,'athamaru','Emit Defensive Odor','feats:dpwUwH1xX48ufXVy');
 if(name==='Decompose')return ownsReactionFeat(actor,'ardande','Moldersoul','feats:i5VCpYIZYQEWgY5S');
 if(name==='Ask the Bones')return ownsReactionFeat(actor,'kholo','Ask the Bones','feats:Om6WLsTsIt6Ku3JQ');
 const trait=name==='Halfling Luck'?'halfling':name==="Cat's Luck"?'catfolk':'orc';
 return actor.side==='pc'&&!actor.masterCombatantId&&!!actor.sourceCharacterId&&actor.id==='comb-pc-'+actor.sourceCharacterId&&
  !!actor.playerAncestry&&!!actor.playerHeritage&&matchesAncestryFeat([trait],actor.playerAncestry,actor.playerHeritage)&&hasNativeAncestryFeat(actor.feats??[],name);
}
export function ancestryLuckOptions(actor:Combatant,context:LuckContext|undefined,degree:DegreeOfSuccess,fortune=false,rolled?:{natural:number;modifier:number}):AncestryLuckName[]{
 const steady:AncestryLuckName[]=context?.kind==='skill'&&rolled&&persistentNatural(actor,context.skill,degree,rolled)!==undefined?['Elven Persistence']:[];
 // It changes the result without rolling, so a fortune effect does not rule it out. Others: one fortune effect to a check.
 if(fortune||context?.kind==='skill'&&skillFortune(actor))return steady;
 if(!context||!failed(degree)||actor.defeated||actor.conditions.some(c=>reactionBlockedConditions.has(c.name)))return [];
 const ready=(n:AncestryLuckName)=>ownsAncestryAbility(actor,n)&&!(actor.daily?.ancestryUses??[]).includes(n);
 const out:AncestryLuckName[]=[];
 if(ready(ancestryReactionNames.halflingLuck))out.push('Halfling Luck');
 const luckyBreak=(ownedFixedAncestrySource(actor.feats??[],actor.level,{feat:'Lucky Break',sourceId:'feats:lF5B49zbDG61sxXa'},revision)?.level??0)>=5;
 if(ready(ancestryReactionNames.catLuck)&&(context.kind==='save'&&(context.save==='reflex'||luckyBreak)||context.kind==='skill'&&luckyBreak&&['acrobatics','athletics'].includes(context.skill)))out.push("Cat's Luck");
 if(context.kind==='skill'&&ready("Let's Try That Again")&&combatReactionEligible(actor,tryAgain))out.push("Let's Try That Again");
 if(context.kind==='skill'&&degree==='failure'&&spiritualGuidesReady(actor))out.push('Spiritual Guides');
 return [...out,...steady];
}
/** Let's Try That Again (Reincarnated, feats:XKAPPvPpS4b8rSFp): once a day, a reaction to failing a skill check. */
const tryAgain={id:'feats:XKAPPvPpS4b8rSFp',traits:['fortune','reincarnated'],reaction:true as const};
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
/** What using a luck reroll costs: the daily record, plus the reaction where the feat is one. */
export function payAncestryLuck<T extends Combatant>(actor:T,name:AncestryLuckName):T{
 if(name==="Let's Try That Again"){
  const paid=spendCombatReaction(actor,tryAgain);
  return {...paid,daily:spendAncestryDailyUse(paid.daily,name)};
 }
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
 if(name!=="Cat's Luck")return second;
 const a=order[degreeOf(first)],b=order[degreeOf(second)];
 return a>b||a===b&&first>second?first:second;
}

/** Shared magic-save defensive reactions:
 * - Call on Ancient Blood (Ancient-Blooded Dwarf, heritages:yL6944LrPo2HNdEJ)
 * - Orc Superstition (feats:EFhh3AenX7wtAmrs, concentrate — blocked while Raging without Moment of Clarity)
 * - Leshy Superstition (feats:fYVFBnv9aVHv1UNg)
 * - Find Fault (Faultspawn, feats:D5beAl2SwNcT3brp, concentrate). Its +2 against a grudge deity's
 *   worshipper is not played: nobody records which deity a creature follows.
 * - Unwavering Resilience (Unbowed, Unbroken, feats:TZQUhuEjSPSVe0oS): against poison, disease or
 *   mental effects, magical or not; a critical success also grants temporary Hit Points.
 * - Empty Vessel (Clone-Risen, feats:StsFnks3lQU9YYpB, concentrate), once a day against a mental effect:
 *   +2 to a Will save, and mental resistance (rules/integration/emptyVessel.ts).
 * All trigger before rolling the save, for +1 circumstance unless noted. */
const magicalTraits=new Set(['magical','arcane','divine','occult','primal']);
export function isMagicalSaveEffect(traits?:readonly string[],isSpell=false):boolean{
 return isSpell||Boolean(traits?.some(t=>magicalTraits.has(t.trim().toLowerCase())));
}
export function ancestryMagicSaveReactions(actor:Combatant,traits?:readonly string[],isSpell=false,save?:SaveKey,originId?:string):AncestryMagicSaveReaction[]{
 if(actor.side!=='pc'||actor.masterCombatantId)return [];
 const out:AncestryMagicSaveReaction[]=save&&acumenSave(actor,save,traits,originId)?['Theoretical Acumen']:[];
 if(!canSpendAncestryReaction(actor))return out;
 if(['poison','disease','mental'].some(t=>hasTrait(traits,t))&&ownsReactionFeat(actor,'ardande','Unbowed, Unbroken','feats:TZQUhuEjSPSVe0oS'))out.push('Unwavering Resilience');
 if(save&&emptyVesselReady(actor,traits))out.push('Empty Vessel');
 if(!isMagicalSaveEffect(traits,isSpell))return out;
 if(hasActorHeritage(actor,'Dwarf','Ancient-Blooded Dwarf'))out.push('Call on Ancient Blood');
 const ragingBlocked=actor.conditions.some(c=>c.name==='Raging')&&!actor.conditions.some(c=>c.name==='Moment of Clarity');
 if(!ragingBlocked&&ownsAncestryFeat(actor,'orc',ancestryReactionNames.orcSuperstition))out.push('Orc Superstition');
 if(ownsAncestryFeat(actor,'leshy',ancestryReactionNames.leshySuperstition))out.push('Leshy Superstition');
 if(!ragingBlocked&&ownsReactionFeat(actor,'nephilim','Faultspawn','feats:D5beAl2SwNcT3brp'))out.push('Find Fault');
 return out;
}
export function applyAncestryMagicSaveReaction(actor:Combatant,reaction:AncestryMagicSaveReaction,traits?:readonly string[],isSpell=false,save?:SaveKey,originId?:string):{actor:Combatant;modifier:NumericModifier}{
 if(!ancestryMagicSaveReactions(actor,traits,isSpell,save,originId).includes(reaction))throw Error(`${reaction} reaction is not eligible`);
 if(reaction==='Theoretical Acumen')return {actor:{...actor,conditions:spendAcumen(actor.conditions)},modifier:acumenSave(actor,save!,traits,originId)!};
 if(reaction==='Empty Vessel')return {actor:{...spendCombatReaction(actor),daily:spendAncestryDailyUse(actor.daily,'Empty Vessel')},modifier:{source:'reaction:Empty Vessel',type:'circumstance',value:save==='will'?2:0}};
 return {actor:spendCombatReaction(actor),modifier:{source:`reaction:${reaction}`,type:'circumstance',value:1}};
}
/** The recalled skill in place of the save modifier, against the creature it identified. */
const acumenSave=(actor:Combatant,save:SaveKey,traits:readonly string[]|undefined,originId:string|undefined)=>actor.defeated?undefined:acumenForSave(actor,originId,()=>resolveEffectiveSave(actor,save,[],traits??[]).total);
const emptyVesselReady=(actor:Combatant,traits?:readonly string[])=>hasTrait(traits,'mental')&&!ragingConcentrateBlocked(actor)&&
 !(actor.daily?.ancestryUses??[]).includes('Empty Vessel')&&ownsAncestryAbility(actor,'Empty Vessel');
/** Unwavering Resilience's critical success: temporary Hit Points equal to level for 1 minute. */
export function bolsterUnwaveringResilience(actor:Combatant):Combatant{
 return grantCombatTemporaryHp(actor,Math.max(1,actor.level),'feats:TZQUhuEjSPSVe0oS',undefined,undefined,undefined,{kind:'turns',actorId:actor.id,boundary:'start',remaining:10});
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

/** Unexpected Shift (feats:AgR1OPBHDvwV5wKD, Gnome ↺):
 * DC 16 flat check: on success, gain resistance to all damage equal to level vs triggering effect + Dazzled 1 round. */
export function unexpectedShiftEligible(actor:Combatant,damage:number):boolean{
 return Number.isFinite(damage)&&damage>0&&canSpendAncestryReaction(actor)&&ownsReactionFeat(actor,'gnome','Unexpected Shift','feats:AgR1OPBHDvwV5wKD');
}
export function applyUnexpectedShift(actor:Combatant,damage:number,flatRoll:number):{actor:Combatant;succeeded:boolean;resistanceAll:number;saveBonus:number}{
 if(!unexpectedShiftEligible(actor,damage))throw Error('Unexpected Shift reaction is not eligible');
 const spent=spendCombatReaction(actor);
 const practiced=ownsReactionFeat(actor,'gnome','Fortuitous Shift','feats:Twhkz2FfzaZezVnG'),succeeded=flatRoll>=(practiced?11:16);
 if(!succeeded)return {actor:spent,succeeded:false,resistanceAll:0,saveBonus:0};
 return {
  actor:practiced?spent:{...spent,conditions:[...spent.conditions.filter(c=>c.name!=='Dazzled'),{name:'Dazzled',durationRounds:1,expiresOnId:actor.id,expiresAt:'start'}]},
  succeeded:true,
  resistanceAll:Math.max(1,actor.level),
  saveBonus:2,
 };
}

/** The rest of the triggering effect: +2 circumstance to saves against it until the start of your turn. An effect is told
 * apart by what its origin has spent, since every later activity costs an action, an attack or a reaction. */
const SHIFT='feats:AgR1OPBHDvwV5wKD';
type EffectOrigin=Partial<Pick<Combatant,'id'|'actionsRemaining'|'attacksThisTurn'|'reactionAvailable'>>;
const spentBy=(origin:EffectOrigin)=>JSON.stringify([origin.actionsRemaining??null,origin.attacksThisTurn??null,origin.reactionAvailable??null]);
export function rememberShiftedEffect(actor:Combatant,origin:Combatant|undefined):Combatant{
 const rest=removeScopedSource(actor.sourceScopedEffects??[],actor.id,SHIFT);
 return {...actor,sourceScopedEffects:!origin||origin.id===actor.id?rest:refreshScopedEffect(rest,{ownerId:actor.id,targetId:origin.id,sourceId:SHIFT,option:spentBy(origin)},{kind:'turns',actorId:actor.id,boundary:'start',remaining:1})};
}
export const shiftedSaveModifiers=(actor:Combatant,origin:EffectOrigin|undefined):NumericModifier[]=>
 origin?.id&&hasScopedEffect(actor.sourceScopedEffects??[],{ownerId:actor.id,targetId:origin.id,sourceId:SHIFT,option:spentBy(origin)})?[{source:SHIFT,type:'circumstance',value:2}]:[];
/** Spell Survivor (Orc L5 uncommon ORC, feats:QkDZ96UR3PzW8FDB): when you
 * critically succeed on a save against a spell using Orc Superstition (or
 * Pervasive Superstition), gain resistance 1 (+1 at L9/13/17) to all damage
 * dealt by that caster until the end of their next turn. */
export function ownsSpellSurvivor(actor:Combatant):boolean{
 return actor.level>=5&&ownsReactionFeat(actor,'orc','Spell Survivor','feats:QkDZ96UR3PzW8FDB');
}
export function spellSurvivorResistance(level:number):number{
 return 1+Math.floor(Math.max(0,level-5)/4);
}
/** What a Spell Survivor resists of this creature's damage now. */
export const spellSurvivorAgainst=(target:Pick<Combatant,'conditions'>,dealerId:string):number=>
 Math.max(0,...target.conditions.filter(c=>c.name==='Spell Survivor'&&c.vsId===dealerId).map(c=>c.value??0));
/** On the caster's own turn that turn's end comes first, so the mark outlasts two. */
export function applySpellSurvivor(actor:Combatant,casterId:string|undefined,turnOwnerId?:string):Combatant{
 if(!casterId||!ownsSpellSurvivor(actor))return actor;
 const value=spellSurvivorResistance(actor.level);
 return {
  ...actor,
  conditions:[
   ...actor.conditions.filter(c=>!(c.name==='Spell Survivor'&&c.vsId===casterId)),
   {name:'Spell Survivor',value,vsId:casterId,durationRounds:turnOwnerId===casterId?2:1,expiresAt:'end',expiresOnId:casterId,sourceId:actor.id,applicationId:'feats:QkDZ96UR3PzW8FDB'},
  ],
 };
}

/** Elven Persistence (Elf L5 ORC, feats:y1Jp8e5zmO1InHMe): free action, 1/day,
 * when you fail a skill check you are at least trained in → result becomes
 * 12 + proficiency bonus (no other bonuses, penalties, or modifiers). */
export function elvenPersistenceReady(actor:Combatant,skillRank:number,degree:DegreeOfSuccess):boolean{
 return degree==='failure'&&skillRank>=2&&actor.level>=5&&!actor.defeated&&
  !actor.conditions.some(c=>reactionBlockedConditions.has(c.name))&&
  !(actor.daily?.ancestryUses??[]).includes('Elven Persistence')&&
  ownsReactionFeat(actor,'elf','Elven Persistence','feats:y1Jp8e5zmO1InHMe');
}
export function elvenPersistenceTotal(level:number,skillRank:number):number{
 return 12+level+skillRank;
}
/** The die that would give Elven Persistence's result with this modifier. Nothing when that is no better than the roll. */
export function persistentNatural(actor:Combatant,skill:SkillKey,degree:DegreeOfSuccess,rolled:{natural:number;modifier:number}):number|undefined{
 const rank=effectiveCombatSkillRank(actor,skill)??0;
 if(!elvenPersistenceReady(actor,rank,degree))return;
 const natural=elvenPersistenceTotal(actor.level,rank)-rolled.modifier;
 return natural>rolled.natural&&natural<=19?natural:undefined;
}
export function payElvenPersistence<T extends Combatant>(actor:T):T{
 return {...actor,daily:spendAncestryDailyUse(actor.daily,'Elven Persistence')};
}

/** Mask of Rejection (Orc L5 OGL, feats:vxE9hBKB6F2ctOX3): reaction, 1/day,
 * requires Orc Warmask (worn). Trigger: fail a saving throw against an effect
 * from your warmask's magical tradition → reroll with +2 circumstance bonus. */
export function maskOfRejectionReady(actor:Combatant,warmaskTradition:string|undefined,effectTraits:readonly string[]|undefined,degree:DegreeOfSuccess,wearingWarmask=true):boolean{
 if(!wearingWarmask||!warmaskTradition||!failed(degree)||actor.level<5)return false;
 if(!hasTrait(effectTraits,warmaskTradition.trim().toLowerCase()))return false;
 if((actor.daily?.ancestryUses??[]).includes('Mask of Rejection'))return false;
 if(!ownsReactionFeat(actor,'orc','Orc Warmask','feats:1HsH8hE79MDsi8kK'))return false;
 if(!ownsReactionFeat(actor,'orc','Mask of Rejection','feats:vxE9hBKB6F2ctOX3'))return false;
 return combatReactionEligible(actor,{id:'feats:vxE9hBKB6F2ctOX3',traits:['fortune','orc'],reaction:true});
}
export function payMaskOfRejection<T extends Combatant>(actor:T):{actor:T;modifier:NumericModifier}{
 const paid=spendCombatReaction(actor,{id:'feats:vxE9hBKB6F2ctOX3',traits:['fortune','orc'],reaction:true});
 return {
  actor:{...paid,daily:spendAncestryDailyUse(paid.daily,'Mask of Rejection')},
  modifier:{source:'feats:vxE9hBKB6F2ctOX3',type:'circumstance',value:2},
 };
}

/** Defiance Unto Death (Elf L5 uncommon OGL, feats:5AnJTAZnuWrkL8fa): if you
 * start your turn Confused, Controlled, or Fleeing from a failed Will save,
 * attempt a Will save vs the same DC; on success, become Paralyzed until your
 * next turn instead. */
const defianceConditions=new Set(['Confused','Controlled','Fleeing']);
export function defianceUntoDeathEligible(actor:Combatant):boolean{
 return actor.level>=5&&!actor.defeated&&ownsReactionFeat(actor,'elf','Defiance Unto Death','feats:5AnJTAZnuWrkL8fa')&&
  actor.conditions.some(c=>defianceConditions.has(c.name));
}
export function resolveDefianceUntoDeath(actor:Combatant,natural:number,dc:number):{actor:Combatant;succeeded:boolean;total:number}{
 const total=natural+resolveEffectiveSave(actor,'will').total;
 const succeeded=total>=dc&&!(natural===1&&total-dc<10)||natural===20&&total-dc>-10;
 if(!succeeded)return {actor,succeeded:false,total};
 return {
  actor:{
   ...actor,
   conditions:[
    ...actor.conditions.filter(c=>!defianceConditions.has(c.name)),
    {name:'Paralyzed',durationRounds:1,expiresAt:'start',expiresOnId:actor.id,sourceId:actor.id,applicationId:'feats:5AnJTAZnuWrkL8fa'},
   ],
  },
  succeeded:true,
  total,
 };
}

