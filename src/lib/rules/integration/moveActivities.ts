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
import { dieRollerFromRandom, evaluateCheckDegree } from '../resolution/checks';
import { acquiredClassFeat } from '../../playerClassFeatOwnership';
import { weaponReady } from '../../playerEquipmentRules';
import { ownsPublishedFeat } from '../imports/ownedRuleAdmission';
import { EXPLOSIVE_LEAP, UNSTABLE_EFFECT } from './inventorInnovation';
import { unstableBinding } from './inventorUnstable';
import { cannotAct } from '../combat/conditionState';
import { canShareFootprint, creatureDistanceFt, footprintsOverlap, tileKey } from '../combat/gridGeometry';
import { computeReachableCells, movementAllowanceFt } from '../combat/reachability';
import { jumpCells } from '../combat/jumping';
import { getEffectiveSave, resolveTargetedCombatSkillCheck } from '../combat/statistics';
import { ownedSkillDegree } from '../imports/ownedCheckRules';
import { activityChildInvocation, movementChildFacts } from './activityChild';
import { STRIKE, strikePilotIssues } from './atomicStrike';
import { combatActionRestrictions } from './combatConditionProjection';
import { planGroundMovement, projectGroundMove, type GroundGeometry, type GroundPlan } from './groundMovement';
import { blockingMovementEnemies } from './specialMovementChecks';
import { runSequentialActivity, type SequentialContinuation } from './sequentialActivity';
import { LONG_JUMP, runUpJumpCells } from './runUpJump';
import { DIRTY_TRICK, ownsDirtyTrick } from './socialSkillActions';
import { createStrikeWindows } from './strikeWindows';
import { projectAdjacentSwap } from './delegatedTacticMovement';
import { checkCreatureLine } from '../combat/visibility';
import { grantCombatTemporaryHp } from './combatTemporaryHp';
import { settleCombatConditionGrants } from './combatConditionGrants';
import { isLiving } from '../../spellEffects';
import { stanceStrikeProblem } from '../../earlyClassFeatures';

/** Class feats that are one move plus one attack, as data. The move, the
 * Strike and the skill action are the ordinary registered ones; a row only
 * says how you move and what may follow. */
