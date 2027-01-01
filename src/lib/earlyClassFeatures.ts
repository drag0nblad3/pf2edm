import {mountainMovementDefense,mountainStrongholdDexCap} from './rules/combat/monkFeatRules';
/**
 * Low-level (1st–5th) class features for Monk, Magus, Summoner and Kineticist.
 *
 * Source: pinned Foundry PF2e archive (data/pf2e-source), Player Core 2 (Monk),
 * Pathfinder Impossible Magic (Magus, Summoner) and Rage of Elements
 * (Kineticist). Each table cites the archive record it was read from; the
 * test suite cross-checks names, dice and traits against the archive.
 *
 * Builder data (choices, grants, focus spells) and the pure combat helpers
 * for the stances these classes enter live together so the rules for one
 * feature are read in one place. The board only dispatches to these helpers.
 */
import type { Combatant, ConditionInstance, WeaponAttack, DegreeOfSuccess } from '../types/pf2e';
import type {NumericModifier} from './rules/resolution/modifiers';
import {leaveStance} from './rules/effects/stances';

// ---------------------------------------------------------------- Monk

/** Player Core 2 1st-level monk feats offered as the monk's level-1 class feat
 * choice in the builder (the class grants exactly one monk feat at 1st level). */
export const MONK_FIRST_LEVEL_FEATS = [
  'Mountain Stance', 'Tiger Stance', 'Crane Stance', 'Dragon Stance', 'Wolf Stance',
  'Stumbling Stance', 'Monastic Archer Stance', 'Monastic Weaponry', 'Qi Spells',
  'Gorilla Stance', 'Reflective Ripple Stance', 'Flood Stance', 'Rain of Embers Stance', 'Rushing Goat Stance', 'Twisting Petal Stance', 'Stoked Flame Stance',
] as const;

export type MonkStanceName = 'Mountain Stance' | 'Tiger Stance' | 'Crane Stance' | 'Dragon Stance' | 'Wolf Stance' | 'Cobra Stance' | 'Stoked Flame Stance' | 'Gorilla Stance' | 'Reflective Ripple Stance' | 'Flood Stance' | 'Stumbling Stance' | 'Rain of Embers Stance' | 'Rushing Goat Stance' | 'Twisting Petal Stance' | 'Jellyfish Stance' | 'Shooting Stars Stance' | ArchetypeStanceName;
/** Archetype stances, for any class and in any armor. */
export type ArchetypeStanceName = 'Golden Erinys Stance' | 'Powder Punch Stance' | 'Claw Stance' | 'Talon Stance';
export type ClassStanceName = MonkStanceName | 'Arcane Cascade';

export interface MonkStanceDefinition {
  /** feats:<id> in the pinned archive. */
  sourceId: string;
  /** Absent for stances that grant no attack (Shooting Stars Stance). */
  attack?: { name: string; die: 4 | 6 | 8 | 10; damageType: 'bludgeoning' | 'slashing' | 'piercing' | 'fire'; traits: string[] };
  /** Shooting Stars Stance: shuriken count as unarmed for monk feats and abilities. */
  shurikenAsUnarmed?: boolean;
  /** "The only Strikes you can make are ..." */
  exclusiveAttack?: boolean;
  /** Mountain Stance: +4 item bonus to AC with a Dex cap of +0. */
  acItemBonus?: number;
  dexCap?: number;
  /** Crane Stance: +1 circumstance bonus to AC. */
  acCircumstance?: number;
  speedPenaltyFt?: number;
  /** Tiger Stance: 1d4 persistent bleed on a damaging critical hit. */
  critPersistentBleed?: string;
  /** Cobra Stance: +1 circumstance to Fortitude saves and DC, poison resistance half level. */
  fortitudeCircumstance?: number;
  poisonResistanceHalfLevel?: boolean;
  /** From an archetype's feat, not a monk's: no class or armor requirement. */
  archetype?: true;
  /** The feat that grants it, when that isn't a feat of the stance's own name. */
  grantedBy?: string;
  /** The attack needs a hand with nothing in it. */
  attackNeedsHand?: true;
  /** Golden Erinys Stance: critical melee Strikes with this damage type leave the target sickened 1. */
  critSickens?: 'piercing';
  /** Mountain Stance: "touching the ground". */
  requiresGround?: boolean;
}

