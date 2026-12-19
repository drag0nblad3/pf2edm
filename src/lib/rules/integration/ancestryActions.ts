import {applyCombatConditionGrants,settleCombatConditionGrants} from './combatConditionGrants';
import {planPreparedAid,settlePreparedAid} from './preparedAid';
import {consumeCriticalCooperation} from '../imports/archetypeGrants';
import {ALL_SKILLS} from '../../pf2eRules';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {MONSTER_SCAMPER,monsterScamperSource,ownsMonsterScamper} from './publishedScamper';
import {staticRegenerationAuthorityKey,nativeRegenerationIssue} from './nativeRegenerationAuthority';
import {runSequentialActivity} from './sequentialActivity';
import {createActivity} from '../resolution/activities.mjs';
import type { Combatant, CombatEncounterData, ConditionInstance, GridTile } from '../../../types/pf2e';
import type { ActionDefinition, ActionRequest, EventResolution, Json, RandomSource, ReactionDecision, RuleIssue, RuleSource, StateChange } from '../core/contracts';
import type { EffectHandler, EffectInvocation } from '../core/effectRegistry';
import type { MutationPort } from '../core/transactions';
import { hasCondition, removeCondition, reduceLiveCondition } from '../combat/conditionState';
import { creatureDistanceFt, getTileElevationFt } from '../combat/gridGeometry';
import { computeReachableCells, type ReachableCell } from '../combat/reachability';
import { checkCreatureLine } from '../combat/visibility';
import { combatActionRestrictions } from './combatConditionProjection';
import { activityChildInvocation, movementChildFacts } from './activityChild';
import { planGroundMovement, type GroundGeometry, type GroundPlan } from './groundMovement';
import type { StrikeGeometry } from './atomicStrike';
import {GOBLIN_SONG_IMMUNITY,ownsSourceImmunity,sourceImmunityBlocks,sourceImmunityChange,combatImmunityClock} from './combatSourceImmunity';
import { consumeGuidance } from '../../playerRules';
import { defenseEffect, createSkillDefenseHandler as createBoundSkillDefenseHandler, type SkillDefensePolicy, type DefenseBinding } from './skillDefenseEffects';
import {BON_MOT,bonMotBinding,FASCINATING_PERFORMANCE,fascinatingPerformanceBinding,DIRTY_TRICK,dirtyTrickBinding,ownsDirtyTrick,NO_CAUSE_FOR_ALARM,noCauseForAlarmBinding} from './socialSkillActions';
import {CREATE_DIVERSION,createDiversionBinding,DISTRACTING_PERFORMANCE,distractingPerformanceBinding} from './createDiversion';
import { ownsAncestryFeat } from '../../ancestryFeatEffects';
import {GRASPING_REACH_MODE,equipmentModeAction} from './equipmentModeDefinitions';

export const GOBLIN_SONG = 'feat:goblin-song';
export const CATFOLK_DANCE = 'feat:catfolk-dance';
export const GRASPING_REACH = 'feat:grasping-reach';
export const SCAMPER = 'feat:scamper';

const goblinSongSource: RuleSource = { id: 'feats:QZb0Utg0WFPf2Qg0', kind: 'feat', name: 'Goblin Song' };
const catfolkDanceSource: RuleSource = { id: 'feats:Iqv8qj7ym63YjexN', kind: 'feat', name: 'Catfolk Dance' };
const scamperSource: RuleSource = { id: 'feats:xzpMQ2ZRn9zC23XG', kind: 'feat', name: 'Scamper' };

/** One skill roll opposed by each selected defense DC. Conditions and
 * degree branches are trusted action data; source admission and immunity
 * remain adapters to the existing native ownership contracts. */