export type MoveKind = 'stride' | 'half-stride' | 'step' | 'barrel' | 'leap' | 'long-jump' | 'stride-leap' | 'climb-leap' | 'swim-leap' | 'fly-leap';
export const moveThenLeap=(kind:MoveKind)=>kind.endsWith('-leap');
const firstMove=(kind:MoveKind):'step'|'stride'|'climb'|'swim'|'fly'=>kind==='climb-leap'?'climb':kind==='swim-leap'?'swim':kind==='fly-leap'?'fly':kind==='step'?'step':'stride';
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
  cost: 1 | 2;
  traits: readonly string[];
  moves: readonly { kind: MoveKind; label: string }[];
  /** What follows. A maneuver happens at any one square of the move. */
  then: { kind: 'strike'; unarmed?: true; adjacent?: true; melee?: true; horns?: true } | { kind: 'maneuver' } | { kind: 'nothing' }
    /** Where the move ends: a Grapple of a living creature and, if it holds, a jaws Strike. */
    | { kind: 'grapple-bite' }
    /** Where the move ends: a Grapple or Shove (Running Tackle). */
    | { kind: 'tackle'; maneuvers?: readonly string[]; adjacent?: true };
  trainedAthletics?: true;
  /** You must end next to an ally, and trade places before what follows. */
  swaps?: true;
  /** The jump covers a set distance, or more than usual. */
  leap?: { setFt?: number; bonusFt?: number };
  /** No reactions to the move, and foes' spaces don't stop it. */
  ghostly?: true;
  /** No reactions to the move. */
  unprovoked?: true;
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
  text: string;
}
export const MOVE_ACTIVITY = 'activity.move-attack';
export const MOVE_ACTIVITIES: readonly MoveActivity[] = [
  { id: 'feats:wB1ONG2uO7RnD1iC', name: 'Flying Kick', classes: ['monk'], level: 4, cost: 2, traits: [],
    moves: [{ kind: 'leap', label: 'Leap' }, { kind: 'long-jump', label: 'Long Jump' }], then: { kind: 'strike', unarmed: true, adjacent: true },
    text: 'Leap or Long Jump, then you may Strike an adjacent foe with an unarmed attack.' },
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
  { id: 'feats:df4cBV3qZn3qNUmP', name: 'Rallying Charge (Marshal)', classes: [], level: 6, cost: 2, traits: ['archetype', 'visual'],
    moves: [{ kind: 'stride', label: 'Stride' }], then: { kind: 'strike', melee: true }, rallyTempHp: true,
    text: 'Stride and make a melee Strike. If it damages an enemy, allies within 60 feet who saw you hit gain temporary HP equal to your Charisma modifier until the start of your next turn.' },
  { id: 'feats:zEvU1ZlqSsXNPghw', name: 'Flying Tackle', classes: ['guardian'], level: 4, cost: 2, traits: ['flourish'], trainedAthletics: true,
    moves: [{ kind: 'stride-leap', label: 'Stride then Leap' }, {kind:'climb-leap',label:'Climb then Leap'}, {kind:'swim-leap',label:'Swim then Leap'}, {kind:'fly-leap',label:'Fly then Leap'}, { kind: 'long-jump', label: 'Long Jump' }], then: { kind: 'tackle', maneuvers: ['basic:trip'], adjacent: true },
    text: 'Stride then Leap, or Long Jump, then optionally Trip an adjacent foe. A successful Trip becomes a critical success.' },
  { id: 'feats:A981119DMdqE9Pg1', name: 'Running Tackle', classes: [], level: 8, cost: 2, traits: ['archetype'],
    moves: [{ kind: 'stride', label: 'Stride' }, { kind: 'long-jump', label: 'Long Jump' }], then: { kind: 'tackle' },
    text: 'Stride or Long Jump, then attempt to Grapple or Shove a creature in reach.' },
  { id: 'feats:gx9QawjDOZSfSBlN', name: 'Goring Charge', classes: [], level: 9, cost: 2, traits: ['minotaur'],
    moves: [{ kind: 'stride', label: 'Stride' }], then: { kind: 'strike', melee: true, horns: true }, goringBleed: true,
    text: 'Stride and make a horns Strike. If you moved at least 20 feet from your starting position, the horns Strike also deals 1d6 persistent bleed damage.' },
];
export const moveActivity = (id: string) => MOVE_ACTIVITIES.find((a) => a.id === id);
export const ownsMoveActivity = (a: Combatant, row: MoveActivity) => row.trainedAthletics ? ownsNonCoreMartialFeat(a,'flyingTackle') : row.classes.length === 0 ? ownsPublishedFeat(a, row.feat ?? row.id, ['Class', 'Archetype', 'Ancestry']) : row.classes.some((c) => acquiredClassFeat(a, c, (row.featName ?? row.name).toLowerCase(), row.level));
export const moveActivityDefinitions: readonly ActionDefinition[] = MOVE_ACTIVITIES.map((row) => ({
  id: row.id, source: { id: row.feat ?? row.id, kind: 'feat', name: row.featName ?? row.name }, automation: 'automated', traits: { action: row.traits.map((id) => ({ id })) },
  costs: [{ id: row.id + ':cost', resource: 'actions', amount: row.cost }], target: { min: 0, max: 1, kind: 'creature' },
  effects: [{ id: row.id + ':resolve', type: MOVE_ACTIVITY, data: {} }, ...(row.traits.includes('unstable') ? [{ id: row.id + ':unstable', type: UNSTABLE_EFFECT, data: {} }] : [])],
}));

