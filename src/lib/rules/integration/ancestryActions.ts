import {staticRegenerationAuthorityKey,nativeRegenerationIssue} from './nativeRegenerationAuthority';
import {runSequentialActivity} from './sequentialActivity';
import {createActivity} from '../resolution/activities.mjs';
import type { Combatant, CombatEncounterData, ConditionInstance, DegreeOfSuccess, GridTile, WeaponAttack } from '../../../types/pf2e';
import type { ActionDefinition, ActionRequest, EventResolution, Json, RandomSource, ReactionDecision, RuleEvent, RuleIssue, RuleSource, StateChange } from '../core/contracts';
import type { EffectHandler, EffectInvocation } from '../core/effectRegistry';
import type { MutationPort } from '../core/transactions';
import { addOrUpdateCondition, cannotAct, hasCondition, removeCondition } from '../combat/conditionState';
import { creatureDistanceFt, getTileElevationFt, tileKey } from '../combat/gridGeometry';
import { computeReachableCells, type ReachableCell } from '../combat/reachability';
import { checkCreatureLine } from '../combat/visibility';
import { resolveCombatSkillCheck, resolveEffectiveSave } from '../combat/statistics';
import { actionDisruption, sensoryConsequences } from '../effects/conditionChecks';
import { equalJson,isJson } from '../core/predicates';
import { dieRollerFromRandom, evaluateCheckDegree, resolveFlatCheck } from '../resolution/checks';
import { combatActionRestrictions, projectCombatConditions } from './combatConditionProjection';
import { explicitConditionImmunity, explicitEffectTraitImmunities } from './creatureImmunity';
import { activityChildInvocation, movementChildFacts } from './activityChild';
import { planGroundMovement, type GroundGeometry, type GroundPlan } from './groundMovement';
import type { StrikeGeometry } from './atomicStrike';
import {GOBLIN_SONG_IMMUNITY,ownsSourceImmunity,sourceImmunityBlocks,sourceImmunityChange,combatImmunityClock} from './combatSourceImmunity';
import { consumeGuidance, guidanceBonus } from '../../playerRules';
import { graspingReachWeaponEligible, ownsAncestryFeat } from '../../ancestryFeatEffects';

export const GOBLIN_SONG = 'feat:goblin-song';
export const CATFOLK_DANCE = 'feat:catfolk-dance';
export const GRASPING_REACH = 'feat:grasping-reach';
export const SCAMPER = 'feat:scamper';

const goblinSongSource: RuleSource = { id: 'feats:QZb0Utg0WFPf2Qg0', kind: 'feat', name: 'Goblin Song' };
const catfolkDanceSource: RuleSource = { id: 'feats:Iqv8qj7ym63YjexN', kind: 'feat', name: 'Catfolk Dance' };
const graspingReachSource: RuleSource = { id: 'feats:weYZzyMmlCIC2TZt', kind: 'feat', name: 'Grasping Reach' };
const scamperSource: RuleSource = { id: 'feats:xzpMQ2ZRn9zC23XG', kind: 'feat', name: 'Scamper' };

/** One skill roll opposed by each selected defense DC. Conditions and
 * degree branches are trusted action data; source admission and immunity
 * remain adapters to the existing native ownership contracts. */
export const SKILL_DEFENSE_EFFECT='check.skill-vs-defense';
type DefenseGrant={
  condition:Omit<ConditionInstance,'sourceId'|'expiresOnId'|'expiresAt'|'durationRounds'>;
  successRounds?:number; criticalSuccessRounds:number;
  changeSuffix:string; eventSuffix:string; reportDuration?:boolean;
};
type SkillDefensePolicy={
  skill:'performance'|'acrobatics'; defense:'will'|'reflex'; shared:boolean;
  auditory:boolean; grants:readonly DefenseGrant[]; criticalFailureImmunity:boolean;
};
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
const defenseEffect=(id:string,policy:SkillDefensePolicy)=>({id:id+':effect',type:SKILL_DEFENSE_EFFECT,
  data:JSON.parse(JSON.stringify(policy)) as Record<string,Json>});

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