export const MONK_STANCES: Record<MonkStanceName, MonkStanceDefinition> = {
  'Mountain Stance': {
    sourceId: 'feats:ZL5UU9quCTvcWzfY',
    attack: { name: 'Falling Stone', die: 8, damageType: 'bludgeoning', traits: ['Forceful', 'Nonlethal', 'Unarmed'] },
    exclusiveAttack: true, acItemBonus: 4, dexCap: 0, speedPenaltyFt: 5, requiresGround: true,
  },
  'Tiger Stance': {
    sourceId: 'feats:VCjAlOvjNvFJOsG5',
    attack: { name: 'Tiger Claw', die: 8, damageType: 'slashing', traits: ['Agile', 'Finesse', 'Nonlethal', 'Unarmed'] },
    critPersistentBleed: '1d4',
  },
  'Crane Stance': {
    sourceId: 'feats:bf7NCeKqDClaqhTR',
    attack: { name: 'Crane Wing', die: 6, damageType: 'bludgeoning', traits: ['Agile', 'Finesse', 'Nonlethal', 'Unarmed'] },
    exclusiveAttack: true, acCircumstance: 1,
  },
  'Dragon Stance': {
    sourceId: 'feats:8sy3sHwOHS4ImwvJ',
    attack: { name: 'Dragon Tail', die: 10, damageType: 'bludgeoning', traits: ['Backswing', 'Nonlethal', 'Unarmed'] },
  },
  'Wolf Stance': {
    sourceId: 'feats:AN9jY1JVcU20Qdw6',
    attack: { name: 'Wolf Jaw', die: 8, damageType: 'piercing', traits: ['Agile', 'Backstabber', 'Finesse', 'Nonlethal', 'Unarmed'] },
  },
  'Gorilla Stance': {
    sourceId: 'feats:DqD7htz8Sd1dh3BT',
    attack: { name: 'Gorilla Slam', die: 8, damageType: 'bludgeoning', traits: ['Backswing', 'Forceful', 'Grapple', 'Nonlethal', 'Unarmed'] },
    exclusiveAttack: true,
  },
  'Twisting Petal Stance': {
    sourceId:'feats:VN6Cws7BBta81AQ9',
    attack:{name:'Gale Blossom',die:6,damageType:'slashing',traits:['Agile','Finesse','Nonlethal','Shove','Unarmed']},
  },
  'Rushing Goat Stance': {
    sourceId:'feats:BQWGOK0lVmljCunm',
    attack:{name:'Ramming Horn',die:8,damageType:'bludgeoning',traits:['Forceful','Nonlethal','Shove','Unarmed']},
    exclusiveAttack:true,
  },
  'Stumbling Stance': {
    sourceId:'feats:7FRYyKXDKjGoANYj',
    attack:{name:'Stumbling Swing',die:8,damageType:'bludgeoning',traits:['Agile','Backstabber','Finesse','Nonlethal','Unarmed']},
    exclusiveAttack:true,
  },
  'Rain of Embers Stance': {
    sourceId:'feats:rbiMK71SvGZGRLJ1',
    attack:{name:'Fire Talon',die:4,damageType:'fire',traits:['Agile','Finesse','Fire','Nonlethal','Unarmed']},
    exclusiveAttack:true,
  },
  'Flood Stance': {
    sourceId:'feats:lqStZou2d2WMLJxz',
    attack:{name:'Flooded River',die:8,damageType:'bludgeoning',traits:['Nonlethal','Trip','Unarmed','Water']},
    exclusiveAttack:true,
  },
  'Reflective Ripple Stance': {
    sourceId: 'feats:knZUN4sYExIyRC4F',
    attack: { name: 'Flowing Wave', die: 6, damageType: 'bludgeoning', traits: ['Agile', 'Disarm', 'Finesse', 'Nonlethal', 'Trip', 'Unarmed', 'Water'] },
  },
  'Jellyfish Stance': {
    sourceId:'feats:Jwq5o13uZF3ooln1',
    attack:{name:'Stinging Lash',die:6,damageType:'slashing',traits:['Finesse','Nonlethal','Reach','Unarmed']},
  },
  'Stoked Flame Stance': {
    sourceId:'feats:GuEdTz1VMEptQnOd',
    attack:{name:'Flashing Spark',die:8,damageType:'slashing',traits:['Forceful','Nonlethal','Sweep','Unarmed']},
  },
  // Level 4 monk feat (Player Core 2).
  'Cobra Stance': {
    sourceId: 'feats:AkV4Jyllo6nlK2Sl',
    attack: { name: 'Cobra Fang', die: 4, damageType: 'piercing', traits: ['Agile', 'Deadly d10', 'Finesse', 'Unarmed', 'Venomous'] },
    exclusiveAttack: true, fortitudeCircumstance: 1, poisonResistanceHalfLevel: true,
  },
  'Shooting Stars Stance': {
    sourceId: 'feats:6cQSPqXoAO6oJl0i',
    shurikenAsUnarmed: true,
  },
  'Golden Erinys Stance': {
    sourceId: 'feats:BE5YNJooh0jfVVfM', archetype: true, critSickens: 'piercing',
    attack: { name: "Fury's Fang", die: 6, damageType: 'piercing', traits: ['Agile', 'Backstabber', 'Finesse', 'Forceful', 'Nonlethal', 'Unarmed'] },
  },
  'Powder Punch Stance': { sourceId: 'feats:Ziky4XVV7syXVbUg', archetype: true },
  'Claw Stance': {
    sourceId: 'actions:zs4ZMcH9oFSCgkBx', archetype: true, grantedBy: 'Clawdancer Dedication', exclusiveAttack: true, attackNeedsHand: true,
    attack: { name: 'Frenzied Claw', die: 6, damageType: 'slashing', traits: ['Agile', 'Finesse', 'Grapple', 'Unarmed', 'Versatile P'] },
  },
  'Talon Stance': {
    sourceId: 'actions:IR95FFdO7MtC8C0E', archetype: true, grantedBy: 'Clawdancer Dedication', exclusiveAttack: true,
    attack: { name: 'Spinning Talon', die: 8, damageType: 'slashing', traits: ['Finesse', 'Sweep', 'Unarmed'] },
  },
};
export const isArchetypeStance = (name: string): name is ArchetypeStanceName => isMonkStance(name) && MONK_STANCES[name].archetype === true;
/** The stances a feat gives: the one it is named after, or those it grants. */
export function stancesFromFeat(name: string): ClassStanceName[] {
  const key = name.trim().toLowerCase();
  return CLASS_STANCES.filter(s => s.toLowerCase() === key || isMonkStance(s) && MONK_STANCES[s].grantedBy?.toLowerCase() === key);
}
/** Conditions a critical melee Strike in this stance leaves; the DC is your class DC. */
export function stanceCriticalConditions(actor: HasStance & Pick<Combatant, 'id' | 'classDC'>, weapon: Pick<WeaponAttack, 'isRanged' | 'damageType'>): ConditionInstance[] {
  const stance = activeClassStance(actor), type = stance && isMonkStance(stance) ? MONK_STANCES[stance].critSickens : undefined;
  return type && !weapon.isRanged && weapon.damageType.toLowerCase() === type ? [{ name: 'Sickened', value: 1, sourceId: actor.id, ...(actor.classDC ? { spellDC: actor.classDC } : {}) }] : [];
}
const powderPunches = (w: Pick<WeaponAttack, 'isRanged' | 'name' | 'traits'>) => !w.isRanged && (w.traits.some((t) => t.trim().toLowerCase() === 'unarmed') || /\bknuckle dusters?\b/i.test(w.name));
/** Powder Punch Stance: 1 fire damage on the first such Strike of your turn.
 * The history holds the Strikes before this one. */