const songPolicy:SkillDefensePolicy={
  skill:'performance',defense:'will',shared:true,auditory:true,criticalFailureImmunity:true,
  grants:[{condition:{name:'Goblin Song',value:1,checkModifiers:[
    {kind:'check',selector:'perception',type:'status',value:-1},
    {kind:'check',selector:'save',attribute:'wis',type:'status',value:-1}]},
    successRounds:1,criticalSuccessRounds:10,changeSuffix:'apply',eventSuffix:'cond',reportDuration:true}],
};
const dancePolicy:SkillDefensePolicy={
  skill:'acrobatics',defense:'reflex',shared:false,auditory:false,criticalFailureImmunity:false,
  grants:[
    {condition:{name:'Catfolk Dance',value:2,checkModifiers:[{kind:'check',selector:'reflex',type:'circumstance',value:-2}]},
      successRounds:1,criticalSuccessRounds:1,changeSuffix:'dance',eventSuffix:'cond:dance'},
    {condition:{name:'Off-Guard'},criticalSuccessRounds:1,changeSuffix:'off-guard',eventSuffix:'cond:off-guard'},
  ],
};
export const goblinSongDefinition: ActionDefinition = {
  id: GOBLIN_SONG,
  source: goblinSongSource,
  automation: 'automated',
  traits: { action: [{ id: 'auditory' }, { id: 'concentrate' }] },
  costs: [{ id: GOBLIN_SONG + ':action', resource: 'actions', amount: 1 }],
  target: { min: 1, max: 8, kind: 'creature' },
  effects: [defenseEffect(GOBLIN_SONG,songPolicy)],
};

export const catfolkDanceDefinition: ActionDefinition = {
  id: CATFOLK_DANCE,
  source: catfolkDanceSource,
  automation: 'automated',
  traits: { action: [] },
  costs: [{ id: CATFOLK_DANCE + ':action', resource: 'actions', amount: 1 }],
  target: { min: 1, max: 1, kind: 'creature' },
  effects: [defenseEffect(CATFOLK_DANCE,dancePolicy)],
};

export const graspingReachDefinition=equipmentModeAction(GRASPING_REACH_MODE);

export const scamperDefinition: ActionDefinition = {
  id: SCAMPER,
  source: scamperSource,
  automation: 'automated',
  traits: { action: [{ id: 'move' }] },
  costs: [{ id: SCAMPER + ':action', resource: 'actions', amount: 1 }],
  target: { min: 0, max: 0, kind: 'self' },
  effects: [{ id: SCAMPER + ':effect', type: SCAMPER, data: {} }],
};

export const monsterScamperDefinition:ActionDefinition={
 ...scamperDefinition,id:MONSTER_SCAMPER,source:monsterScamperSource,
 costs:[{id:MONSTER_SCAMPER+':action',resource:'actions',amount:1}],
 effects:[{id:MONSTER_SCAMPER+':effect',type:MONSTER_SCAMPER,data:{}}],
};
export function monsterScamperRequest(id:string,actorId:string,x:number,y:number):ActionRequest{
 return {id,actorId,actionId:MONSTER_SCAMPER,targetIds:[],choices:{x,y}};
}
const ownsScamper=(actor:Combatant,monster:boolean)=>monster?ownsMonsterScamper(actor):ownsAncestryFeat(actor,'kobold','Scamper');

export function goblinSongRequest(id: string, actorId: string, targetIds: readonly string[]): ActionRequest {
  return { id, actorId, actionId: GOBLIN_SONG, targetIds: [...targetIds] };
}
export function catfolkDanceRequest(id: string, actorId: string, targetId: string): ActionRequest {
  return { id, actorId, actionId: CATFOLK_DANCE, targetIds: [targetId] };
}
export function graspingReachRequest(id: string, actorId: string, weaponId: string): ActionRequest {
  return { id, actorId, actionId: GRASPING_REACH, targetIds: [], choices: { weaponId } };
}
export function scamperRequest(id: string, actorId: string, x: number, y: number): ActionRequest {
  return { id, actorId, actionId: SCAMPER, targetIds: [], choices: { x, y } };
}

