import {planMidTurnStunSettlement,applyMidTurnStunSettlement} from './combatTurnSettlement';
import {reconcileCombatTemporaryHp} from './combatTemporaryHp';
import {settleStandConditions} from './conditionRecoveryActions';
import { POINT_BLANK_STANCE, pointBlankSource, pointBlankPlan, EVERSTAND_STANCE, everstandSource, everstandPlan, AGILE_SHIELD_GRIP, agileGripSource, agileGripAvailable } from './fighterStances';
import { EXPLOIT_VULNERABILITY, exploitDefinition, createExploitHandler, applyExploitChange, FLING_MAGIC, flingMagicDefinition, createWandHandler, applyWandChange, DRINK_CHALICE, drinkChaliceDefinition, createChaliceHandler, applyChaliceChange } from './thaumaturgeActions';
import { duelingParryWeapon, twinParryWeapons } from '../../playerRules';
import { CLASS_STANCE_EFFECT, classStanceDefinitions, classStanceActionIds, createClassStanceHandler, applyClassStanceChange, classStancePlan } from './classStanceActions';
import { classStanceFromActionId } from '../../earlyClassFeatures';
import { GOBLIN_SONG, CATFOLK_DANCE, GRASPING_REACH, SCAMPER, ancestryActionIds, goblinSongDefinition, catfolkDanceDefinition, graspingReachDefinition, scamperDefinition, createGoblinSongHandler, createCatfolkDanceHandler, createGraspingReachHandler, createScamperHandler, applyAncestryActionChange, goblinSongRequest, catfolkDanceRequest, graspingReachRequest, scamperRequest } from './ancestryActions';
import { diagonalSteps } from '../combat/gridGeometry';
import { SUDDEN_CHARGE, suddenChargeDefinition, createSuddenChargeHandler, type ChargeSelection } from './suddenCharge';
import { RUNNING_RELOAD, runningReloadDefinition, createRunningReloadHandler } from './runningReload';
import { QUICK_DRAW, quickDrawDefinition, createQuickDrawHandler } from './quickDraw';
import { LIGHTNING_SWAP, equipmentActionIds, equipmentActionDefinitions, createEquipmentHandler, applyEquipmentChange, type EquipmentActionId, type EquipmentSelection } from './equipmentActions';
import { combatContextOptions } from './combatContextOptions';
import {ACTIVATE_DEFENSES,clockworkDefenseDefinition,createClockworkDefenseHandler,applyClockworkDefense,reconcileClockworkPlates} from './clockworkSoldier';
import {BOSUN_COMMAND,bosunCommandDefinition,createBosunCommandHandler,applyBosunCommandChange} from './bosunCommand';
import {PACK_SEEK,packSeekDefinition,createPackSeekHandler,applyPackSeekChange} from './packAnimalSeek';
import {MORAY_PHARYNGEAL_JAWS,morayJawsDefinition,createMorayJawsHandler,applyMorayJaws} from './morayJaws';
import {WOLF_WORRY,wolfWorryDefinition,MIST_CONSTRICT,mistConstrictDefinition,createMistConstrictHandler,applyMistConstrict} from './monsterConstrict';
import {MONSTER_GRAB,monsterGrabDefinition,createMonsterGrabHandler,applyMonsterGrab,reconcileReviewedMonsterHolds} from './monsterGrab';
import {WOLF_KNOCKDOWN,wolfKnockdownDefinition,createWolfKnockdownHandler,applyWolfKnockdownChange} from './packAnimals';
import {ASTRAL_POUNCE,astralPounceDefinition,createAstralPounceHandler} from './astralPounce';
import {ASTRAL_BLINK,astralBlinkDefinition,createAstralBlinkHandler,applyAstralBlinkChange} from './astralBlink';
import {HEFT_CRATE,CRATE_TERRAIN_CHANGE,projectBattlefieldTiles} from './battlefieldObjects';
import {heftCrateDefinition,createHeftCrateHandler,applyHeftCrateChange} from './dockhandHeftCrate';
import {GUARD_RELOAD,guardReloadDefinition,createGuardReloadHandler,applyGuardReload} from './guardWeapons';
import {DOCKHAND_DRAW_BOTTLE,dockhandBottleDrawDefinition,createDockhandBottleDrawHandler,applyDockhandBottleDraw} from './dockhandBottle';
import {DOCKHAND_SWIG,dockhandSwigDefinition,createDockhandSwigHandler,applyDockhandSwigChange} from './dockhandSwig';
import {WISP_FEED,wispFeedDefinition,createWispFeedHandler,applyWispFeedChange,wispGoDarkDefinition,createWispGoDarkHandler,applyWispGoDarkChange} from './wispAbilities';
import {WISP_DARK,afterWispMove} from './wispVisibility';
import { pairedActivityIds,pairedActionId,pairedActivityDefinition,createPairedActivityHandler,type PairedActivityId } from './pairedActivities';
import { COMBAT_RULESET_VERSION } from './encounterCheckpoint';
import { createStrikeWindows, beginStrikePhase, resumeStrikePhase, defensiveCandidates, applyDefensiveReaction } from './strikeWindows';
import { STRIKE, EXACTING_STRIKE, HUNTERS_AIM, huntersAimAvailable, UNITED_ASSAULT, COMBAT_ASSESSMENT, BRUTISH_SHOVE, DRAGGING_STRIKE, COMBAT_GRAB, ASSISTING_SHOT, VICIOUS_SWING, INTIMIDATING_STRIKE, SNAGGING_STRIKE, LUNGE_STRIKE, snaggingStrikeAvailable, intimidatingStrikeAvailable, viciousSwingAvailable, exactingStrikeAvailable, strikeSource, strikePilotIssues, applyStrikeChange } from './atomicStrike';
import { planCombatActionDebit } from './combatActionDebit';
import type { RandomSource, ReactionDecision, RuleEvent, ReactionChoice } from '../core/contracts';
import { createMovementWindowHandler, type MovementPoint } from './movementWindows';
import { getTileElevationFt, tileKey } from '../../combatEngine';
import { reviewedFlySpeed } from '../combat/reachability';
import { reactiveStrikeCandidates } from './legacyReactiveStrike';
import { checkCreatureLine, footprintFits, footprintsOverlap, occupiedSquareKeys, canTransitCreature, canShareFootprint, canStandInFootprint, footprintStepFits } from '../../combatEngine';
import { planGroundMovement, type GroundGeometry, type GroundMoveMode, type BoardMoveMode } from './groundMovement';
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
import { combatActionRestrictions } from './combatConditionProjection';
import { createLegacyAdapter } from './legacyAdapter';
import { creatureDistanceFt } from '../combat/gridGeometry';
import { reconcileReachBoundConditions } from '../combat/conditionState';

// The synchronous pilot owns combatant state only. Legacy reaction windows,
// encounter geometry, and persistence remain outside this boundary.
export type CombatantSnapshot = RuleSnapshot<Combatant[]>;
export const DEVOTED_GUARDIAN='feat:devoted-guardian';
const devotedSource={id:DEVOTED_GUARDIAN,kind:'feat',name:'Devoted Guardian'} as const;
function devotedGuardianReady(actor:Combatant|undefined,target:Combatant|undefined){
 return !!actor&&!!target&&actor.id!==target.id&&actor.side==='pc'&&!target.defeated&&
  (target.side!=='enemy')&&!cannotAct(actor)&&!!actor.shield&&actor.shieldHeld===true&&!isShieldBroken(actor.shield)&&hasCondition(actor,'Shield Raised')&&
  creatureDistanceFt(actor,target)<=5&&actor.level>=2&&!!actor.feats?.some(f=>f.name.trim().toLowerCase()==='devoted guardian'&&f.level<=actor.level);
}
export const RAISE_SHIELD = 'basic:raise-shield';
export const STAND = 'basic:stand';
export const STEP='basic:step', STRIDE='basic:stride', FLY='basic:fly', CRAWL='basic:crawl';
const movementMode=(id:string):BoardMoveMode=>id===STEP?'step':id===FLY?'fly':id===CRAWL?'crawl':'stride';
const source = { id: RAISE_SHIELD, kind: 'basic', name: 'Raise a Shield' } as const;
const definition: ActionDefinition = {
  id: RAISE_SHIELD, source, automation: 'automated', traits: { action: [] },
  costs: [{ id: 'raise-shield:action', resource: 'actions', amount: 1 }],
  target: { min: 0, max: 0, kind: 'self' },
  effects: [{ id: 'raise-shield:benefit', type: 'shield.raise', data: {} }],
};
const registry = new RuleRegistry();
registry.registerAction(definition);
registry.registerAction({id:DEVOTED_GUARDIAN,source:devotedSource,automation:'automated',traits:{action:[]},
 costs:[{id:DEVOTED_GUARDIAN+':action',resource:'actions',amount:1}],target:{min:1,max:1,kind:'creature'},effects:[{id:DEVOTED_GUARDIAN+':ward',type:'shield.devoted-guardian',data:{}}]});
 registry.registerAction({id:EVERSTAND_STANCE,source:everstandSource,automation:'automated',traits:{action:[{id:'stance'}]},
 costs:[{id:EVERSTAND_STANCE+':action',resource:'actions',amount:1}],target:{min:0,max:0,kind:'self'},effects:[{id:EVERSTAND_STANCE+':activate',type:'stance.everstand',data:{}}]});
 registry.registerAction({id:AGILE_SHIELD_GRIP,source:agileGripSource,automation:'automated',traits:{action:[]},
 costs:[{id:AGILE_SHIELD_GRIP+':action',resource:'actions',amount:1}],target:{min:0,max:0,kind:'self'},effects:[{id:AGILE_SHIELD_GRIP+':activate',type:'shield.agile-grip',data:{}}]});
 export function fighterShieldGripRequest(id:string,actorId:string,stance:boolean):ActionRequest{return {id,actorId,actionId:stance?EVERSTAND_STANCE:AGILE_SHIELD_GRIP,targetIds:[]};}
 registry.registerAction({id:POINT_BLANK_STANCE,source:pointBlankSource,automation:'automated',traits:{action:[{id:'stance'}]},
 costs:[{id:POINT_BLANK_STANCE+':action',resource:'actions',amount:1}],target:{min:0,max:0,kind:'self'},effects:[{id:POINT_BLANK_STANCE+':activate',type:'stance.point-blank',data:{}}]});