export function powderPunchDamage(actor: StanceActor & Partial<Pick<Combatant, 'weapons' | 'weaponAttemptsThisTurn'>>, weapon: WeaponAttack, turnId: string | undefined): number {
  if (actor.side !== 'pc' || activeClassStance(actor) !== 'Powder Punch Stance' || !turnId || !powderPunches(weapon)) return 0;
  return (actor.weaponAttemptsThisTurn ?? []).some((h) => h.turnId === turnId && actor.weapons?.some((w) => w.id === h.weaponId && powderPunches(w))) ? 0 : 1;
}
/** Feet a critical success to Shove pushes. */
export const criticalShoveFt = (actor: HasStance) => activeClassStance(actor) === 'Powder Punch Stance' ? 15 : 10;

export const CLASS_STANCES: readonly ClassStanceName[] = [...Object.keys(MONK_STANCES) as MonkStanceName[], 'Arcane Cascade'];

export function isMonkStance(name: string): name is MonkStanceName {
  return Object.prototype.hasOwnProperty.call(MONK_STANCES, name);
}
export function isClassStance(name: string): name is ClassStanceName {
  return (CLASS_STANCES as readonly string[]).includes(name);
}

/** Build a stance's unarmed attack from the character's ordinary unarmed
 * attack (same proficiency, attribute, potency and striking). Powerful Fist
 * removes the lethal-attack penalty, so monks strike lethally by default. */
