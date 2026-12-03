import { createMovementWindowHandler, type MovementPoint } from './movementWindows';
import { getTileElevationFt, tileKey } from '../../combatEngine';
import { reactiveStrikeCandidates } from './legacyReactiveStrike';
import { checkLineAndCover } from '../../combatEngine';
import { planGroundMovement, type GroundGeometry, type GroundMoveMode } from './groundMovement';
import { updateCombatantsWithEnemyIntel } from '../../enemyIntel';
import { getPf2eDistanceFt3D } from '../../combatEngine';
import type { Combatant } from '../../../types/pf2e';
import { cannotAct, hasCondition, isShieldBroken, addOrUpdateCondition, removeCondition } from '../../combatEngine';
import { ActionResolver, type PreparedAction, type ResolverPorts } from '../core/actionResolver';
import type { ActionDefinition, ActionRequest, RuleIssue, StateChange } from '../core/contracts';
import { EffectRegistry } from '../core/effectRegistry';
import { RuleRegistry } from '../core/ruleRegistry';
import { MemoryRuleSnapshotStore } from '../core/transactionSupport';
import type { RuleSnapshot } from '../core/transactions';
import { contributeActionTraits } from '../traits/coreContributions';
import { playerActionPayment } from '../../playerRules';
import { conditionRestrictions, type ConditionEffect } from '../effects/conditions';
import { createLegacyAdapter } from './legacyAdapter';

// The synchronous pilot owns combatant state only. Legacy reaction windows,
// encounter geometry, and persistence remain outside this boundary.
export type CombatantSnapshot = RuleSnapshot<Combatant[]>;
export const RAISE_SHIELD = 'basic:raise-shield';
export const STAND = 'basic:stand';
export const STEP='basic:step', STRIDE='basic:stride';
const source = { id: RAISE_SHIELD, kind: 'basic', name: 'Raise a Shield' } as const;
const definition: ActionDefinition = {
  id: RAISE_SHIELD, source, automation: 'automated', traits: { action: [] },
  costs: [{ id: 'raise-shield:action', resource: 'actions', amount: 1 }],
  target: { min: 0, max: 0, kind: 'self' },
  effects: [{ id: 'raise-shield:benefit', type: 'shield.raise', data: {} }],
};
const registry = new RuleRegistry();
registry.registerAction(definition);
const standSource = { id: STAND, kind: 'basic', name: 'Stand' } as const;
registry.registerAction({
  id: STAND, source: standSource, automation: 'automated', traits: { action: [{id:'move'}] },
  costs: [{id:'stand:action',resource:'actions',amount:1}],
  target: {min:0,max:0,kind:'self'},
  effects: [{id:'stand:benefit',type:'condition.stand',data:{}}],
});
for(const [id,name] of [[STEP,'Step'],[STRIDE,'Stride']] as const){
  registry.registerAction({id,source:{id,kind:'basic',name},automation:'automated',traits:{action:[{id:'move'}]},
    costs:[{id:id+':action',resource:'actions',amount:1}],target:{min:0,max:0,kind:'self'},
    effects:[{id:id+':movement',type:'ground.move',data:{}}]});
}
const issue = (code: string, message: string): RuleIssue => ({ code, ruleId: RAISE_SHIELD, message, source });
const actorFor = (state: readonly Combatant[], id: string) => state.find(c => c.id === id);

export function initialCombatantSnapshot(state: Combatant[]): CombatantSnapshot {
  return { revision: 0, state, receipts: [] };
}

/** All existing board combatant writes advance the same revision. Pending
 * resolver transactions may not be bypassed. No legacy action is authorized here. */
export function updateLegacyCombatants(snapshot: CombatantSnapshot, update: (state: Combatant[]) => Combatant[]): CombatantSnapshot {
  if (snapshot.pending) return snapshot;
  const state = update(snapshot.state);
  return state === snapshot.state ? snapshot : { ...snapshot, state, revision: snapshot.revision + 1 };
}

