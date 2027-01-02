import {templateDamagePackets,type CreatureTemplate} from '../core/creatureTemplate';
import type {SaveKey,SpellSaveOutcomes} from '../../../types/pf2e';
import type {SpellArea} from './compiledSpellAreas';
import {embeddedEntries} from './compiledEntries';

/** Several of a creature's own Strikes in one two-action activity, named as in
 * its stat block and in printed order. */
export interface StrikeSeries {
 sourceId:string;name:string;weapons:readonly string[];
 /** Fewer Strikes are allowed after "up to". */
 min:number;penalty:number;
 /** Whether `each` Strike counts toward the multiple attack penalty, or all as `one`. */
 count:'each'|'one';
 /** `deferred`: every Strike at another creature, and the penalty grows afterwards. */
 timing:'sequential'|'deferred';
 /** One action, once per turn; otherwise two actions. */
 cost?:1;oncePerTurn?:true;
 /** Only while it is not flying. */
 grounded?:true;
}
/** A Stride that ends in one of the creature's own melee Strikes. */
export interface StrideStrike {
 sourceId:string;name:string;weapon:string;
 /** The text leaves the Strike open; this is its strongest. */
 any?:true;
 /** Circumstance bonus to that Strike's damage. */
 damageBonus?:number;
 /** A hit pushes the target straight away, without a check. */
 pushFt?:number;
 /** One action, once per turn; otherwise two actions. */
 cost?:1;oncePerTurn?:true;
}
/** A melee Strike, its strongest, where it lands: by its own Translocate, or by
 * burrowing and a leap out of the ground of so many feet. */
export interface Landing {sourceId:string;name:string;weapon:string;any:true;mode:'teleport'|'leap';leapFt?:number;/** What a critical hit adds. */critical?:'Prone';cost?:3;traits?:readonly string[]}
/** A weapon that hits it sticks to it until an Athletics check pulls it free. */
export interface Adhesive {sourceId:string;name:string;dc:number}
/** For one action it becomes a cloud that flies and cannot Strike, and for another itself again. */
export interface DustForm {sourceId:string;name:string;flyFt:number;traits:readonly string[]}
/** Extra damage on a Strike made right after casting a spell, once per turn. */
export interface AfterCast {sourceId:string;name:string;formula:string;type:string}
/** Every limb at one target: one attack roll, more damage on a hit, and one
 * Strike's damage on a failure. It counts as an attack for each limb. */
export interface FocusedStrike {sourceId:string;name:string;weapon:string;limbs:number;formula:string;/** Otherwise the Strike's own. */type?:string}
/** One Strike at a creature it holds: a hit also knocks it prone, and a miss lets it go. */
export interface HeldStrike {sourceId:string;name:string;weapon:string;bonus:number;holds:readonly string[]}
/** A reaction Strike at whoever hits the creature; a hit can leave them Grabbed. */
export interface HitRetaliation {sourceId:string;name:string;weapon:string;grabs?:true}
/** An ooze that these damage types cut in two while it has the Hit Points for it. */
export interface Split {sourceId:string;name:string;types:readonly string[];minHp:number}
/** One action for a circumstance bonus to AC, and perhaps Reflex saves, until
 * the start of its next turn. */
export interface Guard {sourceId:string;name:string;ac:number;reflex?:true;/** Instead, against a ranged attack that is not a spell. */acAgainstRanged?:number}
/** Extra damage on every Strike from a holy spell until the end of its next turn. */
export interface AfterHolyCast {sourceId:string;name:string;formula:string;type:string;/** What the Strikes gain with it. */traits:readonly string[]}
/** A save against damage for whoever lands a critical hit with a short weapon. */
export interface CriticalRecoil {sourceId:string;name:string;/** After any such damage by an adjacent attacker, without a reaction. */always?:true;trigger:readonly string[];save:'fortitude'|'reflex'|'will';dc:number;formula:string;type:string;/** On a critical failure. */persistent?:{formula:string;type:string}}
/** A flat check that makes a critical hit against it a normal one. */
export interface CriticalWard {sourceId:string;name:string;dc:number}
/** Moves over a creature and takes it in: the save, what being inside does, and the ways out. */
export interface Engulf {sourceId:string;name:string;dc:number;formula:string;type:string;escape:number;rupture:number}
/** Extra reactions each round for Reactive Strikes, each with a head not used yet. */
export interface ExtraReactions {sourceId:string;name:string;count:number;/** Its heads by the names of their Strikes; none when one Strike stands for them all. */heads:readonly string[]}
/** Cover for an ally in its reach against one attack; more when it already stood in the way. */
export interface Interpose {sourceId:string;name:string;ac:number;greaterAc:number}
/** On its guild's business, a bonus to weapon attacks and their damage. */
export interface GuildDuty {sourceId:string;name:string;attack:number;formula:string}
/** One action: a status bonus to attack and damage for itself and certain allies
 * until its next turn. `members`: a trait, or 'guild' for its own guild. */