export function monkStanceAttack(stance: MonkStanceName, unarmed: WeaponAttack, mods: { str: number; dex: number }): WeaponAttack {
  const def = MONK_STANCES[stance];
  if (!def.attack) throw Error(stance+' grants no attack');
  const attack = def.attack;
  const finesse = attack.traits.includes('Finesse');
  const unarmedFinesse = unarmed.traits.some(t => t.toLowerCase() === 'finesse');
  const usedAttr = unarmedFinesse ? Math.max(mods.str, mods.dex) : mods.str;
  const stanceAttr = finesse ? Math.max(mods.str, mods.dex) : mods.str;
  return {
    ...unarmed,
    id: `stance-${stance.toLowerCase().replace(/[^a-z]+/g, '-')}`,
    name: unarmed.name.replace(/Unarmed Strike|Fist/i, attack.name),
    attackBonus: unarmed.attackBonus - usedAttr + stanceAttr,
    attackAttribute: finesse && mods.dex > mods.str ? 'dex' : 'str',
    damageDie: attack.die,
    damageType: attack.damageType,
    group: 'brawling',
    // A monk's fist is already lethal; anyone else's stance attack stays nonlethal.
    traits: def.archetype && unarmed.traits.some(t => t.toLowerCase() === 'nonlethal') ? attack.traits : attack.traits.filter(t => t !== 'Nonlethal'),
    requiresStance: stance,
    ...(def.attackNeedsHand ? { attackHands: 1 as const } : {}),
    ...(attack.traits.includes('Reach')?{reachFt:(unarmed.reachFt??5)+5}:{}),
    ...(def.critPersistentBleed ? { critPersistentDamage: { formula: def.critPersistentBleed, type: 'bleed' } } : {}),
  };
}

/** The stance-only attacks these feats grant, built on the character's fist. */
export function stanceAttacks(className: string, feats: readonly { name: string }[], fist: WeaponAttack, mods: { str: number; dex: number }): WeaponAttack[] {
  return feats.flatMap(f => stancesFromFeat(f.name)).flatMap(s => isMonkStance(s) && MONK_STANCES[s].attack && (className === 'Monk' || MONK_STANCES[s].archetype) ? [monkStanceAttack(s, fist, mods)] : []);
}

// ---------------------------------------------------------------- Magus

export interface HybridStudy {
  sourceId: string;
  conflux: string;
  grants?: string[];
}
/** Impossible Magic hybrid studies (class-features ChoiceSet magus-hybrid-study). */
export const MAGUS_HYBRID_STUDIES: Record<string, HybridStudy> = {
  'Inexorable Iron': { sourceId: 'class-features:ZslXrvYRxHBXc1Ds', conflux: 'Thunderous Strike' },
  'Laughing Shadow': { sourceId: 'class-features:3gVDqDPSz4fB5T9G', conflux: 'Dimensional Assault' },
  'Sparkling Targe': { sourceId: 'class-features:maGzhKLmgubAdUlN', conflux: 'Shielding Strike', grants: ['Shield Block'] },
  'Starlit Span': { sourceId: 'class-features:Pew7duAozEeAemif', conflux: 'Shooting Star' },
  'Twisting Tree': { sourceId: 'class-features:6YJ8KFl7THkVy6Gm', conflux: 'Spinning Staff' },
  'Twofold Tine': { sourceId: 'class-features:h6WJ9Se8ahvOG3XB', conflux: 'Force Fling' },
  'Volatile Spark': { sourceId: 'class-features:aRDNtB0mh6MMRSKf', conflux: 'Booming Blast' },
};
export const MAGUS_CONFLUX_SPELLS = new Set(Object.values(MAGUS_HYBRID_STUDIES).map(s => s.conflux.toLowerCase()));