export const ancestryActionIds = [GOBLIN_SONG, CATFOLK_DANCE, GRASPING_REACH, SCAMPER] as const;

const find = (state: readonly Combatant[], id: string) => state.find((c) => c.id === id);
const isEnemyOf = (actor: Combatant, other: Combatant) => !other.defeated && (actor.side === 'enemy') !== (other.side === 'enemy');

/** Player Core Goblin Song: 1 target (U/T), 2 (Expert), 4 (Master), 8 (Legendary). */
export function goblinSongMaxTargets(actor: Pick<Combatant, 'skillRanks'>): number {
  const rank = actor.skillRanks?.performance ?? 0;
  if (rank >= 8) return 8;
  if (rank >= 6) return 4;
  if (rank >= 4) return 2;
  return 1;
}

function goblinSongIssues(state: readonly Combatant[], actorId: string, targetIds: readonly string[], geometry: StrikeGeometry): string | undefined {
  const actor = find(state, actorId);
  if (!actor || geometry.turnOwnerId !== actor.id || !ownsSourceImmunity(actor,GOBLIN_SONG_IMMUNITY))
    return 'Goblin Song requires an eligible Goblin actor on their own turn';
  if (
    combatActionRestrictions(actor, { id: GOBLIN_SONG, traits: ['auditory', 'concentrate'] }).length ||
    hasCondition(actor, 'Confused') ||
    hasCondition(actor, 'Fleeing') ||
    (hasCondition(actor, 'Raging') && !hasCondition(actor, 'Moment of Clarity'))
  ) {
    return 'Actor cannot use Goblin Song right now';
  }
  const unique = [...new Set(targetIds)];
  const limit = goblinSongMaxTargets(actor);
  if (!unique.length || unique.length !== targetIds.length || unique.length > limit)
    return `Goblin Song targets 1 to ${limit} distinct creature${limit === 1 ? '' : 's'}`;
  for (const tid of unique) {
    const target = find(state, tid);
    if (!target || target.id === actor.id || target.defeated) return 'Invalid Goblin Song target';
    if (creatureDistanceFt(actor, target) > 30) return 'Goblin Song target must be within 30 feet';
    if (checkCreatureLine(actor, target, geometry.tileMap).blocked) return 'Goblin Song requires clear line of effect';
    if (sourceImmunityBlocks(target,GOBLIN_SONG_IMMUNITY,actor.id,combatImmunityClock(geometry))) return `${target.name} is temporarily immune to your Goblin Song`;
  }
  return undefined;
}

function catfolkDanceIssues(state: readonly Combatant[], actorId: string, targetId: string | undefined, geometry: StrikeGeometry): string | undefined {
  const actor = find(state, actorId);
  const target = targetId ? find(state, targetId) : undefined;
  if (!actor || geometry.turnOwnerId !== actor.id || !ownsAncestryFeat(actor, 'catfolk', 'Catfolk Dance'))
    return 'Catfolk Dance requires an eligible Catfolk actor on their own turn';
  if (combatActionRestrictions(actor, { id: CATFOLK_DANCE, traits: [] }).length || hasCondition(actor, 'Confused') || hasCondition(actor, 'Fleeing'))
    return 'Actor cannot use Catfolk Dance right now';
  if (!target || target.id === actor.id || target.defeated) return 'Catfolk Dance requires a living adjacent target';
  if (creatureDistanceFt(actor, target) > 5 || checkCreatureLine(actor, target, geometry.tileMap).blocked)
    return 'Catfolk Dance target must be adjacent with clear line of effect';
  return undefined;
}

