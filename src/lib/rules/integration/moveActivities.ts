import {reviewedClimbSpeed} from '../combat/movementTraversal';
import {reviewedSwimSpeed} from '../combat/waterMovement';
import {derivedSpeedFraction} from '../combat/derivedSpeeds';
import {reviewedFlySpeed,reviewedHorizontalFlightCells} from '../combat/reachability';
import {ownsNonCoreMartialFeat} from './classFeatsL4NonCoreMartial';
import {heldBy} from './conditionDependencies';
import {withinCreatureReach} from '../combat/gridGeometry';
import type { Combatant } from '../../../types/pf2e';
import type { ActionDefinition, ActionInstance, ActionRequest, EventResolution, Json, RandomSource, ReactionDecision, RuleEvent, StateChange } from '../core/contracts';
import type { EffectHandler, EffectInvocation, EffectRegistry } from '../core/effectRegistry';
import type { MutationPort } from '../core/transactions';
import { createActivity } from '../resolution/activities.mjs';
import { spendTimedAction, timedActionReady } from './timedActionCooldown';
import { dieRollerFromRandom, evaluateCheckDegree } from '../resolution/checks';
import { acquiredClassFeat } from '../../playerClassFeatOwnership';
import { weaponReady } from '../../playerEquipmentRules';
import { hasActorHeritage } from '../../ancestryHeritageRules';
import { HIDE } from './combatHide';
import { ownsPublishedFeat } from '../imports/ownedRuleAdmission';
import { EXPLOSIVE_LEAP, UNSTABLE_EFFECT } from './inventorInnovation';
import { unstableBinding } from './inventorUnstable';
import { cannotAct } from '../combat/conditionState';
import { canShareFootprint, creatureDistanceFt, footprintsOverlap, occupiedSquareKeys, tileKey,isNear} from '../combat/gridGeometry';
import { computeReachableCells, movementAllowanceFt, type ReachableCell } from '../combat/reachability';
import { jumpCells } from '../combat/jumping';
import { getEffectiveSave, resolveTargetedCombatSkillCheck } from '../combat/statistics';
import { ownedSkillDegree } from '../imports/ownedCheckRules';
import { activityChildInvocation, movementChildFacts } from './activityChild';
import { STRIKE, strikePilotIssues } from './atomicStrike';
import { combatActionRestrictions } from './combatConditionProjection';
import { planGroundMovement, projectGroundMove, type BoardMoveMode, type GroundGeometry, type GroundPlan } from './groundMovement';
import { blockingMovementEnemies } from './specialMovementChecks';
import { runSequentialActivity, type SequentialContinuation } from './sequentialActivity';
import { LONG_JUMP, runUpJumpCells } from './runUpJump';
import { markShieldedAttrition } from './guardianFollowups';
import { reactiveStrikeCandidates } from './legacyReactiveStrike';
import { DIRTY_TRICK, ownsDirtyTrick } from './socialSkillActions';
import { createStrikeWindows } from './strikeWindows';
import { projectAdjacentSwap } from './delegatedTacticMovement';
import { checkCreatureLine } from '../combat/visibility';
import { grantCombatTemporaryHp } from './combatTemporaryHp';
import { settleCombatConditionGrants } from './combatConditionGrants';
import { isLiving } from '../../spellEffects';
import { activeClassStance, stanceStrikeProblem, type ClassStanceName } from '../../earlyClassFeatures';
import { shiftIntoStance } from './classStanceActions';
import { settleStandConditions } from './conditionRecoveryActions';
import { availableHands } from '../../playerEquipmentRules';
import { isShieldBroken } from '../combat/armorClass';
import { applyLegacyMovementPlacement } from '../combat/legacyBoardMovement';
import { hasCondition, reconcileReachBoundConditions } from '../combat/conditionState';
import { canPlaceFootprint, footprintStepFits, getTileElevationFt } from '../combat/gridGeometry';
import { meleeReachFt } from '../combat/sizeEffects';
import { hasPanache, stylishCombatantBonus } from './dedicationCombatEffects';
import { panacheAfterBravado, skillGuidanceBonus, stylishBonus } from '../../playerRules';
import type { DegreeOfSuccess } from '../../../types/pf2e';

/** Class feats that are one move plus one attack, as data. The move, the
 * Strike and the skill action are the ordinary registered ones; a row only
 * says how you move and what may follow. */
export type MoveKind = 'stride' | 'half-stride' | 'step' | 'barrel' | 'leap' | 'long-jump' | 'stride-leap' | 'climb-leap' | 'swim-leap' | 'fly-leap'
  /** Leap into water, then Swim. */
  | 'leap-swim'
  /** No move at all. */
  | 'stay' | 'tumble' | 'vexing' | 'two-steps' | 'stride-step' | 'step-stride'
  /** Each Stride is a move of its own; `stops` says where each one ends. */
  | 'two-strides' | 'three-strides'
  /** One move with another Speed. */
  | 'climb' | 'swim' | 'fly'
  /** Step, then Sneak. */
  | 'step-sneak';