for(const d of classStanceDefinitions)registry.registerAction(d);
export function pointBlankStanceRequest(id:string,actorId:string):ActionRequest{return {id,actorId,actionId:POINT_BLANK_STANCE,targetIds:[]};}
export const DUELING_PARRY='feat:dueling-parry';
const parrySource={id:DUELING_PARRY,kind:'feat',name:'Dueling Parry'} as const;
registry.registerAction({id:DUELING_PARRY,source:parrySource,automation:'automated',traits:{action:[]},
 costs:[{id:DUELING_PARRY+':action',resource:'actions',amount:1}],target:{min:0,max:0,kind:'self'},
 effects:[{id:DUELING_PARRY+':benefit',type:'parry.activate',data:{}}]});
export function duelingParryRequest(id:string,actorId:string):ActionRequest{
 return {id,actorId,actionId:DUELING_PARRY,targetIds:[]};
}
export const TWIN_PARRY='feat:twin-parry';
const twinParrySource={id:'feats:Y8LHfkzGyOhPlUou',kind:'feat',name:'Twin Parry'} as const;
registry.registerAction({id:TWIN_PARRY,source:twinParrySource,automation:'automated',traits:{action:[]},
 costs:[{id:TWIN_PARRY+':action',resource:'actions',amount:1}],target:{min:0,max:0,kind:'self'},
 effects:[{id:TWIN_PARRY+':benefit',type:'parry.twin',data:{}}]});
export function twinParryRequest(id:string,actorId:string):ActionRequest{
 return {id,actorId,actionId:TWIN_PARRY,targetIds:[]};
}
const standSource = { id: STAND, kind: 'basic', name: 'Stand' } as const;
registry.registerAction({
  id: STAND, source: standSource, automation: 'automated', traits: { action: [{id:'move'}] },
  costs: [{id:'stand:action',resource:'actions',amount:1}],
  target: {min:0,max:0,kind:'self'},
  effects: [{id:'stand:benefit',type:'condition.stand',data:{}}],
});
for(const [id,name] of [[STEP,'Step'],[STRIDE,'Stride'],[FLY,'Fly'],[CRAWL,'Crawl']] as const){
  registry.registerAction({id,source:{id,kind:'basic',name},automation:'automated',traits:{action:[{id:'move'}]},
    costs:[{id:id+':action',resource:'actions',amount:1}],target:{min:0,max:0,kind:'self'},
    effects:[{id:id+':movement',type:'ground.move',data:{}}]});
}
registry.registerAction({id:STRIKE,source:strikeSource,automation:'automated',traits:{action:[{id:'attack'}]},
 costs:[{id:'strike:action',resource:'actions',amount:1}],target:{min:1,max:1,kind:'creature'},
 effects:[{id:'strike:resolve',type:'strike.resolve',data:{}}]});
registry.registerAction({id:EXACTING_STRIKE,source:{id:EXACTING_STRIKE,kind:'feat',name:'Exacting Strike'},automation:'automated',traits:{action:[{id:'attack'},{id:'press'}]},
 costs:[{id:EXACTING_STRIKE+':action',resource:'actions',amount:1}],target:{min:1,max:1,kind:'creature'},
 effects:[{id:EXACTING_STRIKE+':resolve',type:'strike.resolve',data:{}}]});
registry.registerAction({id:UNITED_ASSAULT,source:{id:UNITED_ASSAULT,kind:'feat',name:'United Assault'},automation:'automated',traits:{action:[{id:'attack'},{id:'flourish'}]},
 costs:[{id:UNITED_ASSAULT+':action',resource:'actions',amount:1}],target:{min:1,max:1,kind:'creature'},effects:[{id:UNITED_ASSAULT+':resolve',type:'strike.resolve',data:{}}]});
 registry.registerAction({id:COMBAT_ASSESSMENT,source:{id:COMBAT_ASSESSMENT,kind:'feat',name:'Combat Assessment'},automation:'automated',traits:{action:[{id:'attack'}]},
 costs:[{id:COMBAT_ASSESSMENT+':action',resource:'actions',amount:1}],target:{min:1,max:1,kind:'creature'},effects:[{id:COMBAT_ASSESSMENT+':resolve',type:'strike.resolve',data:{}}]});
 for(const [id,name] of [[BRUTISH_SHOVE,'Brutish Shove'],[DRAGGING_STRIKE,'Dragging Strike']] as const)
  registry.registerAction({id,source:{id,kind:'feat',name},automation:'automated',traits:{action:[{id:'attack'},{id:'press'}]},
   costs:[{id:id+':action',resource:'actions',amount:1}],target:{min:1,max:1,kind:'creature'},effects:[{id:id+':resolve',type:'strike.resolve',data:{}}]});
 registry.registerAction({id:COMBAT_GRAB,source:{id:COMBAT_GRAB,kind:'feat',name:'Combat Grab'},automation:'automated',traits:{action:[{id:'attack'},{id:'press'}]},
 costs:[{id:COMBAT_GRAB+':action',resource:'actions',amount:1}],target:{min:1,max:1,kind:'creature'},
 effects:[{id:COMBAT_GRAB+':resolve',type:'strike.resolve',data:{}}]});
 registry.registerAction({id:ASSISTING_SHOT,source:{id:ASSISTING_SHOT,kind:'feat',name:'Assisting Shot'},automation:'automated',traits:{action:[{id:'attack'},{id:'press'}]},
 costs:[{id:ASSISTING_SHOT+':action',resource:'actions',amount:1}],target:{min:1,max:1,kind:'creature'},
 effects:[{id:ASSISTING_SHOT+':resolve',type:'strike.resolve',data:{}}]});
 registry.registerAction({id:VICIOUS_SWING,source:{id:VICIOUS_SWING,kind:'feat',name:'Vicious Swing'},automation:'automated',traits:{action:[{id:'attack'},{id:'flourish'}]},
 costs:[{id:VICIOUS_SWING+':action',resource:'actions',amount:2}],target:{min:1,max:1,kind:'creature'},
 effects:[{id:VICIOUS_SWING+':resolve',type:'strike.resolve',data:{}}]});
registry.registerAction({id:INTIMIDATING_STRIKE,source:{id:'feats:lkcM4V3VDAtjlR9P',kind:'feat',name:'Intimidating Strike'},automation:'automated',traits:{action:[{id:'attack'},{id:'fear'},{id:'emotion'},{id:'mental'}]},
 costs:[{id:INTIMIDATING_STRIKE+':action',resource:'actions',amount:2}],target:{min:1,max:1,kind:'creature'},
 effects:[{id:INTIMIDATING_STRIKE+':resolve',type:'strike.resolve',data:{}}]});
registry.registerAction({id:SNAGGING_STRIKE,source:{id:'feats:mWCiu9Hl1WxajSLa',kind:'feat',name:'Snagging Strike'},automation:'automated',traits:{action:[{id:'attack'}]},
 costs:[{id:SNAGGING_STRIKE+':action',resource:'actions',amount:1}],target:{min:1,max:1,kind:'creature'},
 effects:[{id:SNAGGING_STRIKE+':resolve',type:'strike.resolve',data:{}}]});