/** Arcane Cascade (actions:HbejhIywqIufrmVM): 1 extra force damage and resistance 1
 * to spells; 2 with weapon specialization (7th), 3 with greater (15th). */
export function arcaneCascadeAmount(level: number): number {
  return level >= 15 ? 3 : level >= 7 ? 2 : 1;
}
/** Laughing Shadow raises the extra damage against off-guard targets with a free hand. */
export function laughingShadowAmount(level: number): number {
  return level >= 15 ? 7 : level >= 7 ? 5 : 3;
}

// ---------------------------------------------------------------- Summoner

/** Link Spells (class-features:wguqw300DB5XdD8W): Evolution Surge (focus) and
 * the Boost Eidolon link cantrip, which costs no Focus Points. */
export const SUMMONER_LINK_FOCUS_SPELL = 'Evolution Surge';
export const SUMMONER_LINK_CANTRIP = 'Boost Eidolon';

// ---------------------------------------------------------------- Kineticist

export const KINETIC_ELEMENTS = ['Air', 'Earth', 'Fire', 'Metal', 'Water', 'Wood'] as const;
/** Kinetic Gate (class-features:IDBB44egwiQ4qZNh): a single gate or a dual gate. */
export const KINETIC_GATES: readonly string[] = [
  ...KINETIC_ELEMENTS.map(e => `${e} Gate`),
  ...KINETIC_ELEMENTS.flatMap((a, i) => KINETIC_ELEMENTS.slice(i + 1).map(b => `Dual Gate (${a}, ${b})`)),
];
export function kineticGateElements(subclass: string): string[] {
  return KINETIC_ELEMENTS.filter(e => new RegExp(`\\b${e}\\b`, 'i').test(subclass));
}
/** An impulse can be learned only when the gate channels every element it uses. */
export function gateChannelsImpulse(traits: readonly string[], elements: readonly string[]): boolean {
  return KINETIC_ELEMENTS.every(e => !traits.includes(e.toLowerCase()) || elements.includes(e));
}

// ---------------------------------------------------------------- Combat helpers

type StanceActor = Pick<Combatant, 'conditions' | 'level' | 'playerSubclass' | 'className' | 'side'> & Partial<Pick<Combatant, 'feats' | 'playerAttributes' | 'heldWeaponHands' | 'heldItemHands' | 'combatGrabHands' | 'shieldHeld' | 'freeHands' | 'stanceState' | 'skillRanks'>>;
type HasStance = Partial<Pick<Combatant, 'stanceState'>>;

/** Class stances share the engine's single stance slot (src/lib/rules/effects/stances.ts)
 * with every other stance, so entering any stance ends the previous one. */
export const CLASS_STANCE_PREFIX = 'feat:class-stance:';
export function classStanceActionId(stance: ClassStanceName): string {
  return CLASS_STANCE_PREFIX + stance.toLowerCase().replace(/[^a-z]+/g, '-');
}
const stanceByActionId = new Map(CLASS_STANCES.map(s => [classStanceActionId(s), s]));
export function classStanceFromActionId(id: string | undefined): ClassStanceName | undefined {
  return id === undefined ? undefined : stanceByActionId.get(id);
}
export function activeClassStance(actor: HasStance): ClassStanceName | undefined {
  return classStanceFromActionId(actor.stanceState?.active?.id);
}
/** Flood Stance holds a single breath for ten minutes (100 encounter rounds).
 * The stance clock is independent of water entry and exit. */