/** What follows the first move as a move of its own, to `leapTo`. */
const secondMove=(kind:MoveKind):'leap'|'swim'|'sneak'|undefined=>kind==='leap-swim'?'swim':kind==='step-sneak'?'sneak':kind.endsWith('-leap')?'leap':undefined;
export const moveThenLeap=(kind:MoveKind)=>!!secondMove(kind);
const firstMove=(kind:MoveKind):'leap'|'step'|'stride'|'climb'|'swim'|'fly'|'tumble'=>kind==='leap-swim'?'leap':kind==='step-sneak'?'step':kind==='climb'||kind==='swim'||kind==='fly'?kind:kind==='tumble'?'tumble':kind==='climb-leap'?'climb':kind==='swim-leap'?'swim':kind==='fly-leap'?'fly':kind==='step'?'step':'stride';
const strideCount=(kind:MoveKind)=>kind==='two-strides'?2:kind==='three-strides'?3:0;
export function canUseActivityMovement(a:Combatant,kind:MoveKind,now?:number){
 const mode=firstMove(kind);
 return mode==='climb'?reviewedClimbSpeed(a)!==undefined||derivedSpeedFraction(a,'climb')!==undefined:mode==='swim'?reviewedSwimSpeed(a)!==undefined||derivedSpeedFraction(a,'swim')!==undefined:mode==='fly'?reviewedFlySpeed(a,now)!==undefined:true;
}
export interface MoveActivity {
  id: string;
  /** The feat, when it has more than one version. */
  feat?: string;
  name: string;
  /** The feat's name, when the button says something else. */
  featName?: string;
  /** Empty for an archetype's feat, known by its published id. */
  classes: readonly string[];
  level: number;
  cost: 1 | 2 | 3;
  traits: readonly string[];
  moves: readonly { kind: MoveKind; label: string }[];
  /** What follows. A maneuver happens at any one square of the move. */
  then: { kind: 'strike'; /** Only with a weapon of these groups. */ groups?: readonly string[]; unarmed?: true; adjacent?: true; melee?: true; horns?: true;
    /** With the attack of the stance you are then in. */
    ownStance?: true;
    /** A second Strike: at the same foe, or at another one. */
    twice?: 'same' | 'apart';
    /** At a creature you hold. */
    held?: true } | { kind: 'maneuver'; /** Only a Trip, of a creature up to this many sizes larger, with either skill. */ prank?: true }
    /** Where the move ends: a Hide. */
    | { kind: 'hide' } | { kind: 'nothing' }
    /** Where the move ends: a Grapple of a living creature and, if it holds, a jaws Strike. */
    | { kind: 'grapple-bite' }
    /** Where the move ends: a Grapple or Shove (Running Tackle). */
    | { kind: 'tackle'; maneuvers?: readonly string[]; adjacent?: true; /** Only the foe whose space you moved through. */ passed?: true };
  trainedAthletics?: true;
  /** What must be so before you start. */
  needs?: { stance?: ClassStanceName; openHands?: number; prone?: true; /** A heritage. */ heritage?: readonly [ancestry: string, heritage: string];
    /** A tree, shrub or plant that fills a square beside you. */ plant?: true };
  /** You shift into this stance first. */
  enters?: ClassStanceName;
  /** You Raise a Shield first. */
  raisesShield?: true;
  /** Foes who could react to this move cannot react to your allies' moves until your next turn. */
  drawsReactions?: true;
  /** Afterward you Stand, without triggering reactions. */
  stands?: true;
  /** Afterward you let go of the creature you struck. */
  releases?: true;
  /** You fall prone when every Strike misses. */
  fallsIfMissed?: true;
  /** Difficult terrain doesn't slow it. */
  quickFooted?: true;
  /** You end next to an ally in a foe's reach and may push them 5 feet. */
  pushesAlly?: true;
  /** You must end next to an ally, and trade places before what follows. */
  swaps?: true;
  /** The jump covers a set distance, or more than usual. */
  leap?: { setFt?: number; bonusFt?: number; /** It ends in water, however far below, and a Swim then covers your Speed. */ intoWater?: true };
  /** No reactions to the move, and foes' spaces don't stop it. */
  ghostly?: true;
  /** No reactions to the move. */
  unprovoked?: true;
  /** A move of this kind triggers no reactions, though the others do. */
  quietMove?: MoveKind;
  /** A bonus to your Speed for this activity. */
  speed?: (a: Combatant) => { type: 'circumstance' | 'status'; value: number };
  /** You Stride up to this many times your Speed. */
  speedTimes?: number;
  /** You walk on water and other liquids until the move ends. */
  onWater?: true;
  /** The Strike reaches this far if the weapon has no reach of its own. */
  reachFt?: number;
  /** Seconds before it can be used again. */
  every?: number;
  /** A loaded firearm goes off as you jump. */
  fires?: true;
  /** Recharges Spellstrike. */
  recharges?: true;
  /** Strike happens before the move (e.g. Skirmish Strike). */
  strikeFirst?: true;
  /** On a damaging melee Strike against an enemy, allies within 60 ft who saw it gain Cha mod temp HP until start of next turn. */
  rallyTempHp?: true;
  /** If moved at least 20 ft from starting position, a damaging horns Strike inflicts 1d6 persistent bleed damage. */
  goringBleed?: true;
  /** Afterward you teleport back to where the move began. */
  rewinds?: true;
  text: string;
}
export const MOVE_ACTIVITY = 'activity.move-attack';
const GRAPPLE = 'basic:grapple';
export const MOVE_ACTIVITIES: readonly MoveActivity[] = [
  { id: 'feats:wB1ONG2uO7RnD1iC', name: 'Flying Kick', classes: ['monk'], level: 4, cost: 2, traits: [],
    moves: [{ kind: 'leap', label: 'Leap' }, { kind: 'long-jump', label: 'Long Jump' }], then: { kind: 'strike', unarmed: true, adjacent: true },
    text: 'Leap or Long Jump, then you may Strike an adjacent foe with an unarmed attack.' },
  // The Strike comes where the jump ends, and the jump keeps its ordinary distance.
  { id: 'feats:BkKWTt3ufaCN2ZdI', name: 'Sudden Leap', classes: ['barbarian', 'fighter'], level: 8, cost: 2, traits: [],
    moves: [{ kind: 'leap', label: 'Leap' }, { kind: 'long-jump', label: 'Long Jump' }], then: { kind: 'strike', melee: true },
    text: 'Leap or Long Jump, then make a melee Strike.' },
  { id: 'feats:to6s7QanfhHukW5r', name: 'Barreling Charge', classes: ['barbarian', 'fighter'], level: 4, cost: 2, traits: ['flourish'],
    moves: [{ kind: 'barrel', label: 'Stride' }], then: { kind: 'strike' },
    text: "Stride through enemies' spaces with one Athletics check against each Fortitude DC, then you may Strike." },
  { id: 'feats:5My8JBXkQru8m2n1', name: 'Dastardly Dash', classes: ['swashbuckler'], level: 4, cost: 1, traits: ['flourish'],
    moves: [{ kind: 'half-stride', label: 'Stride up to half Speed' }], then: { kind: 'maneuver' },
    text: 'Stride up to half your Speed and attempt one Trip or Dirty Trick against an opponent you pass.' },
  { id: 'feats:Q47qXtK2cevjYUXe', name: 'Running Recharge', classes: ['magus'], level: 4, cost: 1, traits: ['concentrate'],
    moves: [{ kind: 'half-stride', label: 'Stride up to half Speed' }, { kind: 'step', label: 'Step' }], then: { kind: 'nothing' }, recharges: true,
    text: 'Recharge your Spellstrike and Stride up to half your Speed or Step.' },
  { id: 'feats:3caMKLpJqHHTu8Se', name: 'Ghostly Stride', classes: ['necromancer'], level: 4, cost: 1, traits: [],
    moves: [{ kind: 'half-stride', label: 'Stride up to half Speed' }], then: { kind: 'nothing' }, ghostly: true,
    text: "Stride up to half your Speed through enemies' spaces, without triggering reactions." },
  { id: EXPLOSIVE_LEAP, name: 'Explosive Leap', classes: ['inventor'], level: 1, cost: 1, traits: ['fire', 'move', 'unstable'],
    moves: [{ kind: 'leap', label: 'Jump up to 30 feet' }], then: { kind: 'nothing' }, leap: { setFt: 30 },
    text: 'Jump up to 30 feet to solid ground, then roll the unstable flat check.' },
  { id: 'feats:vPZxFpq7XkRmE3Uc', name: 'Black Powder Boost', classes: ['gunslinger'], level: 4, cost: 1, traits: [],
    moves: [{ kind: 'leap', label: 'Leap' }], then: { kind: 'nothing' }, leap: { bonusFt: 10 }, fires: true,
    text: 'Fire a loaded firearm to Leap 10 feet farther.' },
  { id: 'feats:vPZxFpq7XkRmE3Uc:long-jump', feat: 'feats:vPZxFpq7XkRmE3Uc', name: 'Black Powder Boost (Long Jump)', featName: 'Black Powder Boost', classes: ['gunslinger'], level: 4, cost: 2, traits: [],
    moves: [{ kind: 'long-jump', label: 'Long Jump' }], then: { kind: 'nothing' }, leap: { bonusFt: 10 }, fires: true,
    text: 'Fire a loaded firearm to Long Jump 10 feet farther.' },
  { id: 'feats:pKAjzKWH6ZH10wpb', name: 'For the Fallen!', classes: [], level: 4, cost: 1, traits: ['archetype', 'flourish', 'press'],
    moves: [{ kind: 'step', label: 'Step' }], then: { kind: 'strike' },
    text: 'After an earlier attack this turn, Step and then Strike.' },
  { id: 'feats:VP2CWUTZ9Edg82uz', name: 'Swift Leap', classes: [], level: 4, cost: 1, traits: ['archetype'],
    moves: [{ kind: 'leap', label: 'Leap' }], then: { kind: 'nothing' }, unprovoked: true,
    text: 'Leap without triggering reactions.' },
  { id: 'feats:wnV0H8GB0FlpdCGo', name: 'Interpose', classes: [], level: 4, cost: 2, traits: ['archetype', 'flourish'],
    moves: [{ kind: 'stride', label: 'Stride' }], then: { kind: 'strike', melee: true }, swaps: true,
    text: 'Stride next to an ally and trade places with them, then you may make a melee Strike.' },
  { id: 'feats:qpoE2KhsPbF1ZDsx', name: 'Ravenous Charge', classes: [], level: 4, cost: 2, traits: ['archetype'],
    moves: [{ kind: 'stride', label: 'Stride' }], then: { kind: 'grapple-bite' },
    text: 'Stride, then you may Grapple a living creature in reach. If that succeeds, Strike it with your jaws.' },
  { id: 'feats:4I1Kq53Qfzrrmg2E', name: 'Skirmish Strike (Step, then Strike)', featName: 'Skirmish Strike', classes: ['ranger', 'rogue'], level: 6, cost: 1, traits: ['flourish'],
    moves: [{ kind: 'step', label: 'Step' }], then: { kind: 'strike' },
    text: 'Step and then Strike.' },
  { id: 'feats:4I1Kq53Qfzrrmg2E:strike-step', feat: 'feats:4I1Kq53Qfzrrmg2E', name: 'Skirmish Strike (Strike, then Step)', featName: 'Skirmish Strike', classes: ['ranger', 'rogue'], level: 6, cost: 1, traits: ['flourish'],
    moves: [{ kind: 'step', label: 'Step' }], then: { kind: 'strike' }, strikeFirst: true,
    text: 'Strike and then Step.' },
  { id: 'feats:kcWdo5zzldDTqCBP', name: 'Spear Dancer (Step, then Strike)', featName: 'Spear Dancer', classes: ['fighter'], level: 6, cost: 1, traits: [],
    moves: [{ kind: 'step', label: 'Step' }], then: { kind: 'strike', groups: ['spear', 'polearm'] },
    text: 'Step and then Strike with a spear or polearm.' },
  { id: 'feats:kcWdo5zzldDTqCBP:strike-step', feat: 'feats:kcWdo5zzldDTqCBP', name: 'Spear Dancer (Strike, then Step)', featName: 'Spear Dancer', classes: ['fighter'], level: 6, cost: 1, traits: [],
    moves: [{ kind: 'step', label: 'Step' }], then: { kind: 'strike', groups: ['spear', 'polearm'] }, strikeFirst: true,
    text: 'Strike with a spear or polearm and then Step.' },
  { id: 'feats:df4cBV3qZn3qNUmP', name: 'Rallying Charge (Marshal)', classes: [], level: 6, cost: 2, traits: ['archetype', 'visual'],
    moves: [{ kind: 'stride', label: 'Stride' }], then: { kind: 'strike', melee: true }, rallyTempHp: true,
    text: 'Stride and make a melee Strike. If it damages an enemy, allies within 60 feet who saw you hit gain temporary HP equal to your Charisma modifier until the start of your next turn.' },
  { id: 'feats:9LwOCcutlLxd4bfS', name: 'Reversing Charge', classes: [], level: 8, cost: 2, traits: ['archetype'],
    moves: [{ kind: 'stride', label: 'Stride' }], then: { kind: 'strike', melee: true }, rewinds: true,
    text: 'Stride, make a melee Strike against an enemy in reach, then teleport back to the square you started from.' },
  { id: 'feats:zEvU1ZlqSsXNPghw', name: 'Flying Tackle', classes: ['guardian'], level: 4, cost: 2, traits: ['flourish'], trainedAthletics: true,
    moves: [{ kind: 'stride-leap', label: 'Stride then Leap' }, {kind:'climb-leap',label:'Climb then Leap'}, {kind:'swim-leap',label:'Swim then Leap'}, {kind:'fly-leap',label:'Fly then Leap'}, { kind: 'long-jump', label: 'Long Jump' }], then: { kind: 'tackle', maneuvers: ['basic:trip'], adjacent: true },
    text: 'Stride then Leap, or Long Jump, then optionally Trip an adjacent foe. A successful Trip becomes a critical success.' },
  { id: 'feats:A981119DMdqE9Pg1', name: 'Running Tackle', classes: [], level: 8, cost: 2, traits: ['archetype'],
    moves: [{ kind: 'stride', label: 'Stride' }, { kind: 'long-jump', label: 'Long Jump' }], then: { kind: 'tackle' },
    text: 'Stride or Long Jump, then attempt to Grapple or Shove a creature in reach.' },
  { id: 'feats:gx9QawjDOZSfSBlN', name: 'Goring Charge', classes: [], level: 9, cost: 2, traits: ['minotaur'],
    moves: [{ kind: 'stride', label: 'Stride' }], then: { kind: 'strike', melee: true, horns: true }, goringBleed: true,
    text: 'Stride and make a horns Strike. If you moved at least 20 feet from your starting position, the horns Strike also deals 1d6 persistent bleed damage.' },
  { id: 'feats:g6P1NvbbHpJGgoXU', name: 'Dashing Pounce', classes: [], level: 4, cost: 2, traits: ['archetype', 'flourish'], needs: { stance: 'Claw Stance', openHands: 2 },
    moves: [{ kind: 'leap', label: 'Leap' }], then: { kind: 'strike', ownStance: true, adjacent: true, twice: 'same' }, fallsIfMissed: true,
    text: 'In Claw Stance with both hands open, Leap, then make two frenzied claw Strikes against an adjacent foe. If both miss, you fall prone.' },
  { id: 'feats:XlagOGG88w6D3G3Z', name: 'Wheeling Grab', classes: [], level: 6, cost: 1, traits: ['archetype', 'flourish'], enters: 'Claw Stance',
    moves: [{ kind: 'tumble', label: 'Tumble Through' }], then: { kind: 'tackle', maneuvers: ['basic:grapple'], passed: true },
    text: 'Shift into Claw Stance and Tumble Through. If you moved through a foe, you can Grapple it.' },
  { id: 'feats:RGkuVy1EmCbKjLPj', name: 'Hindquarter Kick', classes: [], level: 6, cost: 1, traits: ['archetype'], needs: { stance: 'Claw Stance' }, enters: 'Talon Stance',
    moves: [{ kind: 'stay', label: 'Stay' }], then: { kind: 'strike', ownStance: true, held: true, twice: 'same' }, releases: true,
    text: 'In Claw Stance, shift to Talon Stance and make two spinning talon Strikes against a creature you have grabbed, then release it.' },
  ...([1, 2] as const).map((cost): MoveActivity => ({ id: 'feats:al952tuRDJJY0ENx' + (cost === 2 ? ':twice' : ''), feat: 'feats:al952tuRDJJY0ENx', name: cost === 2 ? 'Spinning Stand (two Strikes)' : 'Spinning Stand', featName: 'Spinning Stand', classes: [], level: 6, cost, traits: ['archetype'],
    needs: { prone: true }, enters: 'Talon Stance', moves: [{ kind: 'stay', label: 'Stay' }], then: { kind: 'strike', ownStance: true, ...(cost === 2 ? { twice: 'apart' as const } : {}) }, stands: true,
    text: 'While prone, shift into Talon Stance, make ' + (cost === 2 ? 'a spinning talon Strike against each of two foes' : 'a spinning talon Strike') + ' with no penalty for being prone, then Stand without triggering reactions.' })),
  { id: 'feats:9CXQhg4YprPhqzoL', name: 'Vexing Tumble', classes: ['swashbuckler'], level: 6, cost: 1, traits: ['bravado', 'swashbuckler'],
    moves: [{ kind: 'vexing', label: 'Stride up to half Speed' }], then: { kind: 'nothing' },
    text: 'Stride up to half your Speed with one Acrobatics check against the Reflex DC of each foe whose reach you start in or enter. On a success that foe gets no reactions to it; on a critical success it is also off-guard to you until the end of your turn.' },
  { id: 'feats:UwsQi1YLzU66Txy9', name: 'Swan Dive', classes: ['swashbuckler'], level: 2, cost: 1, traits: ['bravado', 'swashbuckler'], leap: { intoWater: true },
    moves: [{ kind: 'leap-swim', label: 'Leap into water, then Swim' }], then: { kind: 'nothing' },
    text: 'Leap into water, however far below, without falling damage, then Swim up to your Speed.' },
  { id: 'feats:etaixAdHNlHnLH0i', name: 'Guarded Advance', classes: ['guardian'], level: 6, cost: 1, traits: ['guardian'], raisesShield: true,
    moves: [{ kind: 'two-steps', label: 'Step twice' }], then: { kind: 'nothing' },
    text: 'Raise your shield and Step twice.' },
  { id: 'feats:IQGx2nSNsyPGtzYt', name: 'Shielded Attrition', classes: ['guardian'], level: 4, cost: 1, traits: ['guardian'], raisesShield: true, drawsReactions: true,
    moves: [{ kind: 'half-stride', label: 'Stride up to half Speed' }, { kind: 'stay', label: 'Stay where you are' }], then: { kind: 'nothing' },
    text: "Raise your shield, then you may Stride up to half your Speed. Foes who could react to your movement can't react to your allies' movement until your next turn starts." },
  { id: 'feats:0EjaNZM7qeARiuEU', name: 'Retaliating Rescue', classes: ['guardian'], level: 6, cost: 2, traits: ['guardian'], pushesAlly: true,
    moves: [{ kind: 'stride', label: 'Stride' }], then: { kind: 'strike', melee: true },
    text: "Stride to an ally in a foe's reach, push them up to 5 feet, then make a melee Strike. +2 circumstance to hit if the push took them out of that foe's reach." },
  { id: 'feats:EdVMwFRNV1LX1VWh', name: 'Light Paws', classes: [], level: 5, cost: 2, traits: ['catfolk'], quickFooted: true,
    moves: [{ kind: 'stride-step', label: 'Stride, then Step' }, { kind: 'step-stride', label: 'Step, then Stride' }], then: { kind: 'nothing' },
    text: 'Stride and then Step, or Step and then Stride, ignoring difficult terrain.' },
  ...([['feats:aIm2qi4JZerthZmF', 'Elf Step', 'elf'], ['feats:8znlUoKgr8mmLPe1', 'Wing Step', 'strix']] as const).map(([id, name, trait]): MoveActivity => ({ id, name, classes: [], level: 9, cost: 1, traits: [trait],
    moves: [{ kind: 'two-steps', label: 'Step twice' }], then: { kind: 'nothing' },
    text: 'Step twice.' })),
  { id: 'feats:GsICYVRwfcry2s6K', name: "Jotun's Grasp", classes: [], level: 5, cost: 1, traits: ['jotunborn'],
    moves: [{ kind: 'step', label: 'Step' }], then: { kind: 'tackle', maneuvers: [GRAPPLE] },
    text: 'Step, then attempt to Grapple a creature you can reach.' },
  { id: 'feats:tkY5jXELipWjC8k2', name: 'Viper Strike', classes: [], level: 9, cost: 2, traits: ['vishkanya'], unprovoked: true, every: 60,
    moves: [{ kind: 'stride', label: 'Stride' }], then: { kind: 'strike' },
    text: 'Stride without triggering reactions, then Strike. Once per minute.' },
  { id: 'feats:kvhouG3yJ2vQkzah', name: 'Rabid Sprint', classes: [], level: 5, cost: 2, traits: ['flourish', 'kholo'], needs: { openHands: 2, heritage: ['kholo', 'dog kholo'] },
    moves: [{ kind: 'three-strides', label: 'Stride three times' }], then: { kind: 'nothing' },
    text: 'With both hands free, Stride three times.' },
  { id: 'feats:u5ykPSdzrTTOvQ34', name: 'Wild Stride', classes: [], level: 5, cost: 2, traits: ['awakened-animal'], needs: { openHands: 1 },
    speed: (a) => ({ type: 'circumstance', value: availableHands(a) >= 2 ? 10 : 5 }),
    moves: [{ kind: 'two-strides', label: 'Stride twice' }], then: { kind: 'nothing' },
    text: 'With a hand free, Stride twice with +5 feet to your Speed, or +10 feet with two hands free.' },
  { id: 'feats:KMbNfO3Ljg1vY3fH', name: 'Green Dash', classes: [], level: 9, cost: 1, traits: ['leshy'], needs: { plant: true }, every: 600,
    speed: () => ({ type: 'status', value: 15 }),
    moves: [{ kind: 'stride', label: 'Stride' }, { kind: 'climb', label: 'Climb' }, { kind: 'fly', label: 'Fly' }, { kind: 'swim', label: 'Swim' }], then: { kind: 'nothing' },
    text: 'Beside a tree, shrub or plant that fills a square, Stride with +15 feet to your Speed, or move with another Speed you have. Once per 10 minutes.' },
  { id: 'feats:DfsVIWqZWzSiXShK', name: 'Looming Gait', classes: [], level: 5, cost: 2, traits: ['bugbear'], needs: { heritage: ['bugbear', 'towering bugbear'] }, every: 600, quietMove: 'half-stride', reachFt: 10,
    moves: [{ kind: 'stride', label: 'Stride' }, { kind: 'half-stride', label: 'Stride up to half Speed, with no reactions to it' }], then: { kind: 'strike' },
    text: 'Stride, then Strike. A weapon without reach has a reach of 10 feet for that Strike. Moving half your Speed or less triggers no reactions. Once per 10 minutes.' },
  { id: 'feats:HPW7Qi02lkVprW6V', name: 'Silent Step (Hide)', featName: 'Silent Step', classes: [], level: 9, cost: 1, traits: ['catfolk', 'flourish'],
    moves: [{ kind: 'step', label: 'Step' }], then: { kind: 'hide' },
    text: 'Step, then Hide if something there lets you.' },
  { id: 'feats:HPW7Qi02lkVprW6V:sneak', feat: 'feats:HPW7Qi02lkVprW6V', name: 'Silent Step (Sneak)', featName: 'Silent Step', classes: [], level: 9, cost: 1, traits: ['catfolk', 'flourish'],
    moves: [{ kind: 'step-sneak', label: 'Step, then Sneak' }], then: { kind: 'nothing' },
    text: 'Step, then Sneak.' },
  { id: 'feats:pDdrbJjH1RNTl1oN', name: 'Prompt Pratfall', classes: [], level: 5, cost: 1, traits: ['sprite'], every: 600,
    moves: [{ kind: 'stride', label: 'Stride' }, { kind: 'fly', label: 'Fly' }], then: { kind: 'maneuver', prank: true },
    text: 'Stride or Fly. Once on the way, Trip a creature up to three sizes larger than you (four if you are legendary in Performance), with Performance if it is better. Once per 10 minutes.' },
  ...([2, 3] as const).map((cost): MoveActivity => ({ id: 'feats:Q8fdMjZ2Wv3FawOI' + (cost === 3 ? ':far' : ''), feat: 'feats:Q8fdMjZ2Wv3FawOI', name: cost === 3 ? 'Water Strider (three times your Speed)' : 'Water Strider', featName: 'Water Strider', classes: [], level: 9, cost, traits: ['azarketi', 'primal', 'water'], onWater: true, ...(cost === 3 ? { speedTimes: 3 } : {}),
    moves: [{ kind: 'stride', label: 'Stride' }], then: { kind: 'nothing' },
    text: 'Stride up to ' + (cost === 3 ? 'three times ' : '') + 'your Speed across water as if it were solid ground. If you end on water, you fall in.' })),
];
export const moveActivity = (id: string) => MOVE_ACTIVITIES.find((a) => a.id === id);
export const ownsMoveActivity = (a: Combatant, row: MoveActivity) => row.trainedAthletics ? ownsNonCoreMartialFeat(a,'flyingTackle') : row.classes.length === 0 ? ownsPublishedFeat(a, row.feat ?? row.id, ['Class', 'Archetype', 'Ancestry']) : row.classes.some((c) => acquiredClassFeat(a, c, (row.featName ?? row.name).toLowerCase(), row.level));
export const moveActivityDefinitions: readonly ActionDefinition[] = MOVE_ACTIVITIES.map((row) => ({
  id: row.id, source: { id: row.feat ?? row.id, kind: 'feat', name: row.featName ?? row.name }, automation: 'automated', traits: { action: row.traits.map((id) => ({ id })) },
  costs: [{ id: row.id + ':cost', resource: 'actions', amount: row.cost }], target: { min: 0, max: row.then.kind === 'strike' && row.then.twice === 'apart' ? 2 : 1, kind: 'creature' },
  effects: [{ id: row.id + ':resolve', type: MOVE_ACTIVITY, data: {} }, ...(row.traits.includes('unstable') ? [{ id: row.id + ':unstable', type: UNSTABLE_EFFECT, data: {} }] : [])],
}));