type Point = { x: number; y: number };
export type MoveActivitySelection = {
  actorId: string; actionId: string; move: MoveKind; path: string[];
  /** Landing after a separate initial movement. */
  leapTo?: string;
  /** Index in the path where a maneuver happens. */
  at?: number;
  strike?: { targetId: string; weaponId: string };
  maneuver?: { targetId: string; actionId: string };
  /** The firearm that goes off. */
  firearmId?: string;
  /** The ally you trade places with. */
  swapWithId?: string;
};
type Move = Extract<GroundPlan, { route: 'resolver' }>;
type Plan = { ok: false; reason: string } | { ok: true; moves: (Move | undefined)[]; projected: Combatant[] };
const point = (key: string): Point => { const [x, y] = key.split(',').map(Number); return { x, y }; };
const no = (reason: string) => ({ ok: false as const, reason });
const json = (x: unknown) => JSON.stringify(x);
const GRAPPLE = 'basic:grapple';
const SWAP = 'activity.move-swap';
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
const ridden = (state: readonly Combatant[], actorId: string, row: MoveActivity): Combatant[] => state.map((c) => c.id !== actorId ? c : { ...c, ...(row.leap ? { activityLeap: row.leap } : {}), ...(row.ghostly ? { barrelsThroughIds: state.filter((o) => o.side !== c.side && !o.defeated).map((o) => o.id) } : {}) });
/** Loaded firearms in hand. */
export const activityFirearms = (a: Combatant) => a.weapons.filter((w) => w.isRanged && w.group === 'firearm' && w.loaded !== false && weaponReady(a, w));
/** Routes the player may choose from: never through a foe unless there is no
 * other way or the player picks that route. */