type FloodOwner=HasStance&Partial<Pick<Combatant,'stanceTurnSequence'>>;
export function floodStanceRemaining(actor:FloodOwner):number{
  if(activeClassStance(actor)!=='Flood Stance')return 0;
  const start=actor.stanceState?.lastEnteredTurn;
  if(start===undefined)return 0;
  return Math.max(0,100-Math.max(0,(actor.stanceTurnSequence??0)-start));
}
export function endFloodStance<T extends FloodOwner>(actor:T):T{
  return activeClassStance(actor)==='Flood Stance'&&actor.stanceState
    ?{...actor,stanceState:leaveStance(actor.stanceState).state}:actor;
}
export function expireFloodStance<T extends FloodOwner>(actor:T):T{
  return floodStanceRemaining(actor)>0?actor:endFloodStance(actor);
}
export function floodedRiverAttack(actor:FloodOwner,weapon:Pick<WeaponAttack,'requiresStance'|'isRanged'>&Partial<Pick<WeaponAttack,'traits'>>):boolean{
  return floodStanceRemaining(actor)>0&&!weapon.isRanged&&weapon.requiresStance==='Flood Stance'&&
    weapon.traits?.some(t=>t.trim().toLowerCase()==='unarmed')===true;
}
/** Action-specific contributions share the existing skill and DC stacking path. */
export function stanceAthleticsModifiers(actor:HasStance,action?:string):NumericModifier[]{
  const stance=activeClassStance(actor),scope=action?.replace(/^basic:/,'');
  if(stance==='Gorilla Stance'&&scope==='climb')return [{source:MONK_STANCES[stance].sourceId,type:'circumstance',value:2}];
  if(stance==='Reflective Ripple Stance'&&['disarm','swim','trip'].includes(scope??''))return [{source:MONK_STANCES[stance].sourceId,type:'circumstance',value:1}];
  if(stance==='Twisting Petal Stance'&&scope==='shove')return [{source:MONK_STANCES[stance].sourceId,type:'circumstance',value:1}];
  return [];
}
export function stanceManeuverDefense(actor:HasStance,save:string,action:string):NumericModifier[]{
  const stance=activeClassStance(actor);
  const mountain=mountainMovementDefense(stance,(save==='fortitude'&&['shove','reposition'].includes(action))||(save==='reflex'&&action==='trip'));
  if(mountain.length)return mountain;
  if(stance==='Reflective Ripple Stance'&&save==='reflex'&&['trip','disarm'].includes(action)||stance==='Twisting Petal Stance'&&save==='fortitude'&&action==='shove')return [{source:MONK_STANCES[stance!].sourceId,type:'circumstance',value:2}];
  return [];
}
export function stanceClimbDegree(actor:HasStance,degree:DegreeOfSuccess):DegreeOfSuccess{
  return activeClassStance(actor)==='Gorilla Stance'&&degree==='success'?'criticalSuccess':degree;
}
/** Test/fixture helper: a stance state with this class stance active. */
export function classStanceState(stance: ClassStanceName): NonNullable<Combatant['stanceState']> {
  const id = classStanceActionId(stance);
  return { active: { id, effectIds: [id] }, lastEnteredTurn: 0 };
}

/** Requirements beyond the shared stance rules: the stance is acquired, and monk
 * stances need the monk to be unarmored (and Mountain Stance on the ground). */
export function stanceEntryProblem(actor: StanceActor & { armored?: boolean }, stance: ClassStanceName): string | undefined {
  const owned = !!actor.feats?.some(f => f.level <= actor.level && stancesFromFeat(f.name).includes(stance));
  if (actor.side !== 'pc' || !owned || stance==='Jellyfish Stance'&&actor.level<8) return `${stance} is not one of your abilities.`;
  if (actor.conditions.some(c => ['Dying', 'Unconscious', 'Paralyzed', 'Petrified'].includes(c.name))) return `You can't enter ${stance} now.`;
  if(stance==='Flood Stance'&&activeClassStance(actor)==='Flood Stance')return 'Already holding your Flood Stance breath.';
  if((stance==='Stumbling Stance'||stance==='Twisting Petal Stance')&&(actor.skillRanks?.deception??0)<2)return stance+' requires trained Deception.';
  if (isMonkStance(stance) && stance !== 'Gorilla Stance' && stance !== 'Flood Stance' && stance !== 'Stumbling Stance' && !MONK_STANCES[stance].archetype && actor.armored) return `${stance} requires you to be unarmored.`;
  if (isMonkStance(stance) && MONK_STANCES[stance].requiresGround && actor.conditions.some(c => c.name === 'Flying')) return `${stance} requires you to touch the ground.`;
  return undefined;
}