export const graspingReachDefinition: ActionDefinition = {
  id: GRASPING_REACH,
  source: graspingReachSource,
  automation: 'automated',
  traits: { action: [{ id: 'manipulate' }] },
  costs: [{ id: GRASPING_REACH + ':action', resource: 'actions', amount: 1 }],
  target: { min: 0, max: 0, kind: 'self' },
  effects: [{ id: GRASPING_REACH + ':effect', type: GRASPING_REACH, data: {} }],
};

export const scamperDefinition: ActionDefinition = {
  id: SCAMPER,
  source: scamperSource,
  automation: 'automated',
  traits: { action: [{ id: 'move' }] },
  costs: [{ id: SCAMPER + ':action', resource: 'actions', amount: 1 }],
  target: { min: 0, max: 0, kind: 'self' },
  effects: [{ id: SCAMPER + ':effect', type: SCAMPER, data: {} }],
};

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
const json = (value: unknown) => JSON.parse(JSON.stringify(value)) as Json;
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

type DefenseBinding={
  definition:ActionDefinition; policy:SkillDefensePolicy;
  admit:(state:readonly Combatant[],context:EffectInvocation['action']['context'],geometry:StrikeGeometry)=>string|undefined;
  onCriticalFailure?:(id:string,actorId:string,targetId:string,geometry:StrikeGeometry)=>StateChange;
};
const defenseBindings=new Map<string,DefenseBinding>([
  [GOBLIN_SONG,{definition:goblinSongDefinition,policy:songPolicy,
    admit:(state,c,g)=>goblinSongIssues(state,c.actorId,c.targetIds,g),
    onCriticalFailure:(id,actorId,targetId,g)=>sourceImmunityChange(id,goblinSongSource,actorId,targetId,combatImmunityClock(g))}],
  [CATFOLK_DANCE,{definition:catfolkDanceDefinition,policy:dancePolicy,
    admit:(state,c,g)=>c.targetIds.length===1?catfolkDanceIssues(state,c.actorId,c.targetIds[0],g):'One target required'}],
]);
const sameJson=(a:unknown,b:unknown)=>isJson(a)&&isJson(b)&&equalJson(a,b);

/** Shared registered skill-versus-defense mechanic. A single check is rolled
 * once, target degrees remain independent, and native condition and immunity
 * receipts retain their existing identities. */