registry.registerAction({id:LUNGE_STRIKE,source:{id:'feats:rTkr1EqpAN6YtnAh',kind:'feat',name:'Lunge (Strike)'},automation:'automated',traits:{action:[{id:'attack'}]},
 costs:[{id:LUNGE_STRIKE+':action',resource:'actions',amount:1}],target:{min:1,max:1,kind:'creature'},
 effects:[{id:LUNGE_STRIKE+':resolve',type:'strike.resolve',data:{}}]});
registry.registerAction({id:HUNTERS_AIM,source:{id:HUNTERS_AIM,kind:'feat',name:"Hunter's Aim"},automation:'automated',traits:{action:[{id:'concentrate'}]},
 costs:[{id:HUNTERS_AIM+':action',resource:'actions',amount:2}],target:{min:1,max:1,kind:'creature'},
 effects:[{id:HUNTERS_AIM+':resolve',type:'strike.resolve',data:{}}]});
for(const id of pairedActivityIds)registry.registerAction(pairedActivityDefinition(id));
for(const definition of equipmentActionDefinitions)registry.registerAction(definition);
registry.registerAction(exploitDefinition);
registry.registerAction(flingMagicDefinition);
registry.registerAction(drinkChaliceDefinition);
registry.registerAction(quickDrawDefinition);
registry.registerAction(runningReloadDefinition);
registry.registerAction(suddenChargeDefinition);
registry.registerAction(bosunCommandDefinition);
registry.registerAction(clockworkDefenseDefinition);
registry.registerAction(dockhandSwigDefinition);
registry.registerAction(dockhandBottleDrawDefinition);
registry.registerAction(guardReloadDefinition);
registry.registerAction(heftCrateDefinition);
registry.registerAction(astralBlinkDefinition);
registry.registerAction(astralPounceDefinition);
registry.registerAction(wolfKnockdownDefinition);
registry.registerAction(monsterGrabDefinition);
registry.registerAction(mistConstrictDefinition);
registry.registerAction(wolfWorryDefinition);
registry.registerAction(morayJawsDefinition);
registry.registerAction(packSeekDefinition);
registry.registerAction(wispFeedDefinition);
registry.registerAction(wispGoDarkDefinition);
registry.registerAction(goblinSongDefinition);
registry.registerAction(catfolkDanceDefinition);
registry.registerAction(graspingReachDefinition);
registry.registerAction(scamperDefinition);
const issue = (code: string, message: string): RuleIssue => ({ code, ruleId: RAISE_SHIELD, message, source });
const actorFor = (state: readonly Combatant[], id: string) => state.find(c => c.id === id);

export function initialCombatantSnapshot(state: Combatant[]): CombatantSnapshot {
  return { revision: 0, state, receipts: [] };
}

/** All existing board combatant writes advance the same revision. Pending
 * resolver transactions may not be bypassed. No legacy action is authorized here. */
export function updateLegacyCombatants(snapshot: CombatantSnapshot, update: (state: Combatant[]) => Combatant[]): CombatantSnapshot {
  if (snapshot.pending) return snapshot;
  const updated = update(snapshot.state);
  if(updated===snapshot.state)return snapshot;
  const state=reconcileReachBoundConditions(reconcileClockworkPlates(reconcileReviewedMonsterHolds(snapshot.state,updated))).map(reconcileCombatTemporaryHp);
  return { ...snapshot, state, revision: snapshot.revision + 1 };
}