/** Cobra Stance: circumstance bonus to Fortitude saves (and Fortitude DC). */
export function stanceFortitudeBonus(actor: HasStance): number {
  const stance = activeClassStance(actor);
  return stance && isMonkStance(stance) ? MONK_STANCES[stance].fortitudeCircumstance ?? 0 : 0;
}
export function stanceStatusAC(actor:HasStance):number{
  return activeClassStance(actor)==='Rain of Embers Stance'?1:0;
}
export function stanceFireResistance(actor:HasStance&Pick<Combatant,'level'>):number{
  return activeClassStance(actor)==='Rain of Embers Stance'?Math.max(1,Math.floor(actor.level/2)):0;
}
export function stanceDeceptionModifiers(actor:HasStance,action?:string):NumericModifier[]{
  const stance=activeClassStance(actor);
  return (stance==='Stumbling Stance'||stance==='Twisting Petal Stance')&&action?.replace(/^basic:/,'')==='feint'
    ?[{source:MONK_STANCES[stance].sourceId,type:'circumstance',value:1}]:[];
}
export function stanceFeintDefense(actor:HasStance):NumericModifier[]{
  return activeClassStance(actor)==='Twisting Petal Stance'?[{source:MONK_STANCES['Twisting Petal Stance'].sourceId,type:'circumstance',value:2}]:[];
}
/** Cobra Stance: poison resistance equal to half level. */
export function stancePoisonResistance(actor: HasStance & Pick<Combatant, 'level'>): number {
  const stance = activeClassStance(actor);
  return stance && isMonkStance(stance) && MONK_STANCES[stance].poisonResistanceHalfLevel ? Math.floor(actor.level / 2) : 0;
}

/** Strikes allowed while in a stance; returns a reason when the Strike is barred. */
/** Shooting Stars Stance (PC2 monk L2): shuriken can be used with monk feats
 * and abilities that normally require unarmed attacks. */
export function shurikenCountsAsUnarmed(actor: HasStance, weapon: Pick<WeaponAttack,'name'>&Partial<Pick<WeaponAttack,'equipmentSourceId'>>): boolean {
  const stance = activeClassStance(actor);
  return !!stance && isMonkStance(stance) && MONK_STANCES[stance].shurikenAsUnarmed === true && /\bshuriken\b/i.test(weapon.name);
}
export function stanceStrikeProblem(actor: HasStance & Partial<Pick<Combatant, 'weapons'>>, weapon: WeaponAttack): string | undefined {
  const stance = activeClassStance(actor);
  if (weapon.requiresStance && weapon.requiresStance !== stance) return `${weapon.name} requires ${weapon.requiresStance}.`;
  // Imported characters without a recorded stance attack keep their own attacks.
  const hasStanceAttack = !!actor.weapons?.some(w => w.requiresStance === stance);
  if (stance && hasStanceAttack && isMonkStance(stance) && MONK_STANCES[stance].exclusiveAttack && weapon.requiresStance !== stance)
    return `In ${stance} the only Strikes you can make are ${MONK_STANCES[stance].attack?.name.toLowerCase()} attacks.`;
  return undefined;
}

/** AC adjustment from a stance, relative to the combatant's recorded AC.
 * Mountain Stance replaces the Dex contribution with a +4 item bonus (it stacks
 * with explorer's clothing potency, which the recorded AC already includes). */
export function stanceAcModifiers(actor: HasStance & Partial<Pick<Combatant, 'playerAttributes'|'side'|'className'|'level'|'masterCombatantId'|'feats'>>): { item: number; circumstance: number } {
  const stance = activeClassStance(actor);
  if (!stance || !isMonkStance(stance)) return { item: 0, circumstance: 0 };
  const def = MONK_STANCES[stance];
  const dex = actor.playerAttributes?.dex ?? 0;
  const cap=stance==='Mountain Stance'?mountainStrongholdDexCap(actor):def.dexCap;
  const dexLoss = cap !== undefined ? Math.max(0, dex - cap) : 0;
  return { item: (def.acItemBonus ?? 0) - dexLoss, circumstance: def.acCircumstance ?? 0 };
}

/** Speed change from the active stance (Mountain −5 ft; Laughing Shadow +5/+10 status). */
export function stanceSpeedModifierFt(actor: StanceActor & { armored?: boolean }): number {
  const stance = activeClassStance(actor);
  if (!stance) return 0;
  if (stance==='Stoked Flame Stance') return actor.level>=3?15+5*Math.floor((actor.level-3)/4):5;
  if (isMonkStance(stance)) return -(MONK_STANCES[stance].speedPenaltyFt ?? 0);
  if (stance === 'Arcane Cascade' && /laughing shadow/i.test(actor.playerSubclass ?? '')) return actor.armored ? 5 : 10;
  return 0;
}