export function createSkillDefenseHandler(geometry:StrikeGeometry):EffectHandler<Combatant[]> {
  function read(state:readonly Combatant[],i:EffectInvocation){
    const c=i.action.context,binding=defenseBindings.get(i.action.definition.id);
    const actor=find(state,c.actorId);
    if(!binding||!actor||!c.instance||c.instance.actorId!==actor.id||
      c.instance.actionId!==binding.definition.id||c.actionId!==binding.definition.id||
      i.targetId!==undefined||i.occurrenceId!==JSON.stringify([c.instance.id,i.effect.id])||
      !sameJson(i.action.definition,binding.definition)||!sameJson(i.effect,binding.definition.effects[0])||
      !sameJson(c.source,binding.definition.source))
      throw Error('Unbound skill-versus-defense occurrence');
    const issue=binding.admit(state,c,geometry);
    if(issue)throw Error(issue);
    return {actor,c,binding};
  }
  return {type:SKILL_DEFENSE_EFFECT,
    validate(state,i):RuleIssue[]{
      try{read(state,i);return [];}catch(e){return [{code:'skill-defense-unavailable',ruleId:i.effect.id,message:String(e),source:i.action.definition.source}];}
    },
    begin(state,i,random){
      const {actor,c,binding}=read(state,i),{policy,definition}=binding,source=definition.source;
      const roll=dieRollerFromRandom(random);
      const disruption=actionDisruption(projectCombatConditions(actor),{id:definition.id,traits:definition.traits.action?.map(t=>t.id)??[]});
      if(disruption&&!resolveFlatCheck(disruption.dc,roll).success)
        return {status:'disrupted',changes:[],events:[],trace:[{phase:'effect',ruleId:definition.id,outcome:'suppressed',detail:'Disrupted by Deafened flat check',source}]};
      const gBonus=guidanceBonus(actor.conditions);
      const check=resolveCombatSkillCheck(actor,policy.skill,gBonus?[{source:'guidance',type:'status',value:gBonus}]:[]);
      const natural=roll(20),total=natural+check.total;
      const changes:StateChange[]=[],events:RuleEvent[]=[],immunities:StateChange[]=[];
      if(gBonus>0)changes.push({id:i.occurrenceId+':guidance',type:'ancestry.consume-guidance',entityId:actor.id,source,data:{}});
      let lastDc=0,lastDegree:DegreeOfSuccess='failure';
      for(const tid of c.targetIds){
        const target=find(state,tid)!;
        const auditoryBlocked=policy.auditory&&(
          sensoryConsequences(projectCombatConditions(target),{visionOnlyPrecise:false,incomingTraits:['auditory']}).auditoryImmune||
          explicitEffectTraitImmunities(target,['auditory']).length>0||
          target.immunities?.some(t=>t.trim().toLowerCase()==='auditory'));
        const dc=10+resolveEffectiveSave(target,policy.defense).total,degree=evaluateCheckDegree(natural,total,dc);
        lastDc=dc;lastDegree=degree;
        const event=(suffix:string,type:RuleEvent['type'],data:RuleEvent['data']):RuleEvent=>({
          id:i.occurrenceId+':'+suffix,type,transactionId:c.instance!.rootId,
          actorId:actor.id,actionId:definition.id,targetIds:[tid],instance:c.instance,data});
        events.push(event(policy.shared?'check:'+tid:'check','check.after',
          {kind:'skill',skill:policy.skill,natural,total,dc,degree,...(policy.auditory?{auditoryBlocked:Boolean(auditoryBlocked)}:{})}));
        if(auditoryBlocked)continue;
        for(const grant of policy.grants){
          const durationRounds=degree==='criticalSuccess'?grant.criticalSuccessRounds:degree==='success'?grant.successRounds:undefined;
          if(durationRounds===undefined)continue;
          const condition:ConditionInstance={...structuredClone(grant.condition),sourceId:actor.id,durationRounds,expiresOnId:actor.id,expiresAt:'start'};
          if(explicitConditionImmunity(target,condition))continue;
          const suffix=(s:string)=>policy.shared?s+':'+tid:s;
          changes.push({id:i.occurrenceId+':'+suffix(grant.changeSuffix),type:'ancestry.condition',entityId:tid,source,data:{condition:json(condition)}});
          events.push(event(suffix(grant.eventSuffix),'condition.apply',{condition:condition.name,...(grant.reportDuration?{durationRounds}:{})}));
        }
        if(degree==='criticalFailure'&&policy.criticalFailureImmunity){
          if(!binding.onCriticalFailure)throw Error('Missing critical failure immunity binding');
          immunities.push(binding.onCriticalFailure(i.occurrenceId+':immune:'+tid,actor.id,tid,geometry));
        }
      }
      changes.push(...immunities);
      const capitalize=(value:string)=>value[0].toUpperCase()+value.slice(1);
      const detail=policy.shared?capitalize(policy.skill)+' '+total+' ('+c.targetIds.length+' target'+(c.targetIds.length===1?'':'s')+')':
        capitalize(policy.skill)+' '+total+' vs '+capitalize(policy.defense)+' DC '+lastDc+' ('+lastDegree+')';
      return {status:'continue',changes,events,trace:[{phase:'effect',ruleId:definition.id,outcome:'applied',detail,source}]};
    },
  };
}

function graspingReachIssues(state: readonly Combatant[], actorId: string, weaponId: unknown, geometry: StrikeGeometry): { issue?: string; weapon?: WeaponAttack } {
  const actor = find(state, actorId);
  if (!actor || geometry.turnOwnerId !== actor.id || !ownsAncestryFeat(actor, 'leshy', 'Grasping Reach'))
    return { issue: 'Grasping Reach requires an eligible Leshy actor on their own turn' };
  if (combatActionRestrictions(actor, { id: GRASPING_REACH, traits: ['manipulate'] }).length || hasCondition(actor, 'Confused') || hasCondition(actor, 'Fleeing'))
    return { issue: 'Actor cannot manipulate their grip right now' };
  const weapon = typeof weaponId === 'string' ? actor.weapons.find((w) => w.id === weaponId) : undefined;
  if (!weapon) return { issue: 'Select a valid weapon for Grasping Reach' };
  if (actor.graspingReachWeaponId !== weapon.id && !graspingReachWeaponEligible(actor, weapon))
    return { issue: 'Grasping Reach requires a wielded two-handed melee weapon (d6+) without the reach trait' };
  return { weapon };
}