function payment(state: readonly Combatant[], actor: Combatant,actionId:string,cost=1) {
  const paid=planCombatActionDebit(state,actor.id,cost,0,actionId);
  const owner=paid&&actorFor(state,paid.ownerId);
  return paid&&owner?{ownerId:owner.id,regular:owner.actionsRemaining-paid.regularCost,tandem:paid.useTandem,quickened:paid.useQuickened}:null;
}
function shieldIssues(state: readonly Combatant[], id: string): RuleIssue[] {
  const actor = actorFor(state, id);
  if (!actor) return [issue('missing-actor', 'Actor no longer exists')];
  if (combatActionRestrictions(actor,{id:'raise-shield',traits:[]}).length || hasCondition(actor, 'Confused') || hasCondition(actor, 'Fleeing'))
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
  if(hasCondition(actor,'Confused')||hasCondition(actor,'Fleeing'))
    return [reject('cannot-act','Actor cannot voluntarily Stand')];
  const issues=combatActionRestrictions(actor,{id:'stand',traits:['move']})
    .map(r=>reject('condition:'+r.condition,r.reason));
  if(!hasCondition(actor,'Prone'))issues.push(reject('not-prone','Stand requires Prone'));
  if(!canStandInFootprint(actor,state))issues.push(reject('occupied-space','Cannot Stand while another creature occupies your space. Crawl or Shove first.'));
  return issues;
}
function parryIssues(state:readonly Combatant[],id:string):RuleIssue[]{
 const actor=actorFor(state,id);
 const reject=(message:string):RuleIssue[]=>[{code:'dueling-parry-unavailable',ruleId:DUELING_PARRY,source:parrySource,message}];
 if(!actor||actor.side!=='pc'||actor.level<2||!actor.feats?.some(f=>f.name.trim().toLowerCase()==='dueling parry'&&f.level<=actor.level))return reject('Acquired Dueling Parry required');
 if(combatActionRestrictions(actor,{id:DUELING_PARRY,traits:[]}).length||hasCondition(actor,'Confused')||hasCondition(actor,'Fleeing'))return reject('Cannot voluntarily parry');
 if(!duelingParryWeapon(actor))return reject('Wield a single one-handed melee weapon and nothing else');
 if(hasCondition(actor,'Dueling Parry'))return reject('Already parrying');
 return [];
}
function twinParryIssues(state:readonly Combatant[],id:string):RuleIssue[]{
 const actor=actorFor(state,id);
 const reject=(message:string):RuleIssue[]=>[{code:'twin-parry-unavailable',ruleId:TWIN_PARRY,source:twinParrySource,message}];
 if(!actor||actor.side!=='pc'||actor.level<4||!actor.feats?.some(f=>f.name.trim().toLowerCase()==='twin parry'&&f.level<=actor.level))return reject('Acquired Twin Parry required');
 if(combatActionRestrictions(actor,{id:TWIN_PARRY,traits:[]}).length||hasCondition(actor,'Confused')||hasCondition(actor,'Fleeing'))return reject('Cannot voluntarily parry');
 if(!twinParryWeapons(actor))return reject('Wield two melee weapons, one in each hand');
 if(hasCondition(actor,'Twin Parry'))return reject('Already parrying');
 return [];
}
function actionIssues(state:readonly Combatant[],actionId:string,id:string):RuleIssue[]{
  return actionId===STAND?standIssues(state,id):actionId===RAISE_SHIELD?shieldIssues(state,id):actionId===DUELING_PARRY?parryIssues(state,id):actionId===TWIN_PARRY?twinParryIssues(state,id):[];
}
function mutate(state: Readonly<Combatant[]>, change: StateChange): Combatant[] {
  return reconcileReachBoundConditions(reconcileClockworkPlates(reconcileReviewedMonsterHolds(state,mutateRaw(state,change)))).map(reconcileCombatTemporaryHp);
}
function mutateRaw(state: Readonly<Combatant[]>, change: StateChange): Combatant[] {
  if (!actorFor(state, change.entityId)) throw Error('Missing mutation entity');
  if(change.type==='combat.midturn-stun')return applyMidTurnStunSettlement(state,change);
  if(change.type==='clockwork.defense')return applyClockworkDefense(state,change);
  if(change.type==='pack.seek')return applyPackSeekChange(state,change);
  if(change.type==='moray.pharyngeal-jaws')return applyMorayJaws(state,change);
  if(change.type==='mist.constrict'||change.type==='wolf.worry')return applyMistConstrict(state,change);
  if(change.type==='monster.grab')return applyMonsterGrab(state,change);
  if(change.type==='wolf.knockdown')return applyWolfKnockdownChange(state,change);
  if(change.type==='stalker.blink')return applyAstralBlinkChange(state,change);
  if(change.type==='wisp.dark')return applyWispGoDarkChange(state,change);
  if(change.type==='wisp.feed')return applyWispFeedChange(state,change);
  if(change.type===CRATE_TERRAIN_CHANGE||change.type==='dockhand.crate-damage')return applyHeftCrateChange(state,change);
  if(change.type==='guard.crossbow-reload')return applyGuardReload(state,change);
  if(change.type==='dockhand.bottle-draw')return applyDockhandBottleDraw(state,change);
  if(change.type==='dockhand.swig')return applyDockhandSwigChange(state,change);
  if(change.type.startsWith('bosun.command-'))return applyBosunCommandChange(state,change);
  if(change.type.startsWith('thaumaturge.wand-'))return applyWandChange(state,change);
  if(change.type==='thaumaturge.chalice')return applyChaliceChange(state,change);
  if(change.type==='thaumaturge.exploit')return applyExploitChange(state,change);
  if(change.type.startsWith('ancestry.'))return applyAncestryActionChange(state,change);
  if(change.type==='shield.devoted-guardian'){
    const a=actorFor(state,change.entityId),t=typeof change.data.targetId==='string'?actorFor(state,change.data.targetId):undefined;
    if(!a||!t||!devotedGuardianReady(a,t))throw Error('Devoted Guardian ward unavailable');
    const value=a.shield!.name.trim().toLowerCase()==='tower shield'?2:1;
    return state.map(c=>{const conditions=c.conditions.filter(k=>k.name!=='Devoted Guardian'||k.sourceId!==a.id);return c.id===t.id?{...c,conditions:addOrUpdateCondition(conditions,{name:'Devoted Guardian',value,sourceId:a.id,durationRounds:1,expiresOnId:a.id,expiresAt:'start'})}:conditions.length!==c.conditions.length?{...c,conditions}:c;});
  }
  if(change.type==='equipment.change'||change.type==='equipment.swap-flourish'||change.type==='equipment.cover'||change.type==='equipment.diversion')return applyEquipmentChange(state,change);
  if(change.type.startsWith('strike.'))return applyStrikeChange(state,change);
  if(change.type==='ground.move'){
    const actor=actorFor(state,change.entityId)!;
    const {x,y,zFt}=change.data;
    if(typeof x!=='number'||typeof y!=='number'||typeof zFt!=='number')throw Error('Invalid movement delta');
    const moved=state.map(c=>c.id===actor.id?{...c,x,y,zFt,diagonalStepsThisTurn:diagonalSteps(c)+Number(c.x!==x&&c.y!==y),conditions:afterWispMove(c,removeCondition(c.conditions,'Taking Cover'))}:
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
      case 'action.spent': return { ...c, lastRaiseShieldAction:false,combatAssessmentOffer:undefined, tandemBonusAction: change.data.tandem === true ? false : c.tandemBonusAction, quickenedAction:change.data.quickened===true?false:c.quickenedAction, quickTemperAvailable: false, ...(c.side==='enemy'&&change.source.id!==WOLF_KNOCKDOWN&&change.source.id!==MONSTER_GRAB?{lastStrikeHit:undefined}:{}) };
      case 'condition.stand': return {...c,conditions:settleStandConditions(c.conditions)};
      case 'stance.everstand': {
        const planned=everstandPlan(c,true);
        if(!planned.ok)throw Error(planned.reason);
        return {...c,stanceState:planned.state,shieldAgileGrip:false,freeHands:0};
      }
      case 'shield.agile-grip': {
        if(!agileGripAvailable(c))throw Error('Agile Shield Grip unavailable');
        return {...c,shieldAgileGrip:!c.shieldAgileGrip};
      }
      case CLASS_STANCE_EFFECT: return applyClassStanceChange(c,change);
      case 'stance.point-blank': {
        const planned=pointBlankPlan(c,true);
        if(!planned.ok)throw Error(planned.reason);
        return {...c,stanceState:planned.state};
      }
      case 'parry.activate': {
        const weapon=duelingParryWeapon(c);
        if(!weapon||weapon.id!==change.data.weaponId)throw Error('Parry weapon unavailable');
        return {...c,conditions:addOrUpdateCondition(c.conditions,{name:'Dueling Parry',weaponId:weapon.id,durationRounds:1,expiresOnId:c.id,expiresAt:'start'})};
      }
      case 'parry.twin': {
        if(!twinParryWeapons(c))throw Error('Twin Parry weapons unavailable');
        return {...c,conditions:addOrUpdateCondition(c.conditions,{name:'Twin Parry',durationRounds:1,expiresOnId:c.id,expiresAt:'start'})};
      }
      case 'shield.raise': return { ...c, lastRaiseShieldAction:true, conditions: addOrUpdateCondition(c.conditions,
        { name: 'Shield Raised', durationRounds: 1, expiresOnId: c.id, expiresAt: 'start' }) };
      default: throw Error('Unsupported pilot mutation ' + change.type);
    }
  });
}
const effects = new EffectRegistry<Combatant[]>();
effects.register({type:'parry.activate',validate:(state,invocation)=>parryIssues(state,invocation.action.context.actorId),
 begin:(state,invocation)=>{
   const actorId=invocation.action.context.actorId,actor=actorFor(state,actorId);
   if(!actor||parryIssues(state,actorId).length)throw Error('Parry no longer available');
   return {status:'continue',changes:[{id:invocation.occurrenceId,entityId:actorId,type:'parry.activate',source:parrySource,data:{weaponId:duelingParryWeapon(actor)!.id}}],events:[],trace:[]};
 }});
effects.register({type:'parry.twin',validate:(state,invocation)=>twinParryIssues(state,invocation.action.context.actorId),
 begin:(state,invocation)=>{
   const actorId=invocation.action.context.actorId;
   if(twinParryIssues(state,actorId).length)throw Error('Twin Parry no longer available');
   return {status:'continue',changes:[{id:invocation.occurrenceId,entityId:actorId,type:'parry.twin',source:twinParrySource,data:{}}],events:[],trace:[]};
 }});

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
 localEffects.register({type:'stance.everstand',validate:(state,invocation)=>{
   const a=actorFor(state,invocation.action.context.actorId);
   const plan=a?everstandPlan(a,geometry?.strike?.turnOwnerId===a.id):undefined;
   return plan?.ok?[]:[{code:'stance-unavailable',ruleId:EVERSTAND_STANCE,source:everstandSource,message:plan&&!plan.ok?plan.reason:'Actor unavailable'}];
 },begin:(_state,invocation)=>({status:'continue',changes:[{id:invocation.occurrenceId,entityId:invocation.action.context.actorId,type:'stance.everstand',source:everstandSource,data:{}}],events:[],trace:[]})});
 localEffects.register({type:'shield.agile-grip',validate:(state,invocation)=>{
   const a=actorFor(state,invocation.action.context.actorId);
   return a&&agileGripAvailable(a)&&!cannotAct(a)&&geometry?.strike?.turnOwnerId===a.id?[]:[{code:'grip-unavailable',ruleId:AGILE_SHIELD_GRIP,source:agileGripSource,message:'Requires a held shield with boss or spikes in one hand'}];
 },begin:(_state,invocation)=>({status:'continue',changes:[{id:invocation.occurrenceId,entityId:invocation.action.context.actorId,type:'shield.agile-grip',source:agileGripSource,data:{}}],events:[],trace:[]})});
 localEffects.register({type:'stance.point-blank',validate:(state,invocation)=>{
   const a=actorFor(state,invocation.action.context.actorId);
   const plan=a?pointBlankPlan(a,geometry?.strike?.turnOwnerId===a.id):undefined;
   return plan?.ok?[]:[{code:'stance-unavailable',ruleId:POINT_BLANK_STANCE,source:pointBlankSource,message:plan&&!plan.ok?plan.reason:'Actor unavailable'}];
 },begin:(_state,invocation)=>({status:'continue',changes:[{id:invocation.occurrenceId,entityId:invocation.action.context.actorId,type:'stance.point-blank',source:pointBlankSource,data:{}}],events:[],trace:[]})});
localEffects.register({type:'shield.devoted-guardian',validate:(state,invocation)=>{
   const a=actorFor(state,invocation.action.context.actorId),t=actorFor(state,invocation.action.context.targetIds[0]);
   return a?.lastRaiseShieldAction===true&&devotedGuardianReady(a,t)&&geometry?.strike?.turnOwnerId===a.id?[]:[{code:'devoted-guardian-unavailable',ruleId:DEVOTED_GUARDIAN,source:devotedSource,message:'Requires an adjacent ally immediately after Raise a Shield on your turn'}];
 },begin:(_state,invocation)=>({status:'continue',changes:[{id:invocation.occurrenceId,entityId:invocation.action.context.actorId,type:'shield.devoted-guardian',source:devotedSource,data:{targetId:invocation.action.context.targetIds[0]}}],events:[],trace:[]})});
 localEffects.register(createEquipmentHandler(geometry,mutate));