const defenseBindings=new Map<string,DefenseBinding>([
  [BON_MOT,bonMotBinding],
  [DIRTY_TRICK,dirtyTrickBinding],
  [NO_CAUSE_FOR_ALARM,noCauseForAlarmBinding],
  [CREATE_DIVERSION,createDiversionBinding],
  [DISTRACTING_PERFORMANCE,distractingPerformanceBinding],
  [FASCINATING_PERFORMANCE,fascinatingPerformanceBinding],
  [GOBLIN_SONG,{definition:goblinSongDefinition,
    admit:(state,c,g)=>goblinSongIssues(state,c.actorId,c.targetIds,g),
    onCriticalFailure:(id,actorId,targetId,g)=>sourceImmunityChange(id,goblinSongSource,actorId,targetId,combatImmunityClock(g))}],
  [CATFOLK_DANCE,{definition:catfolkDanceDefinition,
    admit:(state,c,g)=>c.targetIds.length===1?catfolkDanceIssues(state,c.actorId,c.targetIds[0],g):'One target required'}],
]);
export const createSkillDefenseHandler=(geometry:StrikeGeometry)=>createBoundSkillDefenseHandler(geometry,defenseBindings);

/** Reachable cells for Kobold Scamper (+5 ft status Speed, must start adjacent to an enemy and end non-adjacent to all enemies). */
export function scamperReachableCells(
  actor: Combatant,
  encounter: CombatEncounterData,
  tileMap: Map<string, GridTile>,
  state: readonly Combatant[],
  monster=false,
): Map<string, ReachableCell> {
  const out = new Map<string, ReachableCell>();
  if (!ownsScamper(actor,monster)) return out;
  const enemies = state.filter((c) => isEnemyOf(actor, c));
  if (!enemies.some((e) => creatureDistanceFt(actor, e) <= 5)) return out;
  const boosted: Combatant = applyCombatConditionGrants(actor,[{ name: 'Scamper', value: 5 }]);
  const cells = computeReachableCells(boosted, encounter, tileMap, [...state], 'stride');
  for (const [key, cell] of cells.entries()) {
    const [x, y] = key.split(',').map(Number);
    if (x === actor.x && y === actor.y) continue;
    const zFt = getTileElevationFt(x, y, tileMap);
    const dest = { ...actor, x, y, zFt };
    if (enemies.some((e) => creatureDistanceFt(dest, e) <= 5)) continue;
    out.set(key, cell);
  }
  return out;
}

type ResolvedMove = Extract<GroundPlan, { route: 'resolver' }>;
export function planScamperMove(state: readonly Combatant[], actorId: string, x: number, y: number, geometry?: GroundGeometry,monster=false): { issue?: string; move?: ResolvedMove } {
  const actor = find(state, actorId);
  if (!actor || !geometry?.strike || geometry.strike.turnOwnerId !== actor.id || !ownsScamper(actor,monster))
    return { issue: 'Scamper requires an eligible Kobold actor on their own turn' };
  if (!Number.isInteger(x) || !Number.isInteger(y)) return { issue: 'Invalid Scamper destination' };
  const enemies = state.filter((c) => isEnemyOf(actor, c));
  if (!enemies.some((e) => creatureDistanceFt(actor, e) <= 5)) return { issue: 'Scamper requires starting adjacent to an enemy' };
  const dest = { ...actor, x, y, zFt: getTileElevationFt(x, y, geometry.tileMap) };
  if (enemies.some((e) => creatureDistanceFt(dest, e) <= 5)) return { issue: 'Scamper must end in a space not adjacent to any enemy' };
  const boostedState = state.map((c) => (c.id === actor.id ? applyCombatConditionGrants(c,[{ name: 'Scamper', value: 5 }]) : c));
  const plan = planGroundMovement(boostedState, actor.id, 'stride', x, y, geometry);
  if (plan.route !== 'resolver' || plan.path.length < 2) return { issue: plan.route === 'resolver' ? 'Scamper must move to another square' : plan.reason };
  return { move: plan };
}

type SavedScamper={kind:'scamper-v2';regenerationKey?:string;activity:ReturnType<typeof createActivity>;move:ResolvedMove;child?:{id:string;continuation:Json}};