export interface Rally {sourceId:string;name:string;value:number;rangeFt:number;members:string}
/** What damage from its own weakness does to it, and makes ready again. */
export interface WeaknessAnswer {sourceId:string;name:string;weakness:string;bleed:string;ability:string}
/** One Strike at a longer reach, stronger through an ally on the way. */
export interface LongStrike {sourceId:string;name:string;weapon:string;reachFt:number;through:{trait:string;formula:string;type:string}}
/** What the creature's critical hits with a Strike make ready again. */
export interface CriticalRecharge {sourceId:string;name:string;ability:string;
 /** What it may regain a slot of instead. */
 slots?:SpellSlots;
}
/** One pool of spontaneous slots of one rank: any use of one spell counts against all. */
export interface SpellSlots {entryId:string;rank:number;count:number;dc:number;attack:number;tradition:string;spells:readonly {name:string;itemId:string;spellSourceId:string}[]}
/** A Strike that deals only persistent damage and leaves young attached. */
export interface AttachedYoung {sourceId:string;name:string;weapon:{id:string;name:string;attackBonus:number;rangeIncrementFt:number};bleed:string;drained:number;escapeDC:number}
/** What a Stride leaves in every square the creature exits, for so many rounds. */
export interface Trail {sourceId:string;name:string;formula:string;damageType:string;rounds:number;traits:readonly string[]}
/** Up to double its Speed in a straight line without reactions, and what the save
 * does to every creature beside the way. `recharge`: the die that says for how many rounds it is gone. */