function payment(state: readonly Combatant[], actor: Combatant,actionId:string) {
  const owner = actorFor(state, actor.companionKind === 'eidolon' ? actor.masterCombatantId ?? '' : actor.id);
  if (!owner) return null;
  const paid = playerActionPayment(owner.actionsRemaining, actor.side==='pc' && !!actor.quickenedAction,
    actor.side==='pc' && !!actor.tandemBonusAction, 1, actionId===STRIDE?'stride':'ordinary');
  return paid ? {ownerId:owner.id,regular:owner.actionsRemaining-paid.regularCost,tandem:paid.useTandem,quickened:paid.useQuickened} : null;
}
function shieldIssues(state: readonly Combatant[], id: string): RuleIssue[] {
  const actor = actorFor(state, id);
  if (!actor) return [issue('missing-actor', 'Actor no longer exists')];
  if (cannotAct(actor) || hasCondition(actor, 'Stunned') || hasCondition(actor, 'Confused') || hasCondition(actor, 'Fleeing'))
    return [issue('cannot-act', 'Actor cannot voluntarily Raise a Shield')];
  if (!actor.shield || actor.shieldHeld === false || isShieldBroken(actor.shield))
    return [issue('shield-unavailable', 'A held, unbroken shield is required')];
  if (hasCondition(actor, 'Shield Raised')) return [issue('already-raised', 'Shield is already raised')];
  return [];
}
/** Project legacy condition names for shared action restrictions. This is
 * read-only, not a second effect store or a full source-instance migration. */