type Point = { x: number; y: number };
export type MoveActivitySelection = {
  actorId: string; actionId: string; move: MoveKind; path: string[];
  /** Where in the path each of several Strides ends. */
  stops?: number[];
  /** Landing after a separate initial movement. */
  leapTo?: string;
  /** Index in the path where a maneuver happens. */
  at?: number;
  strike?: { targetId: string; weaponId: string };
  maneuver?: { targetId: string; actionId: string };
  /** The firearm that goes off. */
  firearmId?: string;
  /** The ally you trade places with, or push. */
  swapWithId?: string;
  /** Where the ally is pushed; none leaves them where they are. */
  pushTo?: string;
  /** The second Strike, at another foe. */
  second?: { targetId: string; weaponId: string };
};
type Move = Extract<GroundPlan, { route: 'resolver' }>;
type Plan = { ok: false; reason: string } | { ok: true; moves: (Move | undefined)[]; projected: Combatant[] };
const point = (key: string): Point => { const [x, y] = key.split(',').map(Number); return { x, y }; };
const no = (reason: string) => ({ ok: false as const, reason });
const json = (x: unknown) => JSON.stringify(x);
const SWAP = 'activity.move-swap', STAND = 'basic:stand', RAISE_SHIELD = 'basic:raise-shield';
const jaws = (a: Combatant | undefined) => a?.weapons.find((w) => !w.isRanged && /\bjaws\b/i.test(w.name) && !strikeStance(a, w));
const strikeStance = (a: Combatant, w: Combatant['weapons'][number]) => !!w.requiresStance && stanceStrikeProblem(a, w);
const holds = (a: Combatant, t: Combatant) => t.conditions.some((c) => heldBy(c,a.id));
/** Creatures you could Grapple where this route ends. */
export function graspable(state: readonly Combatant[], s: MoveActivitySelection, g: GroundGeometry): Combatant[] {
  const plan = planMoveActivity(state, { ...s, at: undefined, maneuver: undefined }, g), actor = plan.ok ? plan.projected.find((c) => c.id === s.actorId) : undefined;
  return plan.ok && actor ? plan.projected.filter((t) => t.side !== actor.side && !t.defeated && !maneuverIssue(plan.projected, { ...s, maneuver: { targetId: t.id, actionId: GRAPPLE } })) : [];
}
/** Allies you could trade places with where this route ends. */
export function swapPartners(state: readonly Combatant[], s: MoveActivitySelection, g: GroundGeometry): Combatant[] {
  return state.filter((c) => c.id !== s.actorId && planMoveActivity(state, { ...s, strike: undefined, swapWithId: c.id }, g).ok);
}
export const MANEUVERS = [{ actionId: 'basic:trip', label: 'Trip' }, { actionId: DIRTY_TRICK, label: 'Dirty Trick' }] as const;