export interface Rush {sourceId:string;name:string;save:SaveKey;dc:number;outcomes:SpellSaveOutcomes;recharge:number;traits:readonly string[]}
/** An area it leaves beside itself, met like the area of a spell. */
export type Cloud=SpellArea&{readonly sourceId:string;readonly name:string;readonly dc:number;readonly cooldownRounds:number;readonly traits:readonly string[]};
/** What it gains or does as a spell of each tradition is cast at it, for a reaction. */
export interface SpellAnswer {sourceId:string;name:string;rounds:number;arcane:{formula:string;type:string;save:SaveKey;dc:number};/** Status bonus to skill checks. */divine:number;/** What it becomes. */occult:'Invisible';/** Temporary Hit Points. */primal:number}
/** Damage it takes on top whenever a water effect damages it. */
export interface WaterAversion {sourceId:string;name:string;formula:string;type:string}
/** A critical hit imposes a stacking condition up to a maximum value until repaired. */
export interface CriticalVulnerability {sourceId:string;name:string;condition:string;value:number;max:number}
/** Starting its turn in heavy smoke imposes a short condition. */
export interface SmokeSusceptibility {sourceId:string;name:string;condition:string;value:number;rounds:number}
/** Contact (including an unarmed melee Strike) forces a save or imposes a condition. */
export interface ContactSave {sourceId:string;name:string;save:SaveKey;dc:number;condition:string;value:number;livingOnly:true}
/** Reaction granting an ally a bonus to an attack roll (or skill check). */
export interface AllyCheckBonus {sourceId:string;name:string;bonus:number;type:'circumstance'|'status'}
/** Reaction when a creature of listed size leaves a square in reach: skill check vs defense DC to knock Prone. */
export interface MoveTrip {sourceId:string;name:string;size:string;skill:string;defense:SaveKey;condition:'Prone'}
/** One-action bleed followup after a successful named Strike. */
export interface FollowupBleed {sourceId:string;name:string;weapon:string;formula:string;trait?:string;traitFormula?:string}
/** What it deals from a weak, an ordinary or an elite creature. */
export const trailFormulas=(t:Pick<Trail,'formula'>):Record<CreatureTemplate,string>=>{
 const as=(template:CreatureTemplate)=>templateDamagePackets(template,[{formula:t.formula}],false,true)[0].formula;
 return {none:as('none'),weak:as('weak'),elite:as('elite')};
};
const read=<T>(type:string)=>new Map([...embeddedEntries].flatMap(([root,entries])=>{
 const rows=entries.flatMap(e=>{
  const action=e.actions[0],effect=action?.effects[0];
  return effect?.type===type?[{sourceId:e.sourceId,name:action.source.name,...effect.data} as unknown as T]:[];
 });
 if(rows.length>1)throw Error(root+' has two abilities of the kind '+type);
 return rows.length?[[root,rows[0]] as const]:[];
})) as ReadonlyMap<string,T>;
export const compiledStrikeSeries=read<StrikeSeries>('strike.series');
export const compiledStrideStrikes=read<StrideStrike>('strike.stride-strike');
export const compiledAfterCast=read<AfterCast>('strike.after-cast');
export const compiledFocusedStrikes=read<FocusedStrike>('strike.focused');
export const compiledHeldStrikes=read<HeldStrike>('strike.held');
export const compiledHitRetaliations=read<HitRetaliation>('strike.hit-retaliation');
export const compiledSplits=read<Split>('creature.split');
export const compiledLongStrikes=read<LongStrike>('strike.long');
export const compiledCriticalRecoils=read<CriticalRecoil>('strike.critical-recoil');
export const compiledCriticalVulnerabilities=read<CriticalVulnerability>('creature.critical-vulnerability');
export const compiledContactSaves=read<ContactSave>('creature.contact-save');
export const compiledAllyCheckBonuses=read<AllyCheckBonus>('creature.ally-check-bonus');
export const compiledMoveTrips=read<MoveTrip>('creature.move-trip');
export const compiledFollowupBleeds=read<FollowupBleed>('strike.followup-bleed');
export const compiledRubbleStrides=read<{sourceId:string;name:string}>('creature.rubble-stride');
export const compiledWeaknessAnswers=read<WeaknessAnswer>('creature.weakness-answer');
export const compiledInterposes=read<Interpose>('creature.interpose');
export const compiledGuildDuties=read<GuildDuty>('strike.guild-duty');
export const compiledRallies=read<Rally>('creature.rally');
export const compiledAttachedYoung=read<AttachedYoung>('strike.attached-young');
export const compiledCriticalWards=read<CriticalWard>('strike.critical-ward');
export const compiledEngulfs=read<Engulf>('creature.engulf');
export const compiledExtraReactions=read<ExtraReactions>('creature.extra-reactions');
export const compiledRushes=read<Rush>('creature.rush');
export const compiledClouds=read<Cloud>('creature.cloud');
export const compiledSmokeVision=read<{sourceId:string;name:string}>('creature.smoke-vision');
export const compiledSmokeSusceptibilities=read<SmokeSusceptibility>('creature.smoke-susceptibility');
export const compiledWaterAversions=read<WaterAversion>('creature.water-aversion');
export const compiledSpellAnswers=read<SpellAnswer>('creature.spell-answer');
export const compiledLandings=read<Landing>('strike.landing');
export const compiledAdhesives=read<Adhesive>('creature.adhesive');
export const compiledDustForms=read<DustForm>('creature.dust-form');
export const compiledTrails=read<Trail>('creature.trail');
export const compiledGuards=read<Guard>('creature.guard');
export const compiledAfterHolyCast=read<AfterHolyCast>('strike.after-holy-cast');
export const compiledCriticalRecharges=read<CriticalRecharge>('strike.critical-recharge');