/** Arcane Cascade extra damage for one melee Strike, or undefined if not in stance. */
export function arcaneCascadeStrikeDamage(actor: StanceActor, weapon: WeaponAttack, targetOffGuard: boolean): { amount: number; type: string } | undefined {
  if (actor.side !== 'pc' || activeClassStance(actor) !== 'Arcane Cascade' || weapon.isRanged) return undefined;
  let amount = arcaneCascadeAmount(actor.level);
  if (/laughing shadow/i.test(actor.playerSubclass ?? '') && targetOffGuard && hasCompletelyFreeHand(actor, weapon)) amount = laughingShadowAmount(actor.level);
  return { amount:amount+captureAmplification(actor.conditions), type: 'force' };
}
function hasCompletelyFreeHand(actor: StanceActor, weapon: WeaponAttack): boolean {
  if (!actor.heldWeaponHands) return false;
  const used = Object.values(actor.heldWeaponHands).reduce((sum, h) => sum + h, 0) + Object.values(actor.heldItemHands??{}).reduce((sum,h)=>sum+h,0) + (actor.combatGrabHands??0) + (actor.shieldHeld ? 1 : 0);
  return used === 1 && actor.heldWeaponHands[weapon.id] === 1 && (actor.freeHands===undefined||actor.freeHands>=1);
}

/** Whether a spell's shield still holds: until its time is up, then through the stance it was held in. */
export function spellShieldHolds(actor: HasStance, shield: NonNullable<ConditionInstance['spellShield']>): boolean {
  return shield.sinceTurn === undefined || activeClassStance(actor) === shield.whileStance && actor.stanceState?.lastEnteredTurn === shield.sinceTurn;
}
/** The shield as its time runs out: it goes on in its stance, or ends. */
export function outlastingSpellShield(actor: HasStance, condition: ConditionInstance): ConditionInstance | undefined {
  const shield = condition.spellShield, sinceTurn = actor.stanceState?.lastEnteredTurn;
  if (!shield || sinceTurn === undefined || activeClassStance(actor) !== shield.whileStance) return undefined;
  const { durationRounds, expiresOnId, expiresAt, ...held } = condition;
  return { ...held, spellShield: { ...shield, sinceTurn } };
}
const captureAmplification=(conditions:readonly ConditionInstance[])=>conditions.some(c=>c.applicationId==='feats:nlXyh7828TgZIewv'&&c.name==='Item Effect'&&c.value===2)?2:0;
/** Resistance to damage from spells: Arcane Cascade's own, and a spell's shield on top of it. */
export function spellDamageResistance(actor: HasStance & Pick<Combatant, 'level' | 'conditions'>): number {
  const shield = Math.max(0, ...actor.conditions.map(c => c.spellShield && spellShieldHolds(actor, c.spellShield) ? c.spellShield.value : 0));
  return (activeClassStance(actor) === 'Arcane Cascade' ? arcaneCascadeAmount(actor.level)+captureAmplification(actor.conditions) : 0) + shield;
}

/** Inexorable Iron: temp HP equal to half level (min 1) on entering Arcane Cascade and
 * at the start of each turn in it, while wielding a melee weapon in two hands. */
export function inexorableIronTempHp(actor: StanceActor & Pick<Combatant, 'weapons'>): number {
  if (activeClassStance(actor) !== 'Arcane Cascade' || !/inexorable iron/i.test(actor.playerSubclass ?? '')) return 0;
  const twoHanded = actor.weapons.some(w => !w.isRanged && (actor.heldWeaponHands?.[w.id] ?? 0) >= 2);
  return twoHanded ? Math.max(1, Math.floor(actor.level / 2)) : 0;
}

/** Apply a resistance to damage from spells to each damage type in a packet list. */
export function withSpellResistance<P extends { amount: number; type: string }>(packets: P[], resistance: number): P[] {
  if (resistance <= 0) return packets;
  const seen = new Set<string>();
  return packets.map(p => {
    if (seen.has(p.type)) return p;
    seen.add(p.type);
    return { ...p, amount: Math.max(0, p.amount - resistance) };
  });
}