/** Foes whose spaces a route enters, in order. */
export function barreledFoes(state: readonly Combatant[], actor: Combatant, path: readonly string[]): Combatant[] {
  const found = new Map<string, Combatant>();
  for (const key of path.slice(1)) for (const c of blockingMovementEnemies(actor, { ...point(key), zFt: actor.zFt }, state)) if (c.side !== actor.side) found.set(c.id, c);
  return [...found.values()];
}
const passing = (state: readonly Combatant[], actorId: string, ids?: string[]): Combatant[] => state.map((c) => {
  if (c.id !== actorId) return c;
  const { barrelsThroughIds: _, ...rest } = c;
  return ids?.length ? { ...rest, barrelsThroughIds: ids } : rest;
});
/** The jump distance and ghostly passage that last only for this activity. */
const lends = (row: MoveActivity) => !!(row.speed || row.speedTimes || row.onWater || row.reachFt);
const quiet = (row: MoveActivity, kind: unknown) => !!row.unprovoked && !row.leap && row.moves[0].kind !== 'leap' || !!row.quietMove && row.quietMove === kind;
const ridden = (state: readonly Combatant[], actorId: string, row: MoveActivity, kind: unknown): Combatant[] => state.map((c) => c.id !== actorId ? c : { ...c, ...(row.leap ? { activityLeap: row.leap } : {}), ...(lends(row) ? { activityGrant: { ...(row.speed ? { speed: row.speed(c) } : {}), ...(row.speedTimes ? { speedTimes: row.speedTimes } : {}), ...(row.onWater ? { onWater: true as const } : {}), ...(row.reachFt ? { reachFt: row.reachFt } : {}) } } : {}), ...(quiet(row, kind) ? { unprovokedIds: state.filter((o) => o.side !== c.side && !o.defeated).map((o) => o.id) } : {}), ...(row.ghostly ? { barrelsThroughIds: state.filter((o) => o.side !== c.side && !o.defeated).map((o) => o.id) } : {}), ...(row.quickFooted && !hasCondition(c, 'Quick Footed') ? { conditions: [...c.conditions, { name: 'Quick Footed' as const, sourceId: row.id }] } : {}) });
/** Loaded firearms in hand. */
export const activityFirearms = (a: Combatant) => a.weapons.filter((w) => w.isRanged && w.group === 'firearm' && w.loaded !== false && weaponReady(a, w));
export type MoveRoute = { path: readonly string[]; foes: Combatant[]; stops?: readonly number[] };
const strideRoutes = new WeakMap<readonly Combatant[], Map<string, { tiles: unknown; routes: MoveRoute[] }>>();
/** Several Strides, each one a move of its own. A later Stride need only start
 * from the edge of what the one before could reach: every route farther out
 * crosses it there. */
function severalStrides(state: readonly Combatant[], actor: Combatant, strides: number, from: (at: Combatant, roster: Combatant[]) => Iterable<ReachableCell>): MoveRoute[] {
  const start = tileKey(actor.x, actor.y), found = new Map<string, MoveRoute>([[start, { path: [start], foes: [], stops: [] }]]);
  let latest = [start];
  for (let n = 0; n < strides; n++) {
    const fresh = new Map<string, MoveRoute>();
    for (const key of latest) {
      const { x, y } = point(key);
      if (key !== start && ![-1, 0, 1].some((dx) => [-1, 0, 1].some((dy) => !found.has(tileKey(x + dx, y + dy))))) continue;
      const there = { ...actor, x, y }, before = found.get(key)!;
      for (const cell of from(there, state.map((c) => (c.id === actor.id ? there : c)))) {
        const end = cell.path.at(-1)!, path = [...before.path, ...cell.path.slice(1)], old = fresh.get(end);
        if (!found.has(end) && (!old || old.path.length > path.length)) fresh.set(end, { path, foes: [], stops: [...before.stops!, path.length - 1] });
      }
    }
    for (const [key, route] of fresh) found.set(key, route);
    latest = [...fresh.keys()];
  }
  found.delete(start);
  return [...found.values()];
}
/** Routes the player may choose from: never through a foe unless there is no
 * other way or the player picks that route. */
export function moveActivityRoutes(from: readonly Combatant[], actorId: string, kind: MoveKind, g: GroundGeometry, row?: MoveActivity): MoveRoute[] {
  const state = row ? ridden(from, actorId, row, kind) : from;
  const actor = state.find((c) => c.id === actorId);
  if (!actor) return [];
  const now = g.strike?.nowSeconds ?? g.nowSeconds;
  if(!canUseActivityMovement(actor,kind,now))return [];
  if (strideCount(kind)) {
    const known = strideRoutes.get(from) ?? new Map<string, { tiles: unknown; routes: MoveRoute[] }>(), key = json([actorId, kind, row?.id, now]), old = known.get(key);
    if (old?.tiles === g.tileMap) return old.routes;
    const routes = severalStrides(state, actor, strideCount(kind), (at, roster) => [...computeReachableCells(at, g.encounter, g.tileMap, roster, 'stride', undefined, false, undefined, 5, now).values()].filter((c) => c.path.length > 1));
    strideRoutes.set(from, known.set(key, { tiles: g.tileMap, routes }));
    return routes;
  }
  if(kind==='climb'||kind==='swim'||kind==='fly'||moveThenLeap(kind)&&kind!=='stride-leap'&&kind!=='leap-swim'){
   const mode=firstMove(kind);
   const cells=mode==='fly'?reviewedHorizontalFlightCells(actor,g.encounter,g.tileMap,state,undefined,now):mode==='leap'?new Map<string,ReachableCell>():computeReachableCells(actor,g.encounter,g.tileMap,[...state],mode,undefined,false,undefined,5,now);
   return [...cells.values()].filter(c=>c.path.length>1).flatMap(c=>{const to=point(c.path.at(-1)!);return planGroundMovement(state,actorId,mode,to.x,to.y,g,c.path).route==='resolver'?[{path:c.path,foes:[]}]:[];});
  }
  if (kind === 'stay') return [{ path: [tileKey(actor.x, actor.y)], foes: [] }];
  const reach = (from: readonly Combatant[], mode: 'step' | 'stride' | 'tumble') => [...computeReachableCells(from.find((c) => c.id === actorId)!, g.encounter, g.tileMap, [...from], mode, undefined, false, undefined, 5, now).values()].filter((c) => c.path.length > 1);
  if (kind === 'tumble') return reach(state, 'tumble').map((c) => ({ path: c.path, foes: state.filter((f) => f.id === c.passedEnemyId) }));
  if (kind === 'two-steps' || kind === 'stride-step' || kind === 'step-stride') {
    const found = new Map<string, readonly string[]>(), [first, second] = kind === 'step-stride' ? ['step', 'stride'] as const : [kind === 'two-steps' ? 'step' : 'stride', 'step'] as const;
    for (const a of reach(state, first)) {
      if (kind === 'two-steps' && !found.has(a.path.at(-1)!)) found.set(a.path.at(-1)!, a.path);
      const there = state.map((c) => (c.id === actorId ? { ...c, ...point(a.path.at(-1)!) } : c));
      for (const b of reach(there, second)) { const path = [...a.path, ...b.path.slice(1)], old = found.get(path.at(-1)!); if (path.at(-1) !== path[0] && (!old || old.length > path.length)) found.set(path.at(-1)!, path); }
    }
    return [...found.values()].map((path) => ({ path, foes: [] }));
  }
  if (kind === 'leap' || kind === 'leap-swim') return [...jumpCells(actor, 'leap', g.encounter, g.tileMap, state, false, now).values()].map((c) => ({ path: c.path, foes: [] }));
  if (kind === 'long-jump') return [...runUpJumpCells(actor, g.encounter, g.tileMap, state).values()].map((c) => ({ path: c.path, foes: [] }));
  if (kind === 'step') return [...computeReachableCells(actor, g.encounter, g.tileMap, [...state], 'step', undefined, false, undefined, 5, now).values()].filter((c) => c.path.length > 1).map((c) => ({ path: c.path, foes: [] }));
  const max = kind === 'half-stride' || kind === 'vexing' ? movementAllowanceFt(actor, state, 'stride', undefined, 5, now) / 2 : Infinity;
  const open = [...computeReachableCells(actor, g.encounter, g.tileMap, [...state], 'stride', undefined, false, undefined, 5, now).values()].filter((c) => c.cost <= max);
  const routes: MoveRoute[] = open.map((c) => ({ path: c.path, foes: [] }));
  if (kind !== 'barrel') return routes;
  const through = passing(state, actorId, state.filter((c) => c.side !== actor.side && !c.defeated).map((c) => c.id));
  for (const cell of computeReachableCells(through.find((c) => c.id === actorId)!, g.encounter, g.tileMap, through, 'stride', undefined, false, undefined, 5, now).values()) {
    const foes = barreledFoes(state, actor, cell.path);
    if (foes.length) routes.push({ path: cell.path, foes });
  }
  return routes;
}
function strikeIssue(state: readonly Combatant[], s: MoveActivitySelection, row: MoveActivity, g: GroundGeometry): string | undefined {
  const a = state.find((c) => c.id === s.actorId), t = state.find((c) => c.id === s.strike?.targetId), w = a?.weapons.find((x) => x.id === s.strike?.weaponId);
  if (row.then.kind !== 'strike' || !a || !t || !w || !g.strike || a.finisherUsed) return 'Strike unavailable';
  if (row.then.groups && (w.isRanged || !row.then.groups.includes(w.group ?? ''))) return `${row.name} uses a ${row.then.groups.join(' or ')}`;
  if (row.then.melee && w.isRanged) return `${row.name} is a melee Strike`;
  if (row.then.horns && (w.isRanged || !/\bhorns?\b/i.test(w.name))) return `${row.name} uses your horns Strike`;
  if (row.then.unarmed && (w.isRanged || !w.traits.some((x) => x.trim().toLowerCase() === 'unarmed'))) return `${row.name} uses an unarmed attack`;
  if (row.then.adjacent && !isNear(a, t,5)) return 'You must land adjacent to the foe';
  if (row.then.ownStance && (!w.requiresStance || w.requiresStance !== activeClassStance(a))) return `${row.name} uses your stance's own attack`;
  if (row.then.held && !holds(a, t)) return 'You must be holding the creature';
  return strikePilotIssues(state, a.id, t.id, w.id, g.strike, 'subordinate', 0, false, STRIKE, true).join('; ') || undefined;
}
export function moveActivityLeapRoutes(from:readonly Combatant[],s:MoveActivitySelection,g:GroundGeometry){
 const mode=secondMove(s.move),row=moveActivity(s.actionId),state=row?ridden(from,s.actorId,row,s.move):from;
 if(!mode||s.path.length<2)return [];
 const first=stridePlan(state,s,s.path,g);
 if(first.route!=='resolver')return [];
 const projected=projectGroundMove(state,s.actorId,first,g),a=projected.find(c=>c.id===s.actorId);
 if(a&&(mode==='swim'||mode==='sneak'))return [...computeReachableCells(a,g.encounter,g.tileMap,[...projected],mode,undefined,false,undefined,5,g.strike?.nowSeconds??g.nowSeconds).values()].filter(c=>c.path.length>1).map(c=>c.path.at(-1)!);
 return a?[...jumpCells(a,'leap',g.encounter,g.tileMap,projected,false,g.strike?.nowSeconds??g.nowSeconds).values()].map(c=>c.path.at(-1)!):[];
}
const tackleManeuvers = (row:MoveActivity) => row.then.kind==='tackle'?(row.then.maneuvers??[GRAPPLE,'basic:shove']):[];
export function endManeuverTargets(state:readonly Combatant[],s:MoveActivitySelection,g:GroundGeometry,actionId:string){
 const plan=planMoveActivity(state,{...s,maneuver:undefined,at:undefined},g),row=moveActivity(s.actionId);
 if(!plan.ok||!row||!tackleManeuvers(row).includes(actionId))return [];
 return plan.projected.filter(t=>(row.then.kind!=='tackle'||!row.then.passed||moveActivityRoutes(state,s.actorId,s.move,g,row).some(r=>json(r.path)===json(s.path)&&r.foes.some(f=>f.id===t.id)))&&!maneuverIssue(plan.projected,{...s,maneuver:{targetId:t.id,actionId}}));
}
const jumping = (kind: MoveKind) => kind === 'leap' || kind === 'long-jump';
type Part = { mode: BoardMoveMode; path: string[] };
/** The moves that make up the route, in order; undefined where you do not move. */
function parts(s: MoveActivitySelection): (Part | undefined)[] {
  const part = (path: string[], mode: BoardMoveMode = firstMove(s.move)): Part | undefined => (path.length > 1 ? { mode, path } : undefined), n = s.path.length;
  if (strideCount(s.move)) return (s.stops ?? []).map((stop, k) => part(s.path.slice(k ? s.stops![k - 1] : 0, stop + 1), 'stride'));
  if (s.move === 'two-steps') return s.path.slice(1).map((_, k) => part(s.path.slice(k, k + 2), 'step'));
  if (s.move === 'stride-step') return [part(s.path.slice(0, n - 1), 'stride'), part(s.path.slice(n - 2), 'step')];
  if (s.move === 'step-stride') return [part(s.path.slice(0, 2), 'step'), part(s.path.slice(1), 'stride')];
  if (s.at === undefined || moveActivity(s.actionId)?.then.kind !== 'maneuver') return [part(s.path)];
  return [part(s.path.slice(0, s.at + 1)), part(s.path.slice(s.at))];
}
const stridePlan = (state: readonly Combatant[], s: MoveActivitySelection, path: readonly string[], g: GroundGeometry, mode: BoardMoveMode = firstMove(s.move)): GroundPlan => {
  const to = point(path.at(-1)!);
  return planGroundMovement(state, s.actorId, mode, to.x, to.y, g, path, false, false, 5, !!moveActivity(s.actionId)?.ghostly);
};
/** Foes of this creature that could reach it. */
const reaching = (state: readonly Combatant[], c: Combatant) => state.filter((f) => f.side !== c.side && !f.defeated && f.currentHp > 0 && withinCreatureReach(f, c, meleeReachFt(f)));
/** Squares an ally beside you can be pushed to: 5 feet, away from you. */
export function allyPushSquares(state: readonly Combatant[], actorId: string, allyId: string, g: GroundGeometry): string[] {
  const a = state.find((c) => c.id === actorId), t = state.find((c) => c.id === allyId);
  if (!a || !t) return [];
  const gap = (c: Point) => Math.hypot(c.x - a.x, c.y - a.y);
  return [-1, 0, 1].flatMap((dx) => [-1, 0, 1].flatMap((dy) => {
    const to = { ...t, x: t.x + dx, y: t.y + dy, zFt: getTileElevationFt(t.x + dx, t.y + dy, g.tileMap) };
    return (dx || dy) && gap(to) > gap(t) && canPlaceFootprint(to, g.encounter, g.tileMap, state.filter((c) => c.id !== t.id)) && footprintStepFits(t, to, g.encounter, g.tileMap) ? [tileKey(to.x, to.y)] : [];
  }));
}
/** The allies you could help where this route ends. */
export function rescuable(state: readonly Combatant[], s: MoveActivitySelection, g: GroundGeometry): Combatant[] {
  return state.filter((c) => c.id !== s.actorId && planMoveActivity(state, { ...s, strike: undefined, pushTo: undefined, swapWithId: c.id }, g).ok);
}
function pushAlly(state: readonly Combatant[], s: MoveActivitySelection, g: GroundGeometry): Combatant[] | undefined {
  const a = state.find((c) => c.id === s.actorId), t = state.find((c) => c.id === s.swapWithId);
  if (!a || !t || t.side !== a.side || t.id === a.id || t.defeated || !isNear(a, t, 5) || !reaching(state, t).length) return undefined;
  if (s.pushTo === undefined) return [...state];
  if (t.mountedOnId || !allyPushSquares(state, a.id, t.id, g).includes(s.pushTo)) return undefined;
  const to = point(s.pushTo);
  return reconcileReachBoundConditions(applyLegacyMovementPlacement([...state], t, to.x, to.y, getTileElevationFt(to.x, to.y, g.tileMap)));
}
const shifted = (state: readonly Combatant[], actorId: string, row: MoveActivity): Combatant[] => state.map((c) => (row.enters && c.id === actorId ? shiftIntoStance(c, row.enters) : c));
/** A tree, shrub or plant that fills a square beside this creature: undergrowth of the map, or a plant creature. */
const besidePlant = (a: Combatant, state: readonly Combatant[], g: GroundGeometry) => state.some((c) => c.id !== a.id && !c.defeated && c.size !== 'Tiny' && !!c.traits?.some((k) => k.trim().toLowerCase() === 'plant') && isNear(a, c, 5)) ||
  occupiedSquareKeys(a).some((key) => { const { x, y } = point(key); return [-1, 0, 1].some((dx) => [-1, 0, 1].some((dy) => { const tile = g.tileMap.get(tileKey(x + dx, y + dy)); return (dx || dy) && (tile?.ancestryTerrainCause === 'foliage' || tile?.movementTerrainCause === 'underbrush'); })); });