localEffects.register(createExploitHandler(geometry,mutate));
localEffects.register(createWandHandler(geometry,mutate));
localEffects.register(createChaliceHandler(geometry,mutate));
localEffects.register(createQuickDrawHandler(geometry,mutate));
const strikeWindows=geometry?.strike?createStrikeWindows(geometry.strike):undefined;
if(geometry?.strike){localEffects.register(createClockworkDefenseHandler(geometry.strike));localEffects.register(createPackSeekHandler(geometry.strike));localEffects.register(createWolfKnockdownHandler(geometry.strike));localEffects.register(createMonsterGrabHandler(geometry.strike));localEffects.register(createMistConstrictHandler(geometry.strike));localEffects.register(createMistConstrictHandler(geometry.strike,WOLF_WORRY));localEffects.register(createMorayJawsHandler(geometry.strike));localEffects.register(createPairedActivityHandler(geometry.strike));localEffects.register(createBosunCommandHandler(geometry.strike));localEffects.register(createDockhandSwigHandler(geometry.strike));localEffects.register(createDockhandBottleDrawHandler(geometry.strike));localEffects.register(createGuardReloadHandler(geometry.strike));localEffects.register(createHeftCrateHandler(geometry.strike));localEffects.register(createAstralBlinkHandler(geometry.strike));localEffects.register(createWispFeedHandler(geometry.strike));localEffects.register(createWispGoDarkHandler(geometry.strike));localEffects.register(createGoblinSongHandler(geometry.strike));localEffects.register(createCatfolkDanceHandler(geometry.strike));localEffects.register(createGraspingReachHandler(geometry.strike));}
const candidatesFor=(state:readonly Combatant[],actorId:string,event:RuleEvent)=>{
  const actor=actorFor(state,actorId);
  if(!actor||!geometry||cannotAct(actor))return [];
  const candidates=reactiveStrikeCandidates(actor,actor,state,'departure',(r,p)=>!checkCreatureLine(r,{...actor,...p},geometry.tileMap).blocked);
  if(candidates.length&&!geometry.strike)throw Error('Reactive Strike execution not migrated');
  return candidates.map(({reactor,weapon})=>{
    if(strikePilotIssues(state,reactor.id,actor.id,weapon.id,geometry.strike!,'reaction',0).length)throw Error('Unsupported Reactive Strike');
    const choice:ReactionChoice={id:JSON.stringify([event.id,reactor.id,weapon.id]),eventId:event.id,reactorId:reactor.id,actionId:'reaction:reactive-strike'};
    return {choice,weapon};
  });
};
localEffects.register({
 type:'strike.resolve',
 validate:(state,invocation)=>{
   const a=invocation.action.context;
   const weaponId=a.facts['strike.weaponId'];
   const issues=!geometry?.strike||typeof weaponId!=='string'||a.targetIds.length!==1?['Strike geometry or weapon unavailable']:
     strikePilotIssues(state,a.actorId,a.targetIds[0],weaponId,geometry.strike,'ordinary',(a.actionId===VICIOUS_SWING||a.actionId===INTIMIDATING_STRIKE)?2:1,false,a.actionId);
   if(a.actionId===EXACTING_STRIKE){
     const actor=actorFor(state,a.actorId);
     if(!actor||!exactingStrikeAvailable(actor)||geometry?.strike?.turnOwnerId!==actor.id)issues.push('Exacting Strike requires an acquired feat, prior attack and own turn');
   }
   if(a.actionId===VICIOUS_SWING){
     const actor=actorFor(state,a.actorId);
     if(!actor||!viciousSwingAvailable(actor,actor.weapons.find(w=>w.id===weaponId))||geometry?.strike?.turnOwnerId!==actor.id)issues.push('Vicious Swing requires an acquired feat, melee weapon and unused Flourish on own turn');
   }
   if(a.actionId===INTIMIDATING_STRIKE){
     const actor=actorFor(state,a.actorId);
     if(!actor||!intimidatingStrikeAvailable(actor,actor.weapons.find(w=>w.id===weaponId))||geometry?.strike?.turnOwnerId!==actor.id)issues.push('Intimidating Strike requires an acquired feat and melee weapon on own turn');
   }
   if(a.actionId===SNAGGING_STRIKE){
     const actor=actorFor(state,a.actorId),target=actorFor(state,a.targetIds[0]);
     if(!actor||!snaggingStrikeAvailable(actor,target)||geometry?.strike?.turnOwnerId!==actor.id)issues.push('Snagging Strike requires an acquired feat, free hand and target within hand reach on own turn');
   }
   if(a.actionId===HUNTERS_AIM){
     const actor=actorFor(state,a.actorId);
     if(!actor||!huntersAimAvailable(actor,a.targetIds[0],actor.weapons.find(w=>w.id===weaponId))||
       combatActionRestrictions(actor,{id:HUNTERS_AIM,traits:['concentrate','attack']}).length||hasCondition(actor,'Raging'))
       issues.push("Hunter's Aim requires the acquired feat, a ranged weapon and current prey; the actor must be able to concentrate and Strike");
   }
   return issues.map(message=>({code:'unsupported-strike',ruleId:a.actionId,message,source:invocation.action.definition.source}));
 },
 begin:(state,invocation,random)=>{
   const a=invocation.action.context;
   if(!geometry?.strike||!a.instance)throw Error('Strike geometry unavailable');
   return strikeWindows!.begin(state,invocation.action,{instance:a.instance,targetId:a.targetIds[0],weaponId:String(a.facts['strike.weaponId'])},random);
 },
 resume:(state,invocation,continuation,decision,random)=>{
   if(!strikeWindows)throw Error('Strike continuation geometry unavailable');
   return strikeWindows.resume(state,invocation.action,continuation,decision,random);
 },
});
// Share non-movement handlers with the existing registry through its ports.
// The separate movement registry is geometry-scoped, not a second state owner.
const movementHandler=createMovementWindowHandler<Combatant[]>({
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
    if(!actor||!geometry||combatActionRestrictions(actor,{id:movementMode(invocation.action.definition.id),traits:['move']}).length||hasCondition(actor,'Confused')||hasCondition(actor,'Fleeing'))return false;
    if(invocation.action.definition.id===FLY&&(reviewedFlySpeed(actor)===undefined||geometry.strike?.turnOwnerId!==actor.id||
      actor.zFt!==next.zFt||actor.mountedOnId||actor.mountedRiderId||
      actor.conditions.some(c=>['Flying','Blinded','Controlled'].includes(c.name))))return false;
    const projected={...actor,...next};
    if(!footprintStepFits(actor,projected,geometry.encounter,geometry.tileMap)||occupiedSquareKeys(projected).some(k=>geometry.tileMap.get(k)?.terrain==='hazard'))return false;
    const raw=invocation.action.context.facts['movement.path'];
    const final=Array.isArray(raw)&&raw[raw.length-1]===tileKey(next.x,next.y);
    return (!final||canShareFootprint(projected,state))&&!state.some(c=>!c.defeated&&!c.mountedOnId&&c.id!==actor.id&&!canTransitCreature(actor,c)&&footprintsOverlap(c,projected));
  },
  move:(_state,invocation,from,to,index,path)=>[{
    id:invocation.occurrenceId+':square:'+index,type:'ground.move',entityId:invocation.action.context.actorId,source:invocation.action.definition.source,
    data:{...to,fromX:from.x,fromY:from.y,originX:path.points[0].x,originY:path.points[0].y,originZ:path.points[0].zFt,cost:path.cost},
  }],
  candidates:(state,action,event)=>event.type==='movement.leave'?candidatesFor(state,action.context.actorId,event).map(x=>x.choice):
    geometry?.strike?defensiveCandidates(state,event,geometry.strike):[],
  beginReaction:(state,action,choice,event,random)=>{
    if(event.type!=='movement.leave'){
      if(!geometry?.strike)throw Error('Defensive geometry unavailable');
      return applyDefensiveReaction(state,choice,event,geometry.strike);
    }
    const selected=candidatesFor(state,action.context.actorId,event).find(x=>x.choice.id===choice.id);
    const parent=action.context.instance;
    if(!selected||!parent||!geometry?.strike)throw Error('Invalid reaction choice');
    const child={id:choice.id,rootId:parent.rootId,parentId:parent.id,actionId:STRIKE,actorId:choice.reactorId,mode:'reaction' as const};
    return beginStrikePhase(state,{instance:child,targetId:action.context.actorId,weaponId:selected.weapon.id,parentEventId:event.id},geometry.strike,random);
  },
  resumeReaction:(state,_action,_choice,continuation,outcome,random)=>{
    if(!geometry?.strike)throw Error('Nested Strike geometry unavailable');
    if(outcome.disrupted)return {status:'finished',changes:[],events:[],trace:[]};
    return resumeStrikePhase(state,continuation,outcome.event,geometry.strike,random);
  },
  mutate,
});
localEffects.register(createClassStanceHandler(geometry?.strike?.turnOwnerId));
localEffects.register(movementHandler);
localEffects.register(createRunningReloadHandler(geometry,mutate,movementHandler,{step:registry.action(STEP)!,stride:registry.action(STRIDE)!}));
localEffects.register(createSuddenChargeHandler(geometry,mutate,movementHandler,registry.action(STRIDE)!));
localEffects.register(createAstralPounceHandler(geometry,mutate,movementHandler,registry.action(STRIDE)!));
localEffects.register(createScamperHandler(geometry,mutate,movementHandler,registry.action(STRIDE)!));
const ordinary=effects.ports(mutate),movement=localEffects.ports(mutate);
const isMovement=(action:PreparedAction)=>classStanceActionIds.includes(action.definition.id)||ancestryActionIds.some(id=>id===action.definition.id)||action.definition.id===DRINK_CHALICE||action.definition.id===FLING_MAGIC||action.definition.id===EXPLOIT_VULNERABILITY||action.definition.id===DEVOTED_GUARDIAN||action.definition.id===POINT_BLANK_STANCE||action.definition.id===EVERSTAND_STANCE||action.definition.id===AGILE_SHIELD_GRIP||action.definition.id===ACTIVATE_DEFENSES||action.definition.id===PACK_SEEK||action.definition.id===WOLF_KNOCKDOWN||action.definition.id===MONSTER_GRAB||action.definition.id===MIST_CONSTRICT||action.definition.id===WOLF_WORRY||action.definition.id===MORAY_PHARYNGEAL_JAWS||action.definition.id===ASTRAL_POUNCE||action.definition.id===ASTRAL_BLINK||action.definition.id===GUARD_RELOAD||action.definition.id===HEFT_CRATE||action.definition.id===DOCKHAND_DRAW_BOTTLE||action.definition.id===WISP_DARK||action.definition.id===WISP_FEED||action.definition.id===DOCKHAND_SWIG||action.definition.id===BOSUN_COMMAND||action.definition.id===SUDDEN_CHARGE||action.definition.id===RUNNING_RELOAD||action.definition.id===QUICK_DRAW||action.definition.id===LIGHTNING_SWAP||equipmentActionIds.some(id=>id===action.definition.id)||action.definition.id===STEP||action.definition.id===STRIDE||action.definition.id===FLY||action.definition.id===CRAWL||(action.definition.id===STRIKE||action.definition.id===EXACTING_STRIKE||action.definition.id===HUNTERS_AIM||action.definition.id===ASSISTING_SHOT||action.definition.id===COMBAT_GRAB||action.definition.id===COMBAT_ASSESSMENT||action.definition.id===UNITED_ASSAULT||action.definition.id===BRUTISH_SHOVE||action.definition.id===DRAGGING_STRIKE||action.definition.id===VICIOUS_SWING||action.definition.id===INTIMIDATING_STRIKE||action.definition.id===SNAGGING_STRIKE||action.definition.id===LUNGE_STRIKE)||pairedActivityIds.some(id=>pairedActionId(id)===action.definition.id);
const ports: ResolverPorts<Combatant[]> = {
  context: (state,d,r)=>{
    const facts:Record<string,import('../core/contracts').Json>={};
    if(d.id===EVERSTAND_STANCE){const a=actorFor(state,r.actorId);facts['trait.inEncounter']=!!geometry?.strike;facts['trait.stanceAvailable']=!!a&&everstandPlan(a,geometry?.strike?.turnOwnerId===a.id).ok;}
     {const stance=classStanceFromActionId(d.id);const a=stance&&actorFor(state,r.actorId);if(stance){facts['trait.inEncounter']=!!geometry?.strike;facts['trait.stanceAvailable']=!!a&&classStancePlan(a,stance,geometry?.strike?.turnOwnerId===a.id).ok;}}
     if(d.id===POINT_BLANK_STANCE){const a=actorFor(state,r.actorId);facts['trait.inEncounter']=!!geometry?.strike;facts['trait.stanceAvailable']=!!a&&pointBlankPlan(a,geometry?.strike?.turnOwnerId===a.id).ok;}
    if(d.id===DRINK_CHALICE&&(r.choices?.mode==='sip'||r.choices?.mode==='drain'))facts['chalice.mode']=r.choices.mode;
    if(d.id===FLING_MAGIC){const actor=actorFor(state,r.actorId);if(actor)facts['trait.raging']=hasCondition(actor,'Raging');if(typeof r.choices?.boost==='boolean')facts['wand.boost']=r.choices.boost;}
    if(d.id===PACK_SEEK||d.id===WISP_FEED||d.id===WISP_DARK){const actor=actorFor(state,r.actorId);if(actor)facts['trait.raging']=hasCondition(actor,'Raging');}
    if(d.id===ASTRAL_BLINK){for(const key of ['x','y'] as const){const v=r.choices?.[key];if(typeof v==='number')facts['blink.'+key]=v;}const actor=actorFor(state,r.actorId);if(actor)facts['trait.raging']=hasCondition(actor,'Raging');}
    if(d.id===HEFT_CRATE){for(const key of ['crateX','crateY','x','y'] as const){const v=r.choices?.[key];if(typeof v==='number')facts['crate.'+key]=v;}}
    if(d.id===BOSUN_COMMAND){
      if(r.choices?.mode==='attack'||r.choices?.mode==='speed')facts['command.mode']=r.choices.mode;
      const speaker=actorFor(state,r.actorId);
      if(speaker){
        // This reviewed spoken action uses the actual speaker's native
        // incapacity/language inventory. Deafened affects disruption, not production.
        facts['trait.canProduceRequiredSound']=!cannotAct(speaker)&&!!speaker.languages?.length;
        facts['trait.raging']=hasCondition(speaker,'Raging');
      }
    }
    if(d.id===GOBLIN_SONG){
      const singer=actorFor(state,r.actorId);
      if(singer){
        facts['trait.canProduceRequiredSound']=!cannotAct(singer)&&(singer.languages===undefined||singer.languages.length>0);
        facts['trait.raging']=hasCondition(singer,'Raging')&&!hasCondition(singer,'Moment of Clarity');
      }
    }
    if(d.id===GRASPING_REACH&&typeof r.choices?.weaponId==='string')facts['grasping.weaponId']=r.choices.weaponId;
    if(d.id===SCAMPER){
      if(typeof r.choices?.x==='number')facts['scamper.x']=r.choices.x;
      if(typeof r.choices?.y==='number')facts['scamper.y']=r.choices.y;
    }
    const paired=pairedActivityIds.find(id=>pairedActionId(id)===d.id);
    if(paired){
      if(Array.isArray(r.choices?.weaponIds))facts['activity.weapons']=r.choices.weaponIds;
      facts['trait.flourishAvailable']=!!actorFor(state,r.actorId)&&!actorFor(state,r.actorId)?.flourishUsed;
      facts['trait.inEncounter']=true;
    }
    if(d.id===ASTRAL_POUNCE){
      for(const key of ['firstX','firstY','secondX','secondY'] as const){const v=r.choices?.[key];if(typeof v==='number')facts['activity.'+key]=v;}
      if(r.choices?.firstMode==='blink'||r.choices?.firstMode==='stride')facts['activity.firstMode']=r.choices.firstMode;
      if(typeof r.choices?.weaponId==='string')facts['activity.weaponId']=r.choices.weaponId;
    }
    if(d.id===SUDDEN_CHARGE){
      for(const key of ['firstX','firstY','secondX','secondY'] as const){const v=r.choices?.[key];if(typeof v==='number')facts['activity.'+key]=v;}
      if(typeof r.choices?.weaponId==='string')facts['activity.weaponId']=r.choices.weaponId;
      facts['trait.flourishAvailable']=!!actorFor(state,r.actorId)&&!actorFor(state,r.actorId)?.flourishUsed;
      facts['trait.inEncounter']=true;
    }
    if(d.id===RUNNING_RELOAD){
      if(typeof r.choices?.weaponId==='string')facts['activity.weaponId']=r.choices.weaponId;
      if(r.choices?.mode==='step'||r.choices?.mode==='stride')facts['activity.mode']=r.choices.mode;
      if(typeof r.choices?.x==='number'&&typeof r.choices?.y==='number'){facts['activity.x']=r.choices.x;facts['activity.y']=r.choices.y;}
    }
    if(d.id===QUICK_DRAW&&typeof r.choices?.weaponId==='string')facts['activity.weaponId']=r.choices.weaponId;
    if(d.id===LIGHTNING_SWAP){
       if(Array.isArray(r.choices?.weaponIds)&&r.choices.weaponIds.every(id=>typeof id==='string'))facts['swap.weaponIds']=r.choices.weaponIds;
       if(typeof r.choices?.shield==='boolean')facts['swap.shield']=r.choices.shield;
       facts['trait.flourishAvailable']=!!actorFor(state,r.actorId)&&!actorFor(state,r.actorId)?.flourishUsed;
       facts['trait.inEncounter']=true;
     }
     if(equipmentActionIds.some(id=>id===d.id)){
      if(r.choices?.kind==='shield')facts['equipment.kind']='shield';
      if(r.choices?.kind==='implement')facts['equipment.kind']='implement';
      if(r.choices?.kind==='weapon'&&typeof r.choices.weaponId==='string'){facts['equipment.kind']='weapon';facts['equipment.weaponId']=r.choices.weaponId;if(typeof r.choices.diversionTargetId==='string')facts['equipment.diversionTargetId']=r.choices.diversionTargetId;}
    }
    // Worry is an attack without an attack roll: the Finisher lock still applies,
    // but the held-target handler owns its fixed save DC and MAP increment.
    if(d.id===WOLF_WORRY){
      const actor=actorFor(state,r.actorId);
      if(actor)facts['trait.attackLocked']=!!actor.finisherUsed;
    }
    if(d.id===STRIKE||d.id===EXACTING_STRIKE||d.id===HUNTERS_AIM||d.id===ASSISTING_SHOT||d.id===COMBAT_GRAB||d.id===COMBAT_ASSESSMENT||d.id===UNITED_ASSAULT||d.id===BRUTISH_SHOVE||d.id===DRAGGING_STRIKE||d.id===VICIOUS_SWING||d.id===INTIMIDATING_STRIKE||d.id===SNAGGING_STRIKE||d.id===LUNGE_STRIKE){
      if(d.id===HUNTERS_AIM){const actor=actorFor(state,r.actorId);if(actor)facts['trait.raging']=hasCondition(actor,'Raging');}
      if(typeof r.choices?.weaponId==='string')facts['strike.weaponId']=r.choices.weaponId;
      facts['trait.onOwnTurn']=geometry?.strike?.turnOwnerId===r.actorId||state.some(c=>c.id===r.actorId&&c.companionKind==='eidolon'&&c.masterCombatantId===geometry?.strike?.turnOwnerId);
      facts['trait.affectedByMAP']=(d.id!==EXACTING_STRIKE&&d.id!==ASSISTING_SHOT&&d.id!==COMBAT_GRAB&&d.id!==BRUTISH_SHOVE&&d.id!==DRAGGING_STRIKE)||!!(actorFor(state,r.actorId)?.attacksThisTurn);
      if(d.id===VICIOUS_SWING||d.id===UNITED_ASSAULT)facts['trait.flourishAvailable']=!!actorFor(state,r.actorId)&&!actorFor(state,r.actorId)?.flourishUsed;
      facts['trait.attackLocked']=!!actorFor(state,r.actorId)?.finisherUsed;
      facts['trait.inEncounter']=true;
    }
    if(d.id===STEP||d.id===STRIDE||d.id===FLY||d.id===CRAWL){
      const x=r.choices?.x,y=r.choices?.y;
      if(geometry&&typeof x==='number'&&typeof y==='number'){
        const plan=planGroundMovement(state,r.actorId,movementMode(d.id),x,y,geometry);
        facts['movement.route']=plan.route;
        if(plan.route==='resolver')Object.assign(facts,{'movement.x':plan.x,'movement.y':plan.y,'movement.z':plan.zFt,
          'movement.fromX':plan.fromX,'movement.fromY':plan.fromY,'movement.cost':plan.cost,'movement.path':plan.path,'movement.suppressReactions':plan.suppressReactions});
      }
    }
    const actor=actorFor(state,r.actorId);
    const selectedTarget=r.targetIds.length===1?actorFor(state,r.targetIds[0]):undefined;
    const projected=actor?combatContextOptions(actor,selectedTarget,(d.id===STRIKE||d.id===EXACTING_STRIKE||d.id===HUNTERS_AIM||d.id===ASSISTING_SHOT||d.id===COMBAT_GRAB||d.id===COMBAT_ASSESSMENT||d.id===UNITED_ASSAULT||d.id===BRUTISH_SHOVE||d.id===DRAGGING_STRIKE||d.id===VICIOUS_SWING||d.id===INTIMIDATING_STRIKE||d.id===SNAGGING_STRIKE||d.id===LUNGE_STRIKE)&&typeof facts['strike.weaponId']==='string'?facts['strike.weaponId']:undefined):undefined;
    return {actorId:r.actorId,targetIds:r.targetIds,actionId:d.id,source:d.source,traits:projected?.weaponTraits?{...d.traits,weapon:projected.weaponTraits}:d.traits,options:projected?.options??[],facts};
  },
  contribute: (_state, _d, context, phase) => contributeActionTraits(context, phase),
  validate: (state, action) => {
    const actor = actorFor(state, action.context.actorId);
    const errors = actionIssues(state, action.definition.id, action.context.actorId);
    if (actor && action.definition.id!=='basic:release-grip' && !payment(state, actor,action.definition.id,action.costs[0]?.amount)) errors.push({code:'no-actions',ruleId:action.definition.id,source:action.definition.source,message:'Insufficient eligible actions'});
    return errors;
  },
  pay: (state, action: PreparedAction): readonly StateChange[] => {
    if(action.definition.id==='basic:release-grip'&&action.costs.length===0)return [];
    const actor = actorFor(state, action.context.actorId);
    const paid = actor && payment(state, actor,action.definition.id,action.costs[0]?.amount);
    if (!actor || !paid || action.costs.length !== 1 || !Number.isSafeInteger(action.costs[0].amount)||action.costs[0].amount<1 || action.costs[0].resource !== 'actions')
      throw Error('Invalid pilot cost');
    const id = action.context.instance!.id;
    const source = action.definition.source;
    return [
      { id: id + ':pool', type: 'actions.set', entityId: paid.ownerId, source, data: { remaining: paid.regular } },
      { id: id + ':spent', type: 'action.spent', entityId: actor.id, source, data: { tandem: paid.tandem,quickened:paid.quickened } },
    ];
  },
  mutate,
  finalize:(initial,state,request,action)=>planMidTurnStunSettlement(initial,state,geometry?.strike?.turnOwnerId,request,action.definition.source),
  effectSupport:(state,action)=>(isMovement(action)?movement:ordinary).effectSupport!(state,action),
  resolvePhased:(state,action,random)=>(isMovement(action)?movement:ordinary).resolvePhased!(state,action,random),
  resumeResolution:(state,action,continuation,decision,random)=>(isMovement(action)?movement:ordinary).resumeResolution!(state,action,continuation,decision,random),
  onStart: () => ({ status: 'continue', changes: [], events: [], trace: [] }),
  resolve: () => { throw Error('Registered effects are the only pilot executor'); },
};
return new ActionResolver(registry, ports, COMBAT_RULESET_VERSION);
}
const resolver=createResolver();
const ownership = new Map([...classStanceActionIds.map(id=>[id,'resolver' as const] as const),...ancestryActionIds.map(id=>[id,'resolver' as const] as const),[HUNTERS_AIM,'resolver' as const],[DRINK_CHALICE,'resolver' as const],[FLING_MAGIC,'resolver' as const],[EXPLOIT_VULNERABILITY,'resolver' as const],[POINT_BLANK_STANCE,'resolver' as const],[EVERSTAND_STANCE,'resolver' as const],[AGILE_SHIELD_GRIP,'resolver' as const],[DEVOTED_GUARDIAN,'resolver' as const],[LIGHTNING_SWAP,'resolver' as const],[LUNGE_STRIKE,'resolver' as const],[SNAGGING_STRIKE,'resolver' as const],[INTIMIDATING_STRIKE,'resolver' as const],[VICIOUS_SWING,'resolver' as const],[EXACTING_STRIKE,'resolver' as const],[ASSISTING_SHOT,'resolver' as const],[COMBAT_GRAB,'resolver' as const],[COMBAT_ASSESSMENT,'resolver' as const],[UNITED_ASSAULT,'resolver' as const],[BRUTISH_SHOVE,'resolver' as const],[DRAGGING_STRIKE,'resolver' as const],[DUELING_PARRY,'resolver' as const],[TWIN_PARRY,'resolver' as const],[ACTIVATE_DEFENSES,'resolver' as const],[PACK_SEEK,'resolver' as const],[WOLF_KNOCKDOWN,'resolver' as const],[MONSTER_GRAB,'resolver' as const],[MIST_CONSTRICT,'resolver' as const],[WOLF_WORRY,'resolver' as const],[MORAY_PHARYNGEAL_JAWS,'resolver' as const],[ASTRAL_POUNCE,'resolver' as const],[ASTRAL_BLINK,'resolver' as const],[GUARD_RELOAD,'resolver' as const],[HEFT_CRATE,'resolver' as const],[DOCKHAND_DRAW_BOTTLE,'resolver' as const],[WISP_DARK,'resolver' as const],[WISP_FEED,'resolver' as const],[DOCKHAND_SWIG,'resolver' as const],[BOSUN_COMMAND,'resolver' as const],[SUDDEN_CHARGE,'resolver' as const],[RUNNING_RELOAD,'resolver' as const],[QUICK_DRAW,'resolver' as const],[RAISE_SHIELD, 'resolver' as const],[STAND,'resolver' as const],[STEP,'resolver' as const],[STRIDE,'resolver' as const],[FLY,'resolver' as const],[CRAWL,'resolver' as const],[STRIKE,'resolver' as const],...pairedActivityIds.map(id=>[pairedActionId(id),'resolver' as const] as const),...equipmentActionIds.map(id=>[id,'resolver' as const] as const)]);
const random = { next: (): number => { throw Error('Synchronous basic actions must not roll'); } };
export function devotedGuardianRequest(id:string,actorId:string,targetId:string):ActionRequest{
 return {id,actorId,actionId:DEVOTED_GUARDIAN,targetIds:[targetId]};
}
export function shieldRequest(id: string, actorId: string): ActionRequest {
  return { id, actorId, actionId: RAISE_SHIELD, targetIds: [] };
}
export function standRequest(id:string,actorId:string):ActionRequest{
  return {id,actorId,actionId:STAND,targetIds:[]};
}
export function moveRequest(id:string,actorId:string,mode:BoardMoveMode,x:number,y:number):ActionRequest{
  return {id,actorId,actionId:mode==='step'?STEP:mode==='fly'?FLY:mode==='crawl'?CRAWL:STRIDE,targetIds:[],choices:{x,y}};
}
function geometryForSnapshot(snapshot:CombatantSnapshot,g:GroundGeometry):GroundGeometry{
 const tileMap=projectBattlefieldTiles(g.encounter,snapshot.receipts,snapshot.state,g.tileMap);
 return {...g,tileMap,...(g.strike?{strike:{...g.strike,tileMap}}:{})};
}
export function previewBasicAction(snapshot: CombatantSnapshot, request: ActionRequest,geometry?:GroundGeometry) {
  return createLegacyAdapter(new MemoryRuleSnapshotStore(snapshot), geometry?createResolver(geometryForSnapshot(snapshot,geometry)):resolver, ownership).preview(request);
}
export function executeBasicAction(snapshot: CombatantSnapshot, request: ActionRequest, expectedRevision: number,geometry?:GroundGeometry): CombatantSnapshot {
  const store = new MemoryRuleSnapshotStore(snapshot);
  const result = createLegacyAdapter(store, geometry?createResolver(geometryForSnapshot(snapshot,geometry)):resolver, ownership).dispatch(request, expectedRevision, random);
  return result.route === 'resolver' && result.result.status === 'completed' ? store.read() : snapshot;
}