export function createGraspingReachHandler(geometry: StrikeGeometry): EffectHandler<Combatant[]> {
  return {
    type: GRASPING_REACH,
    validate(state, invocation): RuleIssue[] {
      const c = invocation.action.context;
      const { issue } = graspingReachIssues(state, c.actorId, c.facts['grasping.weaponId'], geometry);
      return issue ? [{ code: 'grasping-reach-unavailable', ruleId: GRASPING_REACH, message: issue, source: graspingReachSource }] : [];
    },
    begin(state, invocation) {
      const c = invocation.action.context;
      const { issue, weapon } = graspingReachIssues(state, c.actorId, c.facts['grasping.weaponId'], geometry);
      const actor = find(state, c.actorId);
      if (issue || !actor || !weapon) throw Error(issue ?? 'Grasping Reach unavailable');
      const nextWeaponId = actor.graspingReachWeaponId === weapon.id ? null : weapon.id;
      return {
        status: 'continue',
        changes: [{ id: invocation.occurrenceId + ':toggle', type: 'ancestry.grasping-reach', entityId: actor.id, source: graspingReachSource, data: { weaponId: nextWeaponId } }],
        events: [],
        trace: [{ phase: 'effect', ruleId: GRASPING_REACH, outcome: 'applied', detail: nextWeaponId ? `Extended ${weapon.name} to 10 ft reach (-1 die step)` : `Returned ${weapon.name} to normal grasp`, source: graspingReachSource }],
      };
    },
  };
}