export function moveActivityRoutes(from: readonly Combatant[], actorId: string, kind: MoveKind, g: GroundGeometry, row?: MoveActivity): { path: readonly string[]; foes: Combatant[] }[] {
  const state = row ? ridden(from, actorId, row) : from;
  const actor = state.find((c) => c.id === actorId);
  if (!actor) return [];
  const now = g.strike?.nowSeconds ?? g.nowSeconds;
  if(!canUseActivityMovement(actor,kind,now))return [];
  if(moveThenLeap(kind)&&kind!=='stride-leap'){
   const mode=firstMove(kind);
   const cells=mode==='fly'?reviewedHorizontalFlightCells(actor,g.encounter,g.tileMap,state,undefined,now):computeReachableCells(actor,g.encounter,g.tileMap,[...state],mode,undefined,false,undefined,5,now);
   return [...cells.values()].filter(c=>c.path.length>1).flatMap(c=>{const to=point(c.path.at(-1)!);return planGroundMovement(state,actorId,mode,to.x,to.y,g,c.path).route==='resolver'?[{path:c.path,foes:[]}]:[];});
  }
  if (kind === 'leap') return [...jumpCells(actor, 'leap', g.encounter, g.tileMap, state, false, now).values()].map((c) => ({ path: c.path, foes: [] }));
  if (kind === 'long-jump') return [...runUpJumpCells(actor, g.encounter, g.tileMap, state).values()].map((c) => ({ path: c.path, foes: [] }));
  if (kind === 'step') return [...computeReachableCells(actor, g.encounter, g.tileMap, [...state], 'step', undefined, false, undefined, 5, now).values()].filter((c) => c.path.length > 1).map((c) => ({ path: c.path, foes: [] }));
  const max = kind === 'half-stride' ? movementAllowanceFt(actor, state, 'stride', undefined, 5, now) / 2 : Infinity;
  const open = [...computeReachableCells(actor, g.encounter, g.tileMap, [...state], 'stride', undefined, false, undefined, 5, now).values()].filter((c) => c.cost <= max);
  const routes: { path: readonly string[]; foes: Combatant[] }[] = open.map((c) => ({ path: c.path, foes: [] }));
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
  if (row.then.melee && w.isRanged) return `${row.name} is a melee Strike`;
  if (row.then.horns && (w.isRanged || !/\bhorns?\b/i.test(w.name))) return `${row.name} uses your horns Strike`;
  if (row.then.unarmed && (w.isRanged || !w.traits.some((x) => x.trim().toLowerCase() === 'unarmed'))) return `${row.name} uses an unarmed attack`;
  if (row.then.adjacent && creatureDistanceFt(a, t) > 5) return 'You must land adjacent to the foe';
  return strikePilotIssues(state, a.id, t.id, w.id, g.strike, 'subordinate', 0, false, STRIKE, true).join('; ') || undefined;
}
export function moveActivityLeapRoutes(state:readonly Combatant[],s:MoveActivitySelection,g:GroundGeometry){
 if(!moveThenLeap(s.move)||s.path.length<2)return [];
 const first=stridePlan(state,s,s.path,g);
 if(first.route!=='resolver')return [];
 const projected=projectGroundMove(state,s.actorId,first,g),a=projected.find(c=>c.id===s.actorId);
 return a?[...jumpCells(a,'leap',g.encounter,g.tileMap,projected,false,g.strike?.nowSeconds??g.nowSeconds).values()].map(c=>c.path.at(-1)!):[];
}
const tackleManeuvers = (row:MoveActivity) => row.then.kind==='tackle'?(row.then.maneuvers??[GRAPPLE,'basic:shove']):[];
export function endManeuverTargets(state:readonly Combatant[],s:MoveActivitySelection,g:GroundGeometry,actionId:string){
 const plan=planMoveActivity(state,{...s,maneuver:undefined,at:undefined},g),row=moveActivity(s.actionId);
 if(!plan.ok||!row||!tackleManeuvers(row).includes(actionId))return [];
 return plan.projected.filter(t=>!maneuverIssue(plan.projected,{...s,maneuver:{targetId:t.id,actionId}}));
}
const jumping = (kind: MoveKind) => kind === 'leap' || kind === 'long-jump';
/** The two halves of a route broken for a maneuver; undefined where you do not move. */
function halves(s: MoveActivitySelection): (string[] | undefined)[] {
  if (s.at === undefined) return [s.path];
  return [s.path.slice(0, s.at + 1), s.path.slice(s.at)].map((p) => (p.length > 1 ? p : undefined));
}
const stridePlan = (state: readonly Combatant[], s: MoveActivitySelection, path: readonly string[], g: GroundGeometry): GroundPlan => {
  const to = point(path.at(-1)!);
  return planGroundMovement(state, s.actorId, firstMove(s.move), to.x, to.y, g, path, false, false, 5, !!moveActivity(s.actionId)?.ghostly);
};
export function planMoveActivity(state: readonly Combatant[], s: MoveActivitySelection, g?: GroundGeometry): Plan {
  const row = moveActivity(s.actionId), actor = state.find((c) => c.id === s.actorId);
  if (!row || !actor || actor.side !== 'pc' || !ownsMoveActivity(actor, row)) return no('Feat required');
  if (!g?.strike || g.strike.turnOwnerId !== actor.id || cannotAct(actor)) return no('Requires your turn');
  if (row.trainedAthletics && (actor.skillRanks?.athletics??0)<1) return no('Requires trained Athletics');
  if (row.traits.includes('flourish') && actor.flourishUsed) return no('Flourish already used this turn');
  if (row.traits.includes('press') && actor.attacksThisTurn < 1) return no('You need an earlier attack this turn');
  if (!row.moves.some((m) => m.kind === s.move) || s.path.length < 2 || s.path[0] !== tileKey(actor.x, actor.y)) return no('Choose where to move');
  if (moveThenLeap(s.move) ? !s.leapTo||!moveActivityLeapRoutes(state,s,g).includes(s.leapTo) : s.leapTo!==undefined) return no('Choose a legal Leap landing');
  if (row.fires ? !activityFirearms(actor).some((w) => w.id === s.firearmId) : s.firearmId !== undefined) return no('You need a loaded firearm');
  if (row.traits.includes('unstable') && !unstableBinding(state, actor, g.strike.turnOwnerId)) return no('Your innovation is not working');
  if (row.then.kind === 'nothing' ? s.strike || s.maneuver || s.at !== undefined
    : row.then.kind === 'strike' ? s.maneuver || s.at !== undefined
    : row.then.kind === 'grapple-bite' ? s.strike || !s.maneuver !== (s.at === undefined) || s.maneuver && (s.at !== s.path.length - 1 || s.maneuver.actionId !== GRAPPLE)
    : row.then.kind === 'tackle' ? s.strike || !s.maneuver !== (s.at === undefined) || s.maneuver && (s.at !== s.path.length - 1 || !tackleManeuvers(row).includes(s.maneuver.actionId))
    : s.strike || !s.maneuver !== (s.at === undefined)) return no('Invalid follow-up');
  const route = moveActivityRoutes(state, actor.id, s.move, g, row).find((r) => json(r.path) === json(s.path));
  if (!route) return no('That route is not reachable');
  let projected = row.ghostly || row.leap ? ridden(state, actor.id, row) : passing(state, actor.id, route.foes.map((c) => c.id));
  const moves: (Move | undefined)[] = [];
  if(moveThenLeap(s.move)){
    const first=stridePlan(projected,s,s.path,g);
    if(first.route!=='resolver')return no(first.reason);
    projected=projectGroundMove(projected,actor.id,first,g);moves.push(first);
    const to=point(s.leapTo!);
    const second=planGroundMovement(projected,actor.id,'leap',to.x,to.y,g);
    if(second.route!=='resolver')return no(second.reason);
    projected=projectGroundMove(projected,actor.id,second,g);moves.push(second);
    if(s.maneuver){const issue=maneuverIssue(projected,s);if(issue)return no(issue);}
  } else if (s.move === 'long-jump') {
    const to = point(s.path.at(-1)!);
    projected = projected.map((c) => (c.id === actor.id ? { ...c, ...to } : c));
    moves.push(undefined);
    if (s.maneuver) {
      const issue = maneuverIssue(projected, s);
      if (issue) return no(issue);
    }
  } else for (const part of halves(s)) {
    const to = part && point(part.at(-1)!);
    const move = !part ? undefined : s.move === 'leap' ? planGroundMovement(projected, actor.id, 'leap', to!.x, to!.y, g, undefined, false, false, 5, !!row.unprovoked) : stridePlan(projected, s, part, g);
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
  if (!row.swaps !== (s.swapWithId === undefined)) return no(row.swaps ? 'Choose the ally you trade places with' : 'Invalid follow-up');
  if (s.swapWithId !== undefined) {
    const swapped = tradePlaces(projected, s, g);
    if (!swapped) return no('You must end next to an ally you can trade places with');
    projected = swapped;
  }
  // With a check still to roll, the end of the Stride is not known: the Strike is tested again there.
  const issue = s.strike && !route.foes.length ? strikeIssue(row.strikeFirst ? state : projected, s, row, g) : undefined;
  return issue ? no(issue) : { ok: true, moves, projected };
}
function tradePlaces(state: readonly Combatant[], s: MoveActivitySelection, g: GroundGeometry): Combatant[] | undefined {
  const actor = state.find((c) => c.id === s.actorId), ally = state.find((c) => c.id === s.swapWithId);
  if (!actor || !ally || !g.strike || ally.side !== actor.side || ally.defeated || ally.id === actor.id || creatureDistanceFt(actor, ally) > 5) return undefined;
  return projectAdjacentSwap(state, actor.id, ally.id, g.strike) ?? undefined;
}
function maneuverIssue(state: readonly Combatant[], s: MoveActivitySelection): string | undefined {
  const a = state.find((c) => c.id === s.actorId), t = state.find((c) => c.id === s.maneuver?.targetId), row = moveActivity(s.actionId);
  if (!a || !t || t.side === a.side || t.defeated) return 'Choose an opponent';
  if (row?.then.kind === 'tackle') {
    if (!tackleManeuvers(row).includes(s.maneuver!.actionId)) return 'Choose an allowed maneuver';
    if(row.then.adjacent&&creatureDistanceFt(a,t)>5)return 'You must land adjacent to the foe';
    return a.finisherUsed || combatActionRestrictions(a, { id: s.maneuver!.actionId, traits: ['attack'] }).length ? 'You cannot make that attack now' : undefined;
  }
  if (s.maneuver!.actionId === GRAPPLE) {
    const bite = jaws(a);
    if (!bite) return 'You need a jaws attack';
    if (!isLiving(t)) return 'The creature must be living';
    if (!withinCreatureReach(a, t, bite.reachFt ?? 5)) return 'The creature is out of reach';
    return a.finisherUsed || combatActionRestrictions(a, { id: 'grapple', traits: ['attack'] }).length ? 'You cannot make that attack now' : undefined;
  }
  if (!MANEUVERS.some((m) => m.actionId === s.maneuver!.actionId) || s.maneuver!.actionId === DIRTY_TRICK && !ownsDirtyTrick(a)) return 'Choose Trip, or Dirty Trick if you have it';
  if (a.finisherUsed || combatActionRestrictions(a, { id: s.maneuver!.actionId, traits: ['attack'] }).length) return 'You cannot make that attack now';
  return undefined;
}
/** Every Strike the player could make from the end of this route (or start for strikeFirst). */
export function moveActivityStrikes(state: readonly Combatant[], s: MoveActivitySelection, g: GroundGeometry) {
  const row = moveActivity(s.actionId), plan = planMoveActivity(state, { ...s, strike: undefined }, g);
  if (!row || !plan.ok || row.then.kind !== 'strike') return [];
  const strikeState = row.strikeFirst ? state : plan.projected;
  const actor = strikeState.find((c) => c.id === s.actorId)!;
  return strikeState.filter((t) => t.side === 'enemy' && !t.defeated).flatMap((t) => actor.weapons
    .filter((w) => !strikeIssue(strikeState, { ...s, strike: { targetId: t.id, weaponId: w.id } }, row, g))
    .map((w) => ({ targetId: t.id, weaponId: w.id, label: `${w.name} at ${t.name}` })));
}
export function moveActivityRequest(id: string, s: MoveActivitySelection): ActionRequest {
  const target = s.strike?.targetId ?? s.maneuver?.targetId;
  return { id, actorId: s.actorId, actionId: s.actionId, targetIds: target ? [target] : [],
    choices: { moveActivity: { move: s.move, path: s.path, ...(s.leapTo?{leapTo:s.leapTo}:{}), ...(s.at === undefined ? {} : { at: s.at }), ...(s.strike ? { weaponId: s.strike.weaponId } : {}), ...(s.maneuver ? { maneuver: s.maneuver.actionId } : {}), ...(s.firearmId ? { firearmId: s.firearmId } : {}), ...(s.swapWithId ? { swapWithId: s.swapWithId } : {}) } } };
}

export const BARREL_CHANGE = 'activity.barrel';
export function applyBarrelChange(state: readonly Combatant[], change: StateChange): Combatant[] {
  const ids = change.data.throughIds, actor = state.find((c) => c.id === change.entityId);
  if (!actor || !Array.isArray(ids) || ids.some((id) => !state.some((c) => c.id === id && c.side !== actor.side))) throw Error('Invalid Barreling Charge receipt');
  return passing(state, actor.id, ids as string[]);
}
/** What the feat does besides moving you, before (`start`) and after the move. */
export const MOVE_RIDER = 'activity.move-rider';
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
  if (!row || !actor || (phase !== 'start' && phase !== 'end')) throw Error('Invalid move activity rider');
  if (phase === 'end') return passing(state, actor.id).map((c) => { if (c.id !== actor.id) return c; const { activityLeap: _, ...rest } = c; return rest; });
  return ridden(state, actor.id, row).map((c) => c.id !== actor.id ? c : { ...c, ...(row.recharges ? { spellstrikeSpent: false } : {}), ...(row.fires ? { weapons: c.weapons.map((w) => (w.id === firearmId && w.reload > 0 ? { ...w, loaded: false } : w)) } : {}) });
}
const hasRider = (row: MoveActivity) => !!(row.leap || row.ghostly || row.recharges || row.fires);
type Saved = SequentialContinuation & { kind: 'move-activity-v1'; selection: MoveActivitySelection; route: string[]; move?: Move; rallyHit?: boolean; goringHitTargetId?: string };
type Ports = ReturnType<EffectRegistry<Combatant[]>['ports']>;
export function createMoveActivityHandler(g: GroundGeometry | undefined, mutate: MutationPort<Combatant[]>, movement: EffectHandler<Combatant[]>,
  lookup: (id: string) => ActionDefinition | undefined, ports: () => Ports): EffectHandler<Combatant[]> {
  const windows = g?.strike ? createStrikeWindows(g.strike) : undefined;
  const select = (i: EffectInvocation): MoveActivitySelection | undefined => {
    const c = i.action.context, f = c.facts['activity.moveActivity'] as Record<string, Json> | undefined, targetId = c.targetIds[0];
    if (!f || typeof f !== 'object' || Array.isArray(f) || typeof f.move !== 'string' || !Array.isArray(f.path) || f.path.some((k) => typeof k !== 'string')) return;
    if (f.at !== undefined && (!Number.isSafeInteger(f.at) || Number(f.at) < 0 || Number(f.at) >= f.path.length)) return;
    return { actorId: c.actorId, actionId: i.action.definition.id, move: f.move as MoveKind, path: f.path as string[], ...(typeof f.leapTo==='string'?{leapTo:f.leapTo}:{}), ...(f.at === undefined ? {} : { at: Number(f.at) }),
      ...(targetId && typeof f.weaponId === 'string' ? { strike: { targetId, weaponId: f.weaponId } } : {}),
      ...(targetId && typeof f.maneuver === 'string' ? { maneuver: { targetId, actionId: f.maneuver } } : {}), ...(typeof f.firearmId === 'string' ? { firearmId: f.firearmId } : {}), ...(typeof f.swapWithId === 'string' ? { swapWithId: f.swapWithId } : {}) };
  };
  const issue = (state: readonly Combatant[], i: EffectInvocation): string | undefined => {
    const s = select(i), p = s ? planMoveActivity(state, s, g) : no('Choose where to move');
    return p.ok ? undefined : p.reason;
  };
  const steps = (s: MoveActivitySelection) => moveActivity(s.actionId)?.then.kind === 'nothing' ? ['move']
    : moveActivity(s.actionId)?.then.kind === 'grapple-bite' ? ['move', 'maneuver', 'bite']
    : moveActivity(s.actionId)?.then.kind === 'tackle' ? (moveThenLeap(s.move)?['move','leap','maneuver']:['move','maneuver'])
    : moveActivity(s.actionId)?.strikeFirst ? ['strike', 'move']
    : s.swapWithId ? ['move', 'swap', 'strike']
    : s.maneuver ? ['move', 'maneuver', 'move'] : ['move', 'strike'];
  const program = (s: MoveActivitySelection) => ({ id: s.actionId, mapTiming: 'sequential' as const,
    steps: steps(s).map((step) => ({ actionId: step === 'strike' || step === 'bite' ? STRIKE : step === 'swap' ? SWAP : step === 'maneuver' ? s.maneuver?.actionId ?? GRAPPLE : step==='leap'||s.move === 'leap' ? 'basic:leap' : s.move === 'long-jump' ? LONG_JUMP : 'basic:'+firstMove(s.move), optional: true })) });
  function run(state: readonly Combatant[], i: EffectInvocation, saved: Saved, random: RandomSource, response?: ReactionDecision): EventResolution {
    const parent = i.action.context.instance, s = select(i), row = s && moveActivity(s.actionId);
    if (!parent || !s || !row || !g?.strike || !windows || saved.activity.instanceId !== parent.id || json(s) !== json(saved.selection) || json(saved.activity.plan) !== json(program(s))) throw Error('Invalid move activity continuation');
    const source = i.action.definition.source, effects = ports();
    const child = (id: string, actionId: string, facts: Record<string, Json>, targetIds: string[] = []) => {
      const c = activityChildInvocation(parent, id, lookup(actionId)!, facts);
      return { ...c, action: { ...c.action, context: { ...c.action.context, targetIds } } };
    };
    const jumpTo = point(s.path.at(-1)!);
    const invocation = (id: string, index: number) => steps(s)[index] === 'maneuver' ? child(id, s.maneuver!.actionId, { 'athletics.assured': false }, [s.maneuver!.targetId])
      : s.move === 'long-jump' ? child(id, LONG_JUMP, { 'jump.x': jumpTo.x, 'jump.y': jumpTo.y })
      : child(id, steps(s)[index]==='leap'||s.move === 'leap' ? 'basic:leap' : 'basic:'+firstMove(s.move), movementChildFacts(saved.move!));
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
    const rider = (phase: 'start' | 'end'): StateChange => ({ id: parent.id + ':rider-' + phase, type: MOVE_RIDER, entityId: s.actorId, source, data: { actionId: row.id, phase, ...(s.firearmId ? { firearmId: s.firearmId } : {}) } });
    const markRally = (working: readonly Combatant[], res: EventResolution): EventResolution => {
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
        const rolled = barrel(working);
        return { changes: [...(row.traits.includes('flourish') ? [{ id: parent.id + ':flourish', entityId: s.actorId, type: 'strike.flourish', source, data: {} }] : []), ...(hasRider(row) ? [rider('start')] : []), ...rolled.changes], events: rolled.events };
      },
      prepare(working, _saved, index) {
        const step = steps(s)[index];
        if (step === 'strike') return !s.strike || strikeIssue(working, s, row, g) ? 'skip' : 'ready';
        if (step === 'swap') return tradePlaces(working, s, g) ? 'ready' : 'interrupt';
        if (step === 'bite') {
          const a = working.find((c) => c.id === s.actorId), t = working.find((c) => c.id === s.maneuver?.targetId), bite = jaws(a);
          return a && t && bite && !a.finisherUsed && holds(a, t) && !t.defeated && !strikePilotIssues(working, a.id, t.id, bite.id, g.strike!, 'subordinate', 0, false, STRIKE, true).length ? 'ready' : 'skip';
        }
        if (step === 'maneuver' && !s.maneuver) return 'skip';
        if (step === 'maneuver') return maneuverIssue(working,s)||effects.effectSupport!(working, invocation(json([parent.id, index]), index).action).length ? 'skip' : 'ready';
        if(step==='leap'){
          const a=working.find(c=>c.id===s.actorId),to=point(s.leapTo!);
          if(!a||tileKey(a.x,a.y)!==s.path.at(-1))return 'interrupt';
          const move=planGroundMovement(working,s.actorId,'leap',to.x,to.y,g);
          if(move.route!=='resolver')return 'interrupt';
          saved.move=move;return 'ready';
        }
        if (s.move === 'long-jump') return 'ready';
        const part = moveThenLeap(s.move)?s.path:s.move === 'barrel' ? (saved.route.length > 1 ? saved.route : undefined) : row.strikeFirst ? s.path : halves(s)[index === 0 ? 0 : 1];
        if (!part) return 'skip';
        const to = point(part.at(-1)!), actor = working.find((c) => c.id === s.actorId);
        if (!actor || tileKey(actor.x, actor.y) !== part[0]) return 'interrupt';
        const move = s.move === 'leap' ? planGroundMovement(working, s.actorId, 'leap', to.x, to.y, g, undefined, false, false, 5, !!row.unprovoked) : stridePlan(working, s, part, g);
        if (move.route !== 'resolver') return 'interrupt';
        saved.move = move;
        return 'ready';
      },
      begin(working, _saved, index, id, rng) {
        const step = steps(s)[index];
        if (step === 'swap') return { status: 'continue', changes: [{ id: parent.id + ':rider-swap', type: MOVE_RIDER, entityId: s.actorId, source, data: { actionId: row.id, phase: 'swap', swapWithId: s.swapWithId! } }], events: [], trace: [] };
        if (step === 'strike' || step === 'bite') {
          const instance: ActionInstance = { id, rootId: parent.rootId, parentId: parent.id, actorId: s.actorId, actionId: STRIKE, mode: 'subordinate' };
          return markRally(working, windows.begin(working, i.action, { instance, ...(step === 'bite' ? { targetId: s.maneuver!.targetId, weaponId: jaws(working.find((c) => c.id === s.actorId))!.id } : s.strike!), activity: { map: working.find((c) => c.id === s.actorId)!.attacksThisTurn, deferMap: false, penalty: 0, collectDamage: false } }, rng));
        }
        return step === 'maneuver' || s.move === 'long-jump' ? effects.resolvePhased!(working, invocation(id, index).action, rng) : movement.begin(working, invocation(id, index), rng);
      },
      resume(working, _saved, index, id, continuation, decision, rng) {
        const step = steps(s)[index];
        if (step === 'strike' || step === 'bite') return markRally(working, windows.resume(working, i.action, continuation, decision, rng));
        return step === 'maneuver' || s.move === 'long-jump' ? effects.resumeResolution!(working, invocation(id, index).action, continuation, decision, rng)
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
        if (row.leap || row.ghostly) out.push(rider('end'));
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