/** Opt-in headless pilot. The live board still uses synchronous basic actions
 * and does not supply strike geometry until pending-state UI is migrated. */
export function unitedAssaultRequest(id:string,actorId:string,targetId:string,weaponId:string):ActionRequest{
 return {id,actorId,actionId:UNITED_ASSAULT,targetIds:[targetId],choices:{weaponId}};
}
export function combatAssessmentRequest(id:string,actorId:string,targetId:string,weaponId:string):ActionRequest{
 return {id,actorId,actionId:COMBAT_ASSESSMENT,targetIds:[targetId],choices:{weaponId}};
}
export function fighterManeuverStrikeRequest(id:string,actorId:string,targetId:string,weaponId:string,mode:'brutish'|'dragging'):ActionRequest{
 return {id,actorId,actionId:mode==='brutish'?BRUTISH_SHOVE:DRAGGING_STRIKE,targetIds:[targetId],choices:{weaponId}};
}
export function combatGrabRequest(id:string,actorId:string,targetId:string,weaponId:string):ActionRequest{
 return {id,actorId,actionId:COMBAT_GRAB,targetIds:[targetId],choices:{weaponId}};
}
export function assistingShotRequest(id:string,actorId:string,targetId:string,weaponId:string):ActionRequest{
 return {id,actorId,actionId:ASSISTING_SHOT,targetIds:[targetId],choices:{weaponId}};
}
export function exactingStrikeRequest(id:string,actorId:string,targetId:string,weaponId:string):ActionRequest{
 return {id,actorId,actionId:EXACTING_STRIKE,targetIds:[targetId],choices:{weaponId}};
}
export function viciousSwingRequest(id:string,actorId:string,targetId:string,weaponId:string):ActionRequest{
 return {id,actorId,actionId:VICIOUS_SWING,targetIds:[targetId],choices:{weaponId}};
}
export function intimidatingStrikeRequest(id:string,actorId:string,targetId:string,weaponId:string):ActionRequest{
 return {id,actorId,actionId:INTIMIDATING_STRIKE,targetIds:[targetId],choices:{weaponId}};
}
export function lungeStrikeRequest(id:string,actorId:string,targetId:string,weaponId:string):ActionRequest{
 return {id,actorId,actionId:LUNGE_STRIKE,targetIds:[targetId],choices:{weaponId}};
}
export function snaggingStrikeRequest(id:string,actorId:string,targetId:string,weaponId:string):ActionRequest{
 return {id,actorId,actionId:SNAGGING_STRIKE,targetIds:[targetId],choices:{weaponId}};
}
export function huntersAimRequest(id:string,actorId:string,targetId:string,weaponId:string):ActionRequest{
 return {id,actorId,actionId:HUNTERS_AIM,targetIds:[targetId],choices:{weaponId}};
}
export function strikeRequest(id:string,actorId:string,targetId:string,weaponId:string):ActionRequest{
 return {id,actorId,actionId:STRIKE,targetIds:[targetId],choices:{weaponId}};
}
export function dispatchCombatAction(snapshot:CombatantSnapshot,request:ActionRequest,expectedRevision:number,geometry:GroundGeometry,random:RandomSource){
 const store=new MemoryRuleSnapshotStore(snapshot);
 const route=createLegacyAdapter(store,createResolver(geometryForSnapshot(snapshot,geometry)),ownership).dispatch(request,expectedRevision,random);
 return {route,snapshot:store.read()};
}
export function resumeCombatAction(snapshot:CombatantSnapshot,decision:ReactionDecision,expectedRevision:number,geometry:GroundGeometry,random:RandomSource){
 const store=new MemoryRuleSnapshotStore(snapshot);
 const route=createLegacyAdapter(store,createResolver(geometryForSnapshot(snapshot,geometry)),ownership).resume(decision,expectedRevision,random);
 return {route,snapshot:store.read()};
}