export function createScamperHandler(geometry:GroundGeometry|undefined,mutate:MutationPort<Combatant[]>,
 movement:EffectHandler<Combatant[]>,stride:ActionDefinition,monster=false):EffectHandler<Combatant[]>{
 const actionId=monster?MONSTER_SCAMPER:SCAMPER,source=monster?monsterScamperSource:scamperSource;
 const coords=(i:EffectInvocation)=>({x:Number(i.action.context.facts['scamper.x']??NaN),y:Number(i.action.context.facts['scamper.y']??NaN)});
 const plan={id:'scamper',mapTiming:'sequential' as const,steps:[{actionId:stride.id,binding:{intent:'move'}}]};
 const validate=(state:readonly Combatant[],i:EffectInvocation):RuleIssue[]=>{
  const {x,y}=coords(i),{issue}=planScamperMove(state,i.action.context.actorId,x,y,geometry,monster);
  return issue?[{code:'scamper-unavailable',ruleId:actionId,message:issue,source}]:[];
 };
 function run(state:readonly Combatant[],i:EffectInvocation,saved:SavedScamper,random:RandomSource,response?:ReactionDecision):EventResolution{
  const parent=i.action.context.instance,{x,y}=coords(i);
  if(!parent||saved.activity?.instanceId!==parent.id||JSON.stringify(saved.activity.plan)!==JSON.stringify(plan)||
    saved.move?.route!=='resolver'||saved.move.x!==x||saved.move.y!==y||saved.move.path.at(-1)!==x+','+y)
   throw Error('Invalid Scamper continuation');
  const child=(id:string)=>activityChildInvocation(parent,id,stride,movementChildFacts(saved.move));
  const marker=(phase:'start'|'end'):StateChange=>({id:i.occurrenceId+':scamper-'+phase,
   type:'ancestry.scamper-'+phase,entityId:parent.actorId,source,data:{}});
  return runSequentialActivity(state,saved,{
   mutate,
   initialize(){return {changes:[marker('start')]};},
   prepare(){return 'ready';},
   begin(working,_saved,_index,id,rng){return movement.begin(working,child(id),rng);},
   resume(working,_saved,_index,id,continuation,decision,rng){return movement.resume!(working,child(id),continuation,decision,rng);},
   finalize(){return {changes:[marker('end')]};}
  },random,response);
 }
 return {type:actionId,validate,begin(state,i,random){
  const parent=i.action.context.instance,{x,y}=coords(i),{issue,move}=planScamperMove(state,i.action.context.actorId,x,y,geometry,monster);
  if(issue||!move||!parent)throw Error(issue??'Scamper unavailable');
  return run(state,i,{kind:'scamper-v2',activity:createActivity(plan,parent.id),move,regenerationKey:staticRegenerationAuthorityKey(geometry?.strike?.regeneration)},random);
 },resume(state,i,value,decision,random){
  const saved=structuredClone(value) as unknown as SavedScamper;
  if(nativeRegenerationIssue(state,geometry?.encounter.id,geometry?.strike?.regeneration)||saved?.regenerationKey!==staticRegenerationAuthorityKey(geometry?.strike?.regeneration)||saved?.kind!=='scamper-v2')throw Error('Invalid Scamper continuation');
  return run(state,i,saved,random,decision);
 }};
}