function needIssue(a: Combatant, row: MoveActivity, state?: readonly Combatant[], g?: GroundGeometry): string | undefined {
  const n = row.needs;
  if (n?.heritage && !hasActorHeritage(a, n.heritage[0], n.heritage[1])) return `You need the ${n.heritage[1]} heritage`;
  if (n?.plant && state && g && !besidePlant(a, state, g)) return 'You must be beside a tree, shrub or plant that fills a square';
  if (n?.stance && activeClassStance(a) !== n.stance) return `You must be in ${n.stance}`;
  if (n?.openHands && availableHands(a) < n.openHands) return n.openHands === 1 ? 'You need a hand free' : 'You need both hands open';
  if (n?.prone && !hasCondition(a, 'Prone')) return 'You must be prone';
  if (row.raisesShield && (a.shieldHeld === false || !a.shield || isShieldBroken(a.shield))) return 'You need a shield in hand';
  return undefined;
}
const clockOf = (g: GroundGeometry) => ({ encounterId: g.encounter.id, round: g.strike?.round ?? 1, nowSeconds: g.strike?.nowSeconds ?? g.nowSeconds });
/** `drafting` while the foe is still to be chosen. */
export function planMoveActivity(state: readonly Combatant[], s: MoveActivitySelection, g?: GroundGeometry, drafting = false): Plan {
  const row = moveActivity(s.actionId), actor = state.find((c) => c.id === s.actorId);
  if (!row || !actor || actor.side !== 'pc' || !ownsMoveActivity(actor, row)) return no('Feat required');
  if (!g?.strike || g.strike.turnOwnerId !== actor.id || cannotAct(actor)) return no('Requires your turn');
  if (row.trainedAthletics && (actor.skillRanks?.athletics??0)<1) return no('Requires trained Athletics');
  if (row.traits.includes('flourish') && actor.flourishUsed) return no('Flourish already used this turn');
  if (row.traits.includes('press') && actor.attacksThisTurn < 1) return no('You need an earlier attack this turn');
  const needed = needIssue(actor, row, state, g);
  if (needed) return no(needed);
  if (row.every && !timedActionReady(actor, row.id, clockOf(g), row.every)) return no(`${row.name} is not ready again yet`);
  if (!row.moves.some((m) => m.kind === s.move) || s.path.length < (s.move === 'stay' ? 1 : 2) || s.path[0] !== tileKey(actor.x, actor.y)) return no('Choose where to move');
  if (moveThenLeap(s.move) ? s.leapTo ? !moveActivityLeapRoutes(state,s,g).includes(s.leapTo) : s.move !== 'leap-swim' && s.move !== 'step-sneak' : s.leapTo!==undefined) return no('Choose a legal '+(s.move==='leap-swim'?'square to Swim to':s.move==='step-sneak'?'square to Sneak to':'Leap landing'));
  if (row.fires ? !activityFirearms(actor).some((w) => w.id === s.firearmId) : s.firearmId !== undefined) return no('You need a loaded firearm');
  if (row.traits.includes('unstable') && !unstableBinding(state, actor, g.strike.turnOwnerId)) return no('Your innovation is not working');
  if (row.then.kind === 'nothing' || row.then.kind === 'hide' ? s.strike || s.maneuver || s.at !== undefined
    : row.then.kind === 'strike' ? s.maneuver || s.at !== undefined
    : row.then.kind === 'grapple-bite' ? s.strike || !s.maneuver !== (s.at === undefined) || s.maneuver && (s.at !== s.path.length - 1 || s.maneuver.actionId !== GRAPPLE)
    : row.then.kind === 'tackle' ? s.strike || !s.maneuver !== (s.at === undefined) || s.maneuver && (s.at !== s.path.length - 1 || !tackleManeuvers(row).includes(s.maneuver.actionId))
    : s.strike || !s.maneuver !== (s.at === undefined)) return no('Invalid follow-up');
  const twice = row.then.kind === 'strike' ? row.then.twice : undefined;
  if (s.second && (twice !== 'apart' || !s.strike || s.second.targetId === s.strike.targetId)) return no('The second Strike needs another foe');
  if (s.pushTo !== undefined && !row.pushesAlly) return no('Invalid follow-up');
  if (row.then.kind === 'strike' && (row.then.held || s.move === 'stay') && !s.strike && !drafting) return no('Choose a foe');
  const route = moveActivityRoutes(state, actor.id, s.move, g, row).find((r) => json(r.path) === json(s.path));
  if (!route || json(route.stops) !== json(s.stops)) return no('That route is not reachable');
  if (row.then.kind === 'tackle' && row.then.passed && s.maneuver && !route.foes.some((f) => f.id === s.maneuver!.targetId)) return no('You can Grapple only the foe you moved through');
  let projected = shifted(row.ghostly || row.leap || row.quickFooted || row.unprovoked || row.quietMove || lends(row) ? ridden(state, actor.id, row, s.move) : passing(state, actor.id, s.move === 'tumble' ? [] : route.foes.map((c) => c.id)), actor.id, row);
  const moves: (Move | undefined)[] = [];
  if(moveThenLeap(s.move)){
    const first=stridePlan(projected,s,s.path,g);
    if(first.route!=='resolver')return no(first.reason);
    projected=projectGroundMove(projected,actor.id,first,g);moves.push(first);
    if(s.leapTo){
      const to=point(s.leapTo),second=planGroundMovement(projected,actor.id,secondMove(s.move)!,to.x,to.y,g);
      if(second.route!=='resolver')return no(second.reason);
      projected=projectGroundMove(projected,actor.id,second,g);moves.push(second);
    }
    if(s.maneuver){const issue=maneuverIssue(projected,s);if(issue)return no(issue);}
  } else if (s.move === 'long-jump') {
    const to = point(s.path.at(-1)!);
    projected = projected.map((c) => (c.id === actor.id ? { ...c, ...to } : c));
    moves.push(undefined);
    if (s.maneuver) {
      const issue = maneuverIssue(projected, s);
      if (issue) return no(issue);
    }
  } else if (s.move !== 'stay') for (const part of parts(s)) {
    const to = part && point(part.path.at(-1)!);
    const move = !part ? undefined : s.move === 'leap' ? planGroundMovement(projected, actor.id, 'leap', to!.x, to!.y, g, undefined, false, false, 5, !!row.unprovoked) : stridePlan(projected, s, part.path, g, part.mode);
    if (move && move.route !== 'resolver') return no(move.reason);
    moves.push(move);
    if (moves.length === 1 && s.maneuver) {
      const there = move ? projectGroundMove(projected, actor.id, move, g) : projected;
      const issue = maneuverIssue(there, s);
      if (issue) return no(issue);
    }
    if (move) projected = projectGroundMove(projected, actor.id, move, g);
  }
  projected = passing(projected, actor.id);
  if (!(row.swaps || row.pushesAlly) !== (s.swapWithId === undefined)) return no(row.pushesAlly ? 'End next to an ally in a foe\'s reach' : row.swaps ? 'Choose the ally you trade places with' : 'Invalid follow-up');
  if (s.swapWithId !== undefined) {
    const swapped = row.pushesAlly ? pushAlly(projected, s, g) : tradePlaces(projected, s, g);
    if (!swapped) return no(row.pushesAlly ? 'You must end next to an ally in a foe\'s reach' : 'You must end next to an ally you can trade places with');
    projected = swapped;
  }
  // With a check still to roll, the end of the Stride is not known: the Strike is tested again there.
  const issue = s.strike && !route.foes.length ? strikeIssue(row.strikeFirst ? state : projected, s, row, g) ?? (s.second ? strikeIssue(projected, { ...s, strike: s.second }, row, g) : undefined) : undefined;
  return issue ? no(issue) : { ok: true, moves, projected };
}
function tradePlaces(state: readonly Combatant[], s: MoveActivitySelection, g: GroundGeometry): Combatant[] | undefined {
  const actor = state.find((c) => c.id === s.actorId), ally = state.find((c) => c.id === s.swapWithId);
  if (!actor || !ally || !g.strike || ally.side !== actor.side || ally.defeated || ally.id === actor.id || !isNear(actor, ally,5)) return undefined;
  return projectAdjacentSwap(state, actor.id, ally.id, g.strike) ?? undefined;
}
function maneuverIssue(state: readonly Combatant[], s: MoveActivitySelection): string | undefined {
  const a = state.find((c) => c.id === s.actorId), t = state.find((c) => c.id === s.maneuver?.targetId), row = moveActivity(s.actionId);
  if (!a || !t || t.side === a.side || t.defeated) return 'Choose an opponent';
  if (row?.then.kind === 'tackle') {
    if (!tackleManeuvers(row).includes(s.maneuver!.actionId)) return 'Choose an allowed maneuver';
    if(row.then.adjacent&&!isNear(a,t,5))return 'You must land adjacent to the foe';
    if(row.then.passed&&!withinCreatureReach(a,t,meleeReachFt(a)))return 'The foe is out of reach';
    return a.finisherUsed || combatActionRestrictions(a, { id: s.maneuver!.actionId, traits: ['attack'] }).length ? 'You cannot make that attack now' : undefined;
  }
  if (s.maneuver!.actionId === GRAPPLE) {
    const bite = jaws(a);
    if (!bite) return 'You need a jaws attack';
    if (!isLiving(t)) return 'The creature must be living';
    if (!withinCreatureReach(a, t, bite.reachFt ?? 5)) return 'The creature is out of reach';
    return a.finisherUsed || combatActionRestrictions(a, { id: 'grapple', traits: ['attack'] }).length ? 'You cannot make that attack now' : undefined;
  }
  if (row?.then.kind === 'maneuver' && row.then.prank && s.maneuver!.actionId !== 'basic:trip') return 'You can only Trip';
  if (!MANEUVERS.some((m) => m.actionId === s.maneuver!.actionId) || s.maneuver!.actionId === DIRTY_TRICK && !ownsDirtyTrick(a)) return 'Choose Trip, or Dirty Trick if you have it';
  if (!withinCreatureReach(a, t, Math.max(meleeReachFt(a), ...a.weapons.filter((w) => !w.isRanged && weaponReady(a, w) && w.traits.some((x) => x.trim().toLowerCase() === 'trip')).map((w) => meleeReachFt(a, w))))) return 'The foe is out of reach there';
  if (a.finisherUsed || combatActionRestrictions(a, { id: s.maneuver!.actionId, traits: ['attack'] }).length) return 'You cannot make that attack now';
  return undefined;
}
/** Every Strike the player could make from the end of this route (or start for strikeFirst). */
export function moveActivityStrikes(state: readonly Combatant[], s: MoveActivitySelection, g: GroundGeometry) {
  const row = moveActivity(s.actionId), plan = planMoveActivity(state, { ...s, strike: undefined, second: undefined }, g, true);
  if (!row || !plan.ok || row.then.kind !== 'strike') return [];
  const strikeState = row.strikeFirst ? state : plan.projected;
  const actor = strikeState.find((c) => c.id === s.actorId)!;
  return strikeState.filter((t) => t.side === 'enemy' && !t.defeated).flatMap((t) => actor.weapons
    .filter((w) => !strikeIssue(strikeState, { ...s, strike: { targetId: t.id, weaponId: w.id } }, row, g))
    .map((w) => ({ targetId: t.id, weaponId: w.id, label: `${w.name} at ${t.name}` })));
}
export function moveActivityRequest(id: string, s: MoveActivitySelection): ActionRequest {
  const target = s.strike?.targetId ?? s.maneuver?.targetId;
  return { id, actorId: s.actorId, actionId: s.actionId, targetIds: [...(target ? [target] : []), ...(s.second ? [s.second.targetId] : [])],
    choices: { moveActivity: { move: s.move, path: s.path, ...(s.stops?{stops:s.stops}:{}), ...(s.leapTo?{leapTo:s.leapTo}:{}), ...(s.at === undefined ? {} : { at: s.at }), ...(s.strike ? { weaponId: s.strike.weaponId } : {}), ...(s.maneuver ? { maneuver: s.maneuver.actionId } : {}), ...(s.firearmId ? { firearmId: s.firearmId } : {}), ...(s.swapWithId ? { swapWithId: s.swapWithId } : {}), ...(s.pushTo ? { pushTo: s.pushTo } : {}), ...(s.second ? { secondWeaponId: s.second.weaponId } : {}) } } };
}