/** Reachable cells for Kobold Scamper (+5 ft status Speed, must start adjacent to an enemy and end non-adjacent to all enemies). */
export function scamperReachableCells(
  actor: Combatant,
  encounter: CombatEncounterData,
  tileMap: Map<string, GridTile>,
  state: readonly Combatant[],
): Map<string, ReachableCell> {
  const out = new Map<string, ReachableCell>();
  if (!ownsAncestryFeat(actor, 'kobold', 'Scamper')) return out;
  const enemies = state.filter((c) => isEnemyOf(actor, c));
  if (!enemies.some((e) => creatureDistanceFt(actor, e) <= 5)) return out;
  const boosted: Combatant = { ...actor, conditions: addOrUpdateCondition(actor.conditions, { name: 'Scamper', value: 5 }) };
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
function planScamperMove(state: readonly Combatant[], actorId: string, x: number, y: number, geometry?: GroundGeometry): { issue?: string; move?: ResolvedMove } {
  const actor = find(state, actorId);
  if (!actor || !geometry?.strike || geometry.strike.turnOwnerId !== actor.id || !ownsAncestryFeat(actor, 'kobold', 'Scamper'))
    return { issue: 'Scamper requires an eligible Kobold actor on their own turn' };
  if (!Number.isInteger(x) || !Number.isInteger(y)) return { issue: 'Invalid Scamper destination' };
  const enemies = state.filter((c) => isEnemyOf(actor, c));
  if (!enemies.some((e) => creatureDistanceFt(actor, e) <= 5)) return { issue: 'Scamper requires starting adjacent to an enemy' };
  const dest = { ...actor, x, y, zFt: getTileElevationFt(x, y, geometry.tileMap) };
  if (enemies.some((e) => creatureDistanceFt(dest, e) <= 5)) return { issue: 'Scamper must end in a space not adjacent to any enemy' };
  const boostedState = state.map((c) => (c.id === actor.id ? { ...c, conditions: addOrUpdateCondition(c.conditions, { name: 'Scamper', value: 5 }) } : c));
  const plan = planGroundMovement(boostedState, actor.id, 'stride', x, y, geometry);
  if (plan.route !== 'resolver' || plan.path.length < 2) return { issue: plan.route === 'resolver' ? 'Scamper must move to another square' : plan.reason };
  return { move: plan };
}

type SavedScamper={kind:'scamper-v2';regenerationKey?:string;activity:ReturnType<typeof createActivity>;move:ResolvedMove;child?:{id:string;continuation:Json}};

export function createScamperHandler(geometry:GroundGeometry|undefined,mutate:MutationPort<Combatant[]>,
 movement:EffectHandler<Combatant[]>,stride:ActionDefinition):EffectHandler<Combatant[]>{
 const coords=(i:EffectInvocation)=>({x:Number(i.action.context.facts['scamper.x']??NaN),y:Number(i.action.context.facts['scamper.y']??NaN)});
 const plan={id:'scamper',mapTiming:'sequential' as const,steps:[{actionId:stride.id,binding:{intent:'move'}}]};
 const validate=(state:readonly Combatant[],i:EffectInvocation):RuleIssue[]=>{
  const {x,y}=coords(i),{issue}=planScamperMove(state,i.action.context.actorId,x,y,geometry);
  return issue?[{code:'scamper-unavailable',ruleId:SCAMPER,message:issue,source:scamperSource}]:[];
 };
 function run(state:readonly Combatant[],i:EffectInvocation,saved:SavedScamper,random:RandomSource,response?:ReactionDecision):EventResolution{
  const parent=i.action.context.instance,{x,y}=coords(i);
  if(!parent||saved.activity?.instanceId!==parent.id||JSON.stringify(saved.activity.plan)!==JSON.stringify(plan)||
    saved.move?.route!=='resolver'||saved.move.x!==x||saved.move.y!==y||saved.move.path.at(-1)!==x+','+y)
   throw Error('Invalid Scamper continuation');
  const child=(id:string)=>activityChildInvocation(parent,id,stride,movementChildFacts(saved.move));
  const marker=(phase:'start'|'end'):StateChange=>({id:i.occurrenceId+':scamper-'+phase,
   type:'ancestry.scamper-'+phase,entityId:parent.actorId,source:scamperSource,data:{}});
  return runSequentialActivity(state,saved,{
   mutate,
   initialize(){return {changes:[marker('start')]};},
   prepare(){return 'ready';},
   begin(working,_saved,_index,id,rng){return movement.begin(working,child(id),rng);},
   resume(working,_saved,_index,id,continuation,decision,rng){return movement.resume!(working,child(id),continuation,decision,rng);},
   finalize(){return {changes:[marker('end')]};}
  },random,response);
 }
 return {type:SCAMPER,validate,begin(state,i,random){
  const parent=i.action.context.instance,{x,y}=coords(i),{issue,move}=planScamperMove(state,i.action.context.actorId,x,y,geometry);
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
  if (change.type === 'ancestry.consume-guidance') {
    return state.map((c) => (c.id === change.entityId ? { ...c, conditions: consumeGuidance(c.conditions) } : c));
  }
  if (change.type === 'ancestry.condition') {
    const condition = d.condition as unknown as ConditionInstance;
    if (!condition?.name) throw Error('Missing ancestry condition');
    return state.map((c) => (c.id === change.entityId ? { ...c, conditions: addOrUpdateCondition(c.conditions, condition, c.hasBravery) } : c));
  }
  if (change.type === 'ancestry.grasping-reach') {
    const actor = find(state, change.entityId);
    if (!actor || !ownsAncestryFeat(actor, 'leshy', 'Grasping Reach')) throw Error('Invalid Grasping Reach actor');
    const weaponId = typeof d.weaponId === 'string' ? d.weaponId : undefined;
    if (weaponId) {
      const weapon = actor.weapons.find((w) => w.id === weaponId);
      if (!weapon || !graspingReachWeaponEligible(actor, weapon)) throw Error('Invalid Grasping Reach weapon');
    }
    return state.map((c) => (c.id === actor.id ? { ...c, graspingReachWeaponId: weaponId } : c));
  }
  if (change.type === 'ancestry.scamper-start') {
    return state.map((c) =>
      c.id === change.entityId ? { ...c, conditions: addOrUpdateCondition(c.conditions, { name: 'Scamper', value: 5, durationRounds: 1, expiresOnId: c.id, expiresAt: 'end' }) } : c,
    );
  }
  if (change.type === 'ancestry.scamper-end') {
    return state.map((c) => (c.id === change.entityId ? { ...c, conditions: removeCondition(c.conditions, 'Scamper') } : c));
  }
  throw Error('Unknown ancestry action change ' + change.type);
}