export function pairedActivityRequest(id:string,activity:PairedActivityId,actorId:string,targetId:string,weaponIds:readonly string[]):ActionRequest{
 return {id,actorId,actionId:pairedActionId(activity),targetIds:[targetId],choices:{weaponIds:[...weaponIds]}};
}

export function equipmentRequest(id:string,actorId:string,actionId:EquipmentActionId,selection:EquipmentSelection):ActionRequest{
 return {id,actorId,actionId,targetIds:[],choices:{...selection}};
}

export function quickDrawRequest(id:string,actorId:string,targetId:string,weaponId:string):ActionRequest{
 return {id,actorId,actionId:QUICK_DRAW,targetIds:[targetId],choices:{weaponId}};
}

export function runningReloadRequest(id:string,actorId:string,weaponId:string,mode:GroundMoveMode,x:number,y:number):ActionRequest{
 return {id,actorId,actionId:RUNNING_RELOAD,targetIds:[],choices:{weaponId,mode,x,y}};
}

export function suddenChargeRequest(id:string,s:ChargeSelection):ActionRequest{
 return {id,actorId:s.actorId,actionId:SUDDEN_CHARGE,targetIds:s.strike?[s.strike.targetId]:[],choices:{firstX:s.first.x,firstY:s.first.y,secondX:s.second.x,secondY:s.second.y,...(s.strike?{weaponId:s.strike.weaponId}:{})}};
}
export { GOBLIN_SONG, CATFOLK_DANCE, GRASPING_REACH, SCAMPER, goblinSongRequest, catfolkDanceRequest, graspingReachRequest, scamperRequest };