export const BARREL_CHANGE = 'activity.barrel';
export function applyBarrelChange(state: readonly Combatant[], change: StateChange): Combatant[] {
  const ids = change.data.throughIds, actor = state.find((c) => c.id === change.entityId);
  if (!actor || !Array.isArray(ids) || ids.some((id) => !state.some((c) => c.id === id && c.side !== actor.side))) throw Error('Invalid Barreling Charge receipt');
  return passing(state, actor.id, ids as string[]);
}
/** What the feat does besides moving you, before (`start`) and after the move. */
export const MOVE_RIDER = 'activity.move-rider';
/** Foes with a reaction to this creature leaving any square of its route. */
function couldReact(state: readonly Combatant[], s: MoveActivitySelection, g: GroundGeometry): string[] {
  const actor = state.find((c) => c.id === s.actorId);
  if (!actor) return [];
  return [...new Set(s.path.slice(0, -1).flatMap((key) => {
    const { x, y } = point(key), from = { x, y, zFt: getTileElevationFt(x, y, g.tileMap) };
    return reactiveStrikeCandidates({ ...actor, ...from }, from, state, 'departure', (r, p) => !checkCreatureLine(r, { ...actor, ...p }, g.tileMap).blocked, g.strike).map((c) => c.reactor.id);
  }))];
}
export function applyMoveRider(state: readonly Combatant[], change: StateChange, g?: GroundGeometry): Combatant[] {
  const { actionId, phase, firearmId } = change.data, row = typeof actionId === 'string' ? moveActivity(actionId) : undefined, actor = state.find((c) => c.id === change.entityId);
  if (phase === 'swap' && row?.swaps && actor && g && typeof change.data.swapWithId === 'string') {
    const swapped = tradePlaces(state, { actorId: actor.id, actionId: row.id, move: 'stride', path: [], swapWithId: change.data.swapWithId }, g);
    if (!swapped) throw Error('Invalid Interpose receipt');
    return swapped;
  }
  if (phase === 'rally' && row?.rallyTempHp && actor && g && typeof change.data.amount === 'number' && Number.isSafeInteger(change.data.amount) && change.data.amount > 0) {
    const amount = change.data.amount;
    return state.map((c) => {
      if (c.id === actor.id || c.side !== actor.side || c.defeated || c.mergedFamiliar) return c;
      if (c.conditions.some((x) => x.name === 'Unconscious' || x.name === 'Blinded')) return c;
      if (creatureDistanceFt(actor, c) > 60 || checkCreatureLine(c, actor, g.tileMap).blocked) return c;
      return grantCombatTemporaryHp(c, amount, row.id, amount > c.tempHp, undefined, actor.id);
    });
  }
  if (phase === 'bleed' && row?.goringBleed && actor && typeof change.data.targetId === 'string') {
    return settleCombatConditionGrants([...state], change.data.targetId, [{ name: 'Persistent Damage', damageType: 'bleed', damageFormula: '1d6', sourceId: actor.id }]);
  }
  const change1 = (f: (c: Combatant) => Combatant) => state.map((c) => (c.id === actor?.id ? f(c) : c));
  if (phase === 'rewind' && row?.rewinds && actor && g && typeof change.data.x === 'number' && typeof change.data.y === 'number') {
    const at = { x: change.data.x, y: change.data.y, zFt: getTileElevationFt(change.data.x, change.data.y, g.tileMap) }, back = { ...actor, ...at };
    // Someone may have taken the square in the meantime.
    return state.some((c) => c.id !== actor.id && !c.defeated && c.id !== actor.mountedOnId && c.mountedOnId !== actor.id && footprintsOverlap(back, c)) ? [...state] : change1((c) => ({ ...c, ...at }));
  }
  if (phase === 'stance' && row?.enters && actor) return shifted(state, actor.id, row);
  if (phase === 'stand' && row?.stands && actor) return change1((c) => ({ ...c, conditions: settleStandConditions(c.conditions) }));
  if (phase === 'shield' && row?.raisesShield && actor) return settleCombatConditionGrants([...state], actor.id, [{ name: 'Shield Raised', durationRounds: 1, expiresOnId: actor.id, expiresAt: 'start' }]);
  if (phase === 'fall' && row?.fallsIfMissed && actor) return settleCombatConditionGrants([...state], actor.id, [{ name: 'Prone', sourceId: actor.id }]);
  if (phase === 'release' && row?.releases && actor && typeof change.data.targetId === 'string')
    return reconcileReachBoundConditions(state.map((c) => (c.id === change.data.targetId ? { ...c, conditions: c.conditions.filter((k) => !heldBy(k, actor.id)) } : c)));
  if (phase === 'push' && row?.pushesAlly && actor && g && typeof change.data.swapWithId === 'string') {
    const pushed = pushAlly(state, { actorId: actor.id, actionId: row.id, move: 'stride', path: [], swapWithId: change.data.swapWithId, ...(typeof change.data.pushTo === 'string' ? { pushTo: change.data.pushTo } : {}) }, g);
    if (!pushed) throw Error('Invalid push receipt');
    return pushed;
  }
  if (phase === 'vex' && row && actor && Array.isArray(change.data.unprovokedIds) && Array.isArray(change.data.offGuardIds)) {
    const { unprovokedIds, offGuardIds, degree } = change.data as { unprovokedIds: string[]; offGuardIds: string[]; degree: DegreeOfSuccess };
    let next = change1((c) => ({ ...c, unprovokedIds, conditions: panacheAfterBravado(c.conditions, degree, c.id) }));
    for (const id of offGuardIds) next = settleCombatConditionGrants(next, id, [{ name: 'Off-Guard', vsId: actor.id, sourceId: actor.id, applicationId: row.id, durationRounds: 1, expiresOnId: actor.id, expiresAt: 'end' }]);
    return next;
  }
  if (!row || !actor || (phase !== 'start' && phase !== 'end')) throw Error('Invalid move activity rider');
  if (phase === 'end') return passing(state, actor.id).map((c) => { if (c.id !== actor.id) return c; const { activityLeap: _, activityGrant: _grant, unprovokedIds: _ids, ...rest } = c; if (row.leap?.intoWater) return { ...rest, conditions: panacheAfterBravado(rest.conditions, 'success', c.id) }; return row.quickFooted ? { ...rest, conditions: rest.conditions.filter((k) => !(k.name === 'Quick Footed' && k.sourceId === row.id)) } : rest; });
  const drawn = Array.isArray(change.data.drawnIds) ? change.data.drawnIds.filter((id): id is string => typeof id === 'string') : [];
  return ridden(drawn.length && row.drawsReactions ? markShieldedAttrition(state, actor.id, drawn) : state, actor.id, row, change.data.move).map((c) => c.id !== actor.id ? c : { ...(row.every && g ? spendTimedAction(c, row.id, clockOf(g), row.every) : c), ...(row.recharges ? { spellstrikeSpent: false } : {}), ...(row.fires ? { weapons: c.weapons.map((w) => (w.id === firearmId && w.reload > 0 ? { ...w, loaded: false } : w)) } : {}) });
}
const hasRider = (row: MoveActivity) => !!(row.drawsReactions || row.leap || row.ghostly || row.recharges || row.fires || row.quickFooted || row.every || row.quietMove || lends(row));
type Saved = SequentialContinuation & { kind: 'move-activity-v1'; selection: MoveActivitySelection; route: string[]; move?: Move; hits?: number; misses?: number; takenOut?: string[]; rallyHit?: boolean; goringHitTargetId?: string };
type Ports = ReturnType<EffectRegistry<Combatant[]>['ports']>;
export function createMoveActivityHandler(g: GroundGeometry | undefined, mutate: MutationPort<Combatant[]>, movement: EffectHandler<Combatant[]>,
  lookup: (id: string) => ActionDefinition | undefined, ports: () => Ports): EffectHandler<Combatant[]> {
  const windows = g?.strike ? createStrikeWindows(g.strike) : undefined;
  const select = (i: EffectInvocation): MoveActivitySelection | undefined => {
    const c = i.action.context, f = c.facts['activity.moveActivity'] as Record<string, Json> | undefined, targetId = c.targetIds[0];
    if (!f || typeof f !== 'object' || Array.isArray(f) || typeof f.move !== 'string' || !Array.isArray(f.path) || f.path.some((k) => typeof k !== 'string')) return;
    if (f.at !== undefined && (!Number.isSafeInteger(f.at) || Number(f.at) < 0 || Number(f.at) >= f.path.length)) return;
    return { actorId: c.actorId, actionId: i.action.definition.id, move: f.move as MoveKind, path: f.path as string[], ...(Array.isArray(f.stops)&&f.stops.every((n) => Number.isSafeInteger(n))?{stops:f.stops as number[]}:{}), ...(typeof f.leapTo==='string'?{leapTo:f.leapTo}:{}), ...(f.at === undefined ? {} : { at: Number(f.at) }),
      ...(targetId && typeof f.weaponId === 'string' ? { strike: { targetId, weaponId: f.weaponId } } : {}),
      ...(targetId && typeof f.maneuver === 'string' ? { maneuver: { targetId, actionId: f.maneuver } } : {}), ...(typeof f.firearmId === 'string' ? { firearmId: f.firearmId } : {}), ...(typeof f.swapWithId === 'string' ? { swapWithId: f.swapWithId } : {}), ...(typeof f.pushTo === 'string' ? { pushTo: f.pushTo } : {}),
      ...(c.targetIds[1] && typeof f.secondWeaponId === 'string' ? { second: { targetId: c.targetIds[1], weaponId: f.secondWeaponId } } : {}) };
  };
  const issue = (state: readonly Combatant[], i: EffectInvocation): string | undefined => {
    const s = select(i), p = s ? planMoveActivity(state, s, g) : no('Choose where to move');
    return p.ok ? undefined : p.reason;
  };
  const steps = (s: MoveActivitySelection): string[] => {
    const row = moveActivity(s.actionId)!, moves = s.move === 'stay' ? [] : moveThenLeap(s.move) ? ['move', 'leap'] : s.at !== undefined && row.then.kind === 'maneuver' ? ['move', 'maneuver', 'move'] : parts(s).map(() => 'move');
    const strikes = row.then.kind === 'strike' ? ['strike', ...(row.then.twice === 'same' && s.strike || s.second ? ['again'] : [])] : [];
    return [...(row.enters ? ['stance'] : []), ...(row.raisesShield ? ['shield'] : []),
      ...(row.strikeFirst ? [...strikes, ...moves] : [...moves, ...(s.swapWithId ? [row.pushesAlly ? 'push' : 'swap'] : []),
        ...(row.then.kind === 'maneuver' ? s.maneuver ? [] : ['strike'] : row.then.kind === 'grapple-bite' ? ['maneuver', 'bite'] : row.then.kind === 'tackle' ? ['maneuver'] : row.then.kind === 'hide' ? ['hide'] : strikes)]),
      ...(row.stands ? ['stand'] : [])];
  };
  const actionOf = (s: MoveActivitySelection, step: string, nth: number) => step === 'strike' || step === 'again' || step === 'bite' ? STRIKE : step === 'swap' ? SWAP : step === 'push' ? 'activity.move-push' : step === 'stance' ? 'activity.shift-stance' : step === 'stand' ? STAND : step === 'shield' ? RAISE_SHIELD : step === 'hide' ? HIDE
    : step === 'maneuver' ? s.maneuver?.actionId ?? GRAPPLE : step === 'leap' ? 'basic:' + secondMove(s.move)! : s.move === 'leap' ? 'basic:leap' : s.move === 'long-jump' ? LONG_JUMP : 'basic:' + (parts(s)[nth]?.mode ?? firstMove(s.move));
  /** Which of the route's moves this step is. */
  const nthMove = (s: MoveActivitySelection, index: number) => steps(s).slice(0, index).filter((step) => step === 'move').length;
  const program = (s: MoveActivitySelection) => ({ id: s.actionId, mapTiming: 'sequential' as const, steps: steps(s).map((step, index) => ({ actionId: actionOf(s, step, nthMove(s, index)), optional: true })) });
  function run(state: readonly Combatant[], i: EffectInvocation, saved: Saved, random: RandomSource, response?: ReactionDecision): EventResolution {
    const parent = i.action.context.instance, s = select(i), row = s && moveActivity(s.actionId);
    if (!parent || !s || !row || !g?.strike || !windows || saved.activity.instanceId !== parent.id || json(s) !== json(saved.selection) || json(saved.activity.plan) !== json(program(s))) throw Error('Invalid move activity continuation');
    const source = i.action.definition.source, effects = ports();
    const child = (id: string, actionId: string, facts: Record<string, Json>, targetIds: string[] = []) => {
      const c = activityChildInvocation(parent, id, lookup(actionId)!, facts);
      return { ...c, action: { ...c.action, context: { ...c.action.context, targetIds } } };
    };
    const jumpTo = point(s.path.at(-1)!);
    const invocation = (id: string, index: number) => steps(s)[index] === 'hide' ? child(id, HIDE, {}) : steps(s)[index] === 'maneuver' ? child(id, s.maneuver!.actionId, { 'athletics.assured': false }, [s.maneuver!.targetId])
      : s.move === 'long-jump' ? child(id, LONG_JUMP, { 'jump.x': jumpTo.x, 'jump.y': jumpTo.y })
      : child(id, actionOf(s, steps(s)[index], nthMove(s, index)), { ...movementChildFacts(saved.move!), ...(saved.move!.passedEnemyId ? { 'movement.passedEnemyId': saved.move!.passedEnemyId } : {}) });
    /** One Athletics check against the Fortitude DC of each foe on the route. */
    const barrel = (working: readonly Combatant[]): { changes: StateChange[]; events: RuleEvent[] } => {
      const actor = working.find((c) => c.id === s.actorId)!, foes = barreledFoes(working, actor, s.path);
      if (s.move !== 'barrel' || !foes.length) return { changes: [], events: [] };
      const natural = dieRollerFromRandom(random)(20), passed: string[] = [], events: RuleEvent[] = [];
      let stop = s.path.length;
      for (const foe of foes) {
        const dc = 10 + getEffectiveSave(foe, 'fortitude'), total = natural + resolveTargetedCombatSkillCheck(actor, 'athletics', foe, 'barreling-charge', []).total;
        const degree = ownedSkillDegree(actor, 'athletics', 'barreling-charge', evaluateCheckDegree(natural, total, dc), undefined, foe);
        events.push({ id: `${parent.id}:barrel:${foe.id}`, type: 'check.after', transactionId: parent.rootId, actorId: actor.id, actionId: parent.actionId, targetIds: [foe.id], instance: parent,
          data: { kind: 'class-feat', label: row.name, detail: `Athletics ${total} vs Fortitude DC ${dc} (${foe.name})`, degree } });
        if (degree === 'success' || degree === 'criticalSuccess') { passed.push(foe.id); continue; }
        stop = s.path.findIndex((key, n) => n > 0 && footprintsOverlap({ ...actor, ...point(key) }, foe));
        break;
      }
      // You stop before the space you failed to enter, in the last square you may stand in.
      while (stop > 1 && !canShareFootprint({ ...actor, ...point(s.path[stop - 1]) }, working)) stop--;
      saved.route = s.path.slice(0, stop);
      return { changes: [{ id: parent.id + ':barrel', type: BARREL_CHANGE, entityId: actor.id, source, data: { throughIds: passed } }], events };
    };
    /** One Acrobatics check against the Reflex DC of each foe whose reach you start in or enter. */
    const vex = (working: readonly Combatant[]): { changes: StateChange[]; events: RuleEvent[] } => {
      const actor = working.find((c) => c.id === s.actorId)!, met = new Map<string, number>();
      if (s.move !== 'vexing') return { changes: [], events: [] };
      s.path.forEach((key, n) => { for (const f of reaching(working, { ...actor, ...point(key) })) if (!met.has(f.id)) met.set(f.id, n); });
      if (!met.size) return { changes: [], events: [] };
      const natural = dieRollerFromRandom(random)(20), unprovokedIds: string[] = [], offGuardIds: string[] = [], events: RuleEvent[] = [], rank: DegreeOfSuccess[] = ['criticalFailure', 'failure', 'success', 'criticalSuccess'];
      let best = 0;
      for (const [id, n] of met) {
        const foe = working.find((c) => c.id === id)!, dc = 10 + getEffectiveSave(foe, 'reflex');
        const total = natural + resolveTargetedCombatSkillCheck(actor, 'acrobatics', foe, 'vexing-tumble', [{ source: 'guidance', type: 'status', value: skillGuidanceBonus(actor.conditions) }, { source: 'stylish', type: 'circumstance', value: hasPanache(actor) ? stylishCombatantBonus(actor, stylishBonus) : 0 }]).total;
        const degree = ownedSkillDegree(actor, 'acrobatics', 'vexing-tumble', evaluateCheckDegree(natural, total, dc), undefined, foe);
        best = Math.max(best, rank.indexOf(degree));
        events.push({ id: `${parent.id}:vex:${foe.id}`, type: 'check.after', transactionId: parent.rootId, actorId: actor.id, actionId: parent.actionId, targetIds: [foe.id], instance: parent,
          data: { kind: 'class-feat', label: row.name, detail: `Acrobatics ${total} vs Reflex DC ${dc} (${foe.name})`, degree } });
        if (degree === 'success' || degree === 'criticalSuccess') unprovokedIds.push(id);
        if (degree === 'criticalSuccess') offGuardIds.push(id);
        if (degree === 'criticalFailure') {
          let stop = n + 1;
          while (stop > 1 && !canShareFootprint({ ...actor, ...point(s.path[stop - 1]) }, working)) stop--;
          saved.route = s.path.slice(0, stop);
          break;
        }
      }
      return { changes: [{ id: parent.id + ':rider-vex', type: MOVE_RIDER, entityId: s.actorId, source, data: { actionId: row.id, phase: 'vex', unprovokedIds, offGuardIds, degree: rank[best] } }], events };
    };
    const simple = (phase: string, data: Record<string, Json> = {}): EventResolution => ({ status: 'continue', changes: [{ id: parent.id + ':rider-' + phase, type: MOVE_RIDER, entityId: s.actorId, source, data: { actionId: row.id, phase, ...data } }], events: [], trace: [] });
    const rider = (phase: 'start' | 'end'): StateChange => ({ id: parent.id + ':rider-' + phase, type: MOVE_RIDER, entityId: s.actorId, source, data: { actionId: row.id, phase, ...(row.quietMove ? { move: s.move } : {}), ...(s.firearmId ? { firearmId: s.firearmId } : {}), ...(row.drawsReactions && phase === 'start' ? { drawnIds: couldReact(state, s, g) } : {}) } });
    const markRally = (working: readonly Combatant[], res: EventResolution): EventResolution => {
      for (const c of res.changes ?? []) if (c.type === 'strike.check' && c.entityId === s.actorId) { if (c.data.hit === true) saved.hits = (saved.hits ?? 0) + 1; else saved.misses = (saved.misses ?? 0) + 1; }
      const dmgEvent = res.events?.find((e) => e.type === 'damage.after' && e.actorId === s.actorId && typeof e.data.amount === 'number' && e.data.amount > 0 && e.targetIds.some((tid) => working.find((c) => c.id === tid)?.side === 'enemy'));
      if (row.rallyTempHp && dmgEvent) saved.rallyHit = true;
      if (row.goringBleed && dmgEvent && s.strike && s.path.length >= 2) {
        const a = working.find((c) => c.id === s.actorId);
        if (a && creatureDistanceFt({ ...a, ...point(s.path[0]) }, { ...a, ...point(s.path.at(-1)!) }) >= 20) {
          saved.goringHitTargetId = s.strike.targetId;
        }
      }
      return res;
    };
    return runSequentialActivity<Combatant[], Saved>(state as Combatant[], saved, {
      mutate,
      initialize(working) {
        const rolled = s.move === 'vexing' ? vex(working) : barrel(working);
        return { changes: [...(row.traits.includes('flourish') ? [{ id: parent.id + ':flourish', entityId: s.actorId, type: 'strike.flourish', source, data: {} }] : []), ...(hasRider(row) ? [rider('start')] : []), ...rolled.changes], events: rolled.events };
      },
      prepare(working, _saved, index) {
        const step = steps(s)[index];
        if (step === 'strike') return !s.strike || strikeIssue(working, s, row, g) ? 'skip' : 'ready';
        if (step === 'again') return strikeIssue(working, { ...s, strike: s.second ?? s.strike }, row, g) ? 'skip' : 'ready';
        if (step === 'stance') return 'ready';
        if (step === 'stand') { const a = working.find((c) => c.id === s.actorId); return a && hasCondition(a, 'Prone') && !a.defeated && !combatActionRestrictions(a, { id: 'stand', traits: ['move'] }).length ? 'ready' : 'skip'; }
        if (step === 'push') return pushAlly(working, s, g) ? 'ready' : 'skip';
        if (step === 'shield') { const a = working.find((c) => c.id === s.actorId); return !a || needIssue(a, row) || hasCondition(a, 'Shield Raised') || combatActionRestrictions(a, { id: 'raise-shield', traits: [] }).length ? 'skip' : 'ready'; }
        if (step === 'swap') return tradePlaces(working, s, g) ? 'ready' : 'interrupt';
        if (step === 'bite') {
          const a = working.find((c) => c.id === s.actorId), t = working.find((c) => c.id === s.maneuver?.targetId), bite = jaws(a);
          return a && t && bite && !a.finisherUsed && holds(a, t) && !t.defeated && !strikePilotIssues(working, a.id, t.id, bite.id, g.strike!, 'subordinate', 0, false, STRIKE, true).length ? 'ready' : 'skip';
        }
        if (step === 'hide') return effects.effectSupport!(working, invocation(json([parent.id, index]), index).action).length ? 'skip' : 'ready';
        if (step === 'maneuver' && !s.maneuver) return 'skip';
        if (step === 'maneuver' && row.then.kind === 'tackle' && row.then.passed) { const a = working.find((c) => c.id === s.actorId); if (!a || tileKey(a.x, a.y) !== s.path.at(-1)) return 'skip'; }
        if (step === 'maneuver') return maneuverIssue(working,s)||effects.effectSupport!(working, invocation(json([parent.id, index]), index).action).length ? 'skip' : 'ready';
        if(step==='leap'){
          if(!s.leapTo)return 'skip';
          const a=working.find(c=>c.id===s.actorId),to=point(s.leapTo);
          if(!a||tileKey(a.x,a.y)!==s.path.at(-1))return 'interrupt';
          const move=planGroundMovement(working,s.actorId,secondMove(s.move)!,to.x,to.y,g);
          if(move.route!=='resolver')return 'interrupt';
          saved.move=move;return 'ready';
        }
        if (s.move === 'long-jump') return 'ready';
        const planned = moveThenLeap(s.move) ? { mode: firstMove(s.move), path: s.path } : s.move === 'barrel' || s.move === 'vexing' ? { mode: firstMove(s.move), path: saved.route } : parts(s)[nthMove(s, index)];
        if (!planned || planned.path.length < 2) return 'skip';
        const part = planned.path, to = point(part.at(-1)!), actor = working.find((c) => c.id === s.actorId);
        if (!actor || tileKey(actor.x, actor.y) !== part[0]) return 'interrupt';
        const move = s.move === 'leap' ? planGroundMovement(working, s.actorId, 'leap', to.x, to.y, g, undefined, false, false, 5, !!row.unprovoked) : stridePlan(working, s, part, g, planned.mode);
        if (move.route !== 'resolver') return 'interrupt';
        saved.move = move;
        return 'ready';
      },
      begin(working, _saved, index, id, rng) {
        const step = steps(s)[index];
        if (step === 'swap') return { status: 'continue', changes: [{ id: parent.id + ':rider-swap', type: MOVE_RIDER, entityId: s.actorId, source, data: { actionId: row.id, phase: 'swap', swapWithId: s.swapWithId! } }], events: [], trace: [] };
        if (step === 'stance' || step === 'stand' || step === 'shield') return simple(step);
        if (step === 'push') {
          const before = reaching(working, working.find((c) => c.id === s.swapWithId)!).map((f) => f.id), after = pushAlly(working, s, g)!;
          const still = reaching(after, after.find((c) => c.id === s.swapWithId)!).map((f) => f.id);
          saved.takenOut = s.pushTo === undefined ? [] : before.filter((f) => !still.includes(f));
          return simple('push', { swapWithId: s.swapWithId!, ...(s.pushTo ? { pushTo: s.pushTo } : {}) });
        }
        if (step === 'strike' || step === 'again' || step === 'bite') {
          const aim = step === 'again' ? s.second ?? s.strike! : s.strike!;
          const instance: ActionInstance = { id, rootId: parent.rootId, parentId: parent.id, actorId: s.actorId, actionId: STRIKE, mode: 'subordinate' };
          return markRally(working, windows.begin(working, i.action, { instance, ...(step === 'bite' ? { targetId: s.maneuver!.targetId, weaponId: jaws(working.find((c) => c.id === s.actorId))!.id } : aim), activity: { ...(row.stands ? { ignoresProne: true as const } : {}), ...(step === 'strike' && saved.takenOut?.includes(aim.targetId) ? { attackModifiers: [{ source: row.name, type: 'circumstance' as const, value: 2 }] } : {}), map: working.find((c) => c.id === s.actorId)!.attacksThisTurn, deferMap: false, penalty: 0, collectDamage: false } }, rng));
        }
        return step === 'maneuver' || step === 'hide' || s.move === 'long-jump' ? effects.resolvePhased!(working, invocation(id, index).action, rng) : movement.begin(working, invocation(id, index), rng);
      },
      resume(working, _saved, index, id, continuation, decision, rng) {
        const step = steps(s)[index];
        if (step === 'strike' || step === 'again' || step === 'bite') return markRally(working, windows.resume(working, i.action, continuation, decision, rng));
        return step === 'maneuver' || step === 'hide' || s.move === 'long-jump' ? effects.resumeResolution!(working, invocation(id, index).action, continuation, decision, rng)
          : movement.resume!(working, invocation(id, index), continuation, decision, rng);
      },
      finished() { delete saved.move; },
      finalize(working) {
        const out: StateChange[] = [];
        if (row.rallyTempHp && saved.rallyHit) {
          const cha = working.find((c) => c.id === s.actorId)?.playerAttributes?.cha ?? 0;
          if (cha > 0) out.push({ id: parent.id + ':rider-rally', type: MOVE_RIDER, entityId: s.actorId, source, data: { actionId: row.id, phase: 'rally', amount: cha } });
        }
        if (row.goringBleed && saved.goringHitTargetId) {
          out.push({ id: parent.id + ':rider-bleed', type: MOVE_RIDER, entityId: s.actorId, source, data: { actionId: row.id, phase: 'bleed', targetId: saved.goringHitTargetId } });
        }
        const me = working.find((c) => c.id === s.actorId);
        if (row.rewinds && me && !me.defeated && s.path.length) { const from = point(s.path[0]); out.push(...simple('rewind', { x: from.x, y: from.y }).changes ?? []); }
        if (row.fallsIfMissed && saved.misses && !saved.hits && me && !me.defeated) out.push(...simple('fall').changes ?? []);
        if (row.releases && s.strike && working.some((t) => t.id === s.strike!.targetId && me && holds(me, t))) out.push(...simple('release', { targetId: s.strike.targetId }).changes ?? []);
        if (row.leap || row.ghostly || row.quickFooted || lends(row) || me?.unprovokedIds) out.push(rider('end'));
        else if (working.some((c) => c.id === s.actorId && c.barrelsThroughIds)) out.push({ id: parent.id + ':barrel-end', type: BARREL_CHANGE, entityId: s.actorId, source, data: { throughIds: [] } });
        return out.length ? { changes: out } : {};
      },
    }, random, response);
  }
  return { type: MOVE_ACTIVITY,
    validate: (state, i) => { const reason = issue(state, i); return reason ? [{ code: 'move-activity-unavailable', ruleId: i.action.definition.id, message: reason, source: i.action.definition.source }] : []; },
    begin(state, i, random) {
      const reason = issue(state, i), s = select(i);
      if (reason || !s) throw Error(reason ?? 'Move activity unavailable');
      return run(state, i, { kind: 'move-activity-v1', activity: createActivity(program(s), i.action.context.instance!.id), selection: s, route: s.path }, random);
    },
    resume(state, i, value, decision, random) {
      const saved = structuredClone(value) as unknown as Saved;
      if (saved?.kind !== 'move-activity-v1') throw Error('Invalid move activity continuation');
      return run(state, i, saved, random, decision);
    } };
}