function standIssues(state: readonly Combatant[], id: string): RuleIssue[] {
  const actor = actorFor(state,id);
  const reject=(code:string,message:string):RuleIssue=>({code,ruleId:STAND,message,source:standSource});
  if(!actor)return [reject('missing-actor','Actor no longer exists')];
  if(cannotAct(actor)||hasCondition(actor,'Confused')||hasCondition(actor,'Fleeing'))
    return [reject('cannot-act','Actor cannot voluntarily Stand')];
  const conditions:ConditionEffect[]=actor.conditions.map((c,i)=>({
    id:'legacy:'+i,sourceId:c.sourceId??'legacy',name:c.name.toLowerCase().replace(/ /g,'-'),
    duration:{kind:'until-removed'},...(c.value===undefined?{}:{value:c.value}),
  }));
  // Grabbed and restrained also confer immobilized, even if legacy data does
  // not carry a second explicit condition.
  if(hasCondition(actor,'Grabbed')||hasCondition(actor,'Restrained'))
    conditions.push({id:'legacy:holding',sourceId:'legacy',name:'immobilized',duration:{kind:'until-removed'}});
  const issues=conditionRestrictions(conditions,{id:'stand',traits:['move']})
    .map(r=>reject('condition:'+r.condition,r.reason));
  if(!hasCondition(actor,'Prone'))issues.push(reject('not-prone','Stand requires Prone'));
  return issues;
}
function actionIssues(state:readonly Combatant[],actionId:string,id:string):RuleIssue[]{
  return actionId===STAND?standIssues(state,id):actionId===RAISE_SHIELD?shieldIssues(state,id):[];
}
function mutate(state: Readonly<Combatant[]>, change: StateChange): Combatant[] {
  if (!actorFor(state, change.entityId)) throw Error('Missing mutation entity');
  if(change.type==='ground.move'){
    const actor=actorFor(state,change.entityId)!;
    const {x,y,zFt}=change.data;
    if(typeof x!=='number'||typeof y!=='number'||typeof zFt!=='number')throw Error('Invalid movement delta');
    const moved=state.map(c=>c.id===actor.id?{...c,x,y,zFt,conditions:removeCondition(c.conditions,'Taking Cover')}:
      {...c,conditions:c.conditions.filter(k=>!((k.name==='Grabbed'||k.name==='Restrained')&&k.sourceId===actor.id))});
    if(actor.side!=='enemy')return moved;
    const distance=getPf2eDistanceFt3D(Number(change.data.originX??actor.x),Number(change.data.originY??actor.y),Number(change.data.originZ??actor.zFt),x,y,zFt);
    return updateCombatantsWithEnemyIntel(moved,actor.id,intel=>({...intel,observedSpeedFt:Math.max(intel.observedSpeedFt??0,distance)}));
  }
  return state.map(c => {
    if (c.id !== change.entityId) return c;
    switch (change.type) {
      case 'actions.set': {
        const amount = change.data.remaining;
        if (typeof amount !== 'number' || !Number.isSafeInteger(amount) || amount < 0 || amount > c.actionsRemaining) throw Error('Invalid action debit');
        return { ...c, actionsRemaining: amount };
      }
      case 'action.spent': return { ...c, tandemBonusAction: change.data.tandem === true ? false : c.tandemBonusAction, quickenedAction:change.data.quickened===true?false:c.quickenedAction, quickTemperAvailable: false };
      case 'condition.stand': return {...c,conditions:removeCondition(removeCondition(c.conditions,'Prone'),'Taking Cover')};
      case 'shield.raise': return { ...c, conditions: addOrUpdateCondition(c.conditions,
        { name: 'Shield Raised', durationRounds: 1, expiresOnId: c.id, expiresAt: 'start' }) };
      default: throw Error('Unsupported pilot mutation ' + change.type);
    }
  });
}
const effects = new EffectRegistry<Combatant[]>();
effects.register({
  type: 'shield.raise',
  validate: (state, invocation) => shieldIssues(state, invocation.action.context.actorId),
  begin: (state, invocation) => {
    const actorId = invocation.action.context.actorId;
    if (shieldIssues(state, actorId).length) throw Error('Shield no longer available');
    return { status: 'continue',
      changes: [{ id: invocation.occurrenceId, entityId: actorId, type: 'shield.raise', source, data: {} }],
      events: [], trace: [{ phase: 'effect', ruleId: invocation.effect.id, outcome: 'applied', detail: 'Shield raised until next turn start', source }] };
  },
});
effects.register({
  type:'condition.stand',
  validate:(state,invocation)=>standIssues(state,invocation.action.context.actorId),
  begin:(state,invocation)=>{
    const {context}=invocation.action;
    if(standIssues(state,context.actorId).length)throw Error('Stand no longer legal');
    return {status:'continue',
      changes:[{id:invocation.occurrenceId,entityId:context.actorId,type:'condition.stand',source:standSource,data:{}}],
      events:[],trace:[{phase:'effect',ruleId:invocation.effect.id,outcome:'applied',detail:'Removed Prone',source:standSource}]};
  },
});
function createResolver(geometry?:GroundGeometry){
const localEffects=new EffectRegistry<Combatant[]>();
// Share non-movement handlers with the existing registry through its ports.
// The separate movement registry is geometry-scoped, not a second state owner.
localEffects.register(createMovementWindowHandler<Combatant[]>({
  path:(_state,invocation)=>{
    const f=invocation.action.context.facts,raw=f['movement.path'],cost=f['movement.cost'];
    if(!geometry||f['movement.route']!=='resolver'||!Array.isArray(raw)||typeof cost!=='number')return null;
    const points:MovementPoint[]=[];
    for(const key of raw){
      if(typeof key!=='string')return null;
      const [x,y]=key.split(',').map(Number);
      points.push({x,y,zFt:getTileElevationFt(x,y,geometry.tileMap)});
    }
    return {points,cost,suppressReactions:f['movement.suppressReactions']===true};
  },
  position:(state,id)=>actorFor(state,id),
  canContinue:(state,invocation,next)=>{
    const actor=actorFor(state,invocation.action.context.actorId);
    if(!actor||!geometry||cannotAct(actor)||actor.conditions.some(c=>['Prone','Stunned','Immobilized','Grabbed','Restrained'].includes(c.name)))return false;
    const tile=geometry.tileMap.get(tileKey(next.x,next.y));
    if(tile?.terrain==='wall'||tile?.terrain==='hazard')return false;
    // Passing through friendly spaces is legal; ending there was rejected by path preflight.
    return !state.some(c=>!c.defeated&&c.id!==actor.id&&(c.side==='enemy')!==(actor.side==='enemy')&&c.x===next.x&&c.y===next.y);
  },
  move:(_state,invocation,from,to,index,path)=>[{
    id:invocation.occurrenceId+':square:'+index,type:'ground.move',entityId:invocation.action.context.actorId,source:invocation.action.definition.source,
    data:{...to,fromX:from.x,fromY:from.y,originX:path.points[0].x,originY:path.points[0].y,originZ:path.points[0].zFt,cost:path.cost},
  }],
  candidates:(state,action,event)=>{
    const actor=actorFor(state,action.context.actorId);
    if(!actor||!geometry)return [];
    // Until a production pure Strike provider is connected, threatened routes
    // remain legacy-owned. Unexpected eligibility fails closed, not silently skipped.
    const candidates=reactiveStrikeCandidates(actor,actor,state,'departure',(r,p)=>!checkLineAndCover(r.x,r.y,p.x,p.y,geometry.tileMap).blocked);
    if(candidates.length)throw Error('Reactive Strike execution not migrated');
    return [];
  },
  beginReaction:()=>{throw Error('Reactive Strike execution not migrated');},
  resumeReaction:()=>{throw Error('Reactive Strike continuation not migrated');},
  mutate,
}));
const ordinary=effects.ports(mutate),movement=localEffects.ports(mutate);
const isMovement=(action:PreparedAction)=>action.definition.id===STEP||action.definition.id===STRIDE;
const ports: ResolverPorts<Combatant[]> = {
  context: (state,d,r)=>{
    const facts:Record<string,import('../core/contracts').Json>={};
    if(d.id===STEP||d.id===STRIDE){
      const x=r.choices?.x,y=r.choices?.y;
      if(geometry&&typeof x==='number'&&typeof y==='number'){
        const plan=planGroundMovement(state,r.actorId,d.id===STEP?'step':'stride',x,y,geometry);
        facts['movement.route']=plan.route;
        if(plan.route==='resolver')Object.assign(facts,{'movement.x':plan.x,'movement.y':plan.y,'movement.z':plan.zFt,
          'movement.fromX':plan.fromX,'movement.fromY':plan.fromY,'movement.cost':plan.cost,'movement.path':plan.path,'movement.suppressReactions':plan.suppressReactions});
      }
    }
    return {actorId:r.actorId,targetIds:r.targetIds,actionId:d.id,source:d.source,traits:d.traits,options:[],facts};
  },
  contribute: (_state, _d, context, phase) => contributeActionTraits(context, phase),
  validate: (state, action) => {
    const actor = actorFor(state, action.context.actorId);
    const errors = actionIssues(state, action.definition.id, action.context.actorId);
    if (actor && !payment(state, actor,action.definition.id)) errors.push({code:'no-actions',ruleId:action.definition.id,source:action.definition.source,message:'Insufficient eligible actions'});
    return errors;
  },
  pay: (state, action: PreparedAction): readonly StateChange[] => {
    const actor = actorFor(state, action.context.actorId);
    const paid = actor && payment(state, actor,action.definition.id);
    if (!actor || !paid || action.costs.length !== 1 || action.costs[0].amount !== 1 || action.costs[0].resource !== 'actions')
      throw Error('Invalid pilot cost');
    const id = action.context.instance!.id;
    const source = action.definition.source;
    return [
      { id: id + ':pool', type: 'actions.set', entityId: paid.ownerId, source, data: { remaining: paid.regular } },
      { id: id + ':spent', type: 'action.spent', entityId: actor.id, source, data: { tandem: paid.tandem,quickened:paid.quickened } },
    ];
  },
  mutate,
  effectSupport:(state,action)=>(isMovement(action)?movement:ordinary).effectSupport!(state,action),
  resolvePhased:(state,action,random)=>(isMovement(action)?movement:ordinary).resolvePhased!(state,action,random),
  resumeResolution:(state,action,continuation,decision,random)=>(isMovement(action)?movement:ordinary).resumeResolution!(state,action,continuation,decision,random),
  onStart: () => ({ status: 'continue', changes: [], events: [], trace: [] }),
  resolve: () => { throw Error('Registered effects are the only pilot executor'); },
};
return new ActionResolver(registry, ports, 'combatant-pilot-v3');
}
const resolver=createResolver();
const ownership = new Map([[RAISE_SHIELD, 'resolver' as const],[STAND,'resolver' as const],[STEP,'resolver' as const],[STRIDE,'resolver' as const]]);
const random = { next: (): number => { throw Error('Synchronous basic actions must not roll'); } };
export function shieldRequest(id: string, actorId: string): ActionRequest {
  return { id, actorId, actionId: RAISE_SHIELD, targetIds: [] };
}
export function standRequest(id:string,actorId:string):ActionRequest{
  return {id,actorId,actionId:STAND,targetIds:[]};
}
export function moveRequest(id:string,actorId:string,mode:GroundMoveMode,x:number,y:number):ActionRequest{
  return {id,actorId,actionId:mode==='step'?STEP:STRIDE,targetIds:[],choices:{x,y}};
}
export function previewBasicAction(snapshot: CombatantSnapshot, request: ActionRequest,geometry?:GroundGeometry) {
  return createLegacyAdapter(new MemoryRuleSnapshotStore(snapshot), geometry?createResolver(geometry):resolver, ownership).preview(request);
}
export function executeBasicAction(snapshot: CombatantSnapshot, request: ActionRequest, expectedRevision: number,geometry?:GroundGeometry): CombatantSnapshot {
  const store = new MemoryRuleSnapshotStore(snapshot);
  const result = createLegacyAdapter(store, geometry?createResolver(geometry):resolver, ownership).dispatch(request, expectedRevision, random);
  return result.route === 'resolver' && result.result.status === 'completed' ? store.read() : snapshot;
}