export function applyAncestryActionChange(state: readonly Combatant[], change: StateChange): Combatant[] {
  const d = change.data;
  if(change.type==='ancestry.skill-attack-map'){
    const actor=state.find(c=>c.id===change.entityId);
    if(!actor||!ownsDirtyTrick(actor)||change.source.id!==dirtyTrickBinding.definition.source.id||Object.keys(d).length)throw Error('Unbound skill attack MAP');
    const debit=planCombatActionDebit(state,actor.id,0,1,DIRTY_TRICK);
    if(!debit)throw Error('Invalid skill attack MAP owner');
    return applyCombatActionDebit(state,debit);
  }
  if (change.type === 'ancestry.consume-guidance') {
    return state.map((c) => (c.id === change.entityId ? { ...c, conditions: consumeGuidance(c.conditions) } : c));
  }
  if(change.type==='ancestry.prepared-skill-aid'||change.type==='ancestry.consume-cooperation'){
    const actor=state.find(c=>c.id===change.entityId),target=state.find(c=>c.id===d.targetId&&!c.defeated);
    const skill=ALL_SKILLS.find(s=>s.key===d.skill)?.key;
    if(!actor||!target||!skill||typeof d.action!=='string'||!d.action)throw Error('Invalid skill cooperation receipt');
    if(change.type==='ancestry.consume-cooperation')return state.map(c=>c.id===actor.id?{...c,conditions:consumeCriticalCooperation(c,target.id,d.action as string,skill)}:c);
    const helped=state.find(c=>c.id===d.helpedId);
    const natural=d.natural;
    if(!helped||target.id===helped.id||natural!==null&&(typeof natural!=='number'||!Number.isSafeInteger(natural)||natural<1||natural>20))throw Error('Invalid prepared skill Aid evidence');
    const plan=planPreparedAid(state,helped,()=>{if(typeof natural!=='number')throw Error('Missing Aid die');return natural;},skill);
    if(!plan||plan.aider.id!==actor.id||plan.natural!==natural||plan.degree!==d.degree)throw Error('Invalid prepared skill Aid source');
    const next=settlePreparedAid(state,helped.id,actor.id,skill,{task:{targetId:target.id,action:d.action},degree:plan.degree},plan.bravado?plan.degree:undefined);
    if(!next)throw Error('Prepared skill Aid unavailable');
    return next;
  }
  if(change.type==='ancestry.remove-self-condition'){
    if(typeof d.name!=='string'||d.targetId!==undefined&&typeof d.targetId!=='string')throw Error('Missing self condition identity');
    return state.map(c=>c.id===change.entityId?{...c,conditions:c.conditions.filter(k=>!(k.name===d.name&&k.sourceId===c.id&&(d.targetId===undefined||k.vsId===d.targetId)))}:c);
  }
  if(change.type==='ancestry.skill-condition-reduction'){
    const binding=[...defenseBindings.values()].find(b=>b.definition.source.id===change.source.id);
    const policy=binding?.definition.effects[0]?.data as unknown as SkillDefensePolicy|undefined;
    const reduction=policy?.conditionReduction;
    if(!reduction||Object.keys(d).length!==2||d.name!==reduction.name||typeof d.amount!=='number'||![reduction.success,reduction.criticalSuccess].includes(d.amount)||!state.some(c=>c.id===change.entityId))throw Error('Unbound skill condition reduction');
    return state.map(c=>c.id===change.entityId?{...c,conditions:reduceLiveCondition(c.conditions,reduction.name,d.amount as number)}:c);
  }
  if (change.type === 'ancestry.condition') {
    const condition = d.condition as unknown as ConditionInstance;
    if (!condition?.name) throw Error('Missing ancestry condition');
    return settleCombatConditionGrants(state,change.entityId,[condition]);
  }
  if (change.type === 'ancestry.scamper-start' || change.type === 'ancestry.scamper-end') {
    const actor=state.find(c=>c.id===change.entityId);
    if(change.source.id===monsterScamperSource.id&&(!actor||!ownsMonsterScamper(actor)))throw Error('Unbound monster Scamper mutation');
  }
  if (change.type === 'ancestry.scamper-start') {
    return settleCombatConditionGrants(state,change.entityId,[{name:'Scamper',value:5,durationRounds:1,expiresOnId:change.entityId,expiresAt:'end'}]);
  }
  if (change.type === 'ancestry.scamper-end') {
    return state.map((c) => (c.id === change.entityId ? { ...c, conditions: removeCondition(c.conditions, 'Scamper') } : c));
  }
  throw Error('Unknown ancestry action change ' + change.type);
}
