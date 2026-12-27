import {closeVessels} from './emptyVessel';
import {markHostileAct} from './publishedReactions';
import {PACK_SEEK} from './unattendedItemIdentity';
import {PICKUP_ITEM,RELEASE_ITEM,projectUnattendedItems,looseConsumableTag,looseItemGeometry as projectLooseGeometry} from './unattendedItems';
import {projectLinkedCombatantEncounter} from './linkedCombatants';
import {POISON_TOOTH} from './poisonTooth';
import {STEAL_SHADOW} from './stealShadow';
import {previousMovementEvidence} from './previousActionEvidence';
import {deathPlacementPendingIssue} from './ownedDeathReaction';
export {finalSurgeRequest} from './ownedDoseActivity';
import {strikeSplashHistoryIssue} from './strikeSplashHistory';
export {weaponParryRequest} from './weaponParryAction';
import {GOBLIN_SONG, CATFOLK_DANCE, GRASPING_REACH, SCAMPER, HYDRAULIC_DEFLECTION, CEREMONY_OF_PROTECTION, WATCHFUL_GAZE, INVIGORATING_MELODY, PLANE_STEPPING_DASH, ELEMENTAL_ASSAULT, HOWLING_ASPECT, WARPED_REFLECTION, ONI_FORM, RADIANT_CIRCUITRY, CRYSTAL_LUMINESCENCE, EMIT_DEFENSIVE_ODOR, SUDDEN_TERROR, TERRIFYING_CROAK, PLAY_DEAD, DECOMPOSE, ASK_THE_BONES, DANCE_OF_THE_MOUSEDEER, goblinSongRequest, catfolkDanceRequest, graspingReachRequest, scamperRequest, hydraulicDeflectionRequest, ceremonyOfProtectionRequest, watchfulGazeRequest, invigoratingMelodyRequest, planeSteppingDashRequest, elementalAssaultRequest, howlingAspectRequest, warpedReflectionRequest, oniFormRequest, radiantCircuitryRequest, crystalLuminescenceRequest, emitDefensiveOdorRequest, suddenTerrorRequest, terrifyingCroakRequest, playDeadRequest, decomposeRequest, askTheBonesRequest, danceOfTheMousedeerRequest} from './ancestryActions';
import { SUDDEN_CHARGE, BEAST_CHARGE, DEFENSIVE_ADVANCE,type ChargeSelection } from './suddenCharge';
import { RUNNING_RELOAD,TOUCH_AND_GO } from './runningReload';
import { QUICK_DRAW,QUICK_SHOT,BRANDISHING_DRAW } from './quickDraw';
import {type EquipmentActionId, type EquipmentSelection} from './equipmentActions';
import { isFreeStrikeFollowup } from './strikeFollowupDefinitions';
export {resuscitateRequest} from './nativeResuscitate';
export {treatPoisonRequest} from './nativePoisonTreatment';
export {firstAidRequest} from './nativeFirstAid';
export {treatConditionRequest,preventativeTreatmentRequest} from './nativeConditionTreatment';
export {doctorsVisitationRequest,doctorsConditionVisitRequest,doctorsFirstAidVisitRequest,doctorsPoisonVisitRequest} from './medicActions';
export {battleMedicineRequest} from './nativeBattleMedicine';
import {projectBattlefieldTiles} from './battlefieldObjects';
import {PICKUP_PHYSICAL,projectExpendedPhysicalCopies} from './physicalGroundInventory';
import {pairedActionId, type PairedActivityId} from './pairedActivities';
import {isCreatureStrikeActivity} from './publishedStrikeSeries';
import { STRIKE, EXACTING_STRIKE, HUNTERS_AIM, UNITED_ASSAULT, COMBAT_ASSESSMENT, BRUTISH_SHOVE, DRAGGING_STRIKE, SLEEK_REPOSITION, COMBAT_GRAB, ASSISTING_SHOT, VICIOUS_SWING, INTIMIDATING_STRIKE, LEECH_CLIP, SNAGGING_STRIKE, LUNGE_STRIKE } from './atomicStrike';
import {CONFIDENT_FINISHER,UNBALANCING_FINISHER,RETREATING_FINISHER} from './swashbucklerFinishers';
import type { RandomSource, ReactionDecision } from '../core/contracts';
import {LONG_JUMP} from './runUpJump';
import { type GroundGeometry, type GroundMoveMode, type BoardMoveMode } from './groundMovement';
import type { ActionRequest } from '../core/contracts';
import { MemoryRuleSnapshotStore } from '../core/transactionSupport';
import { createLegacyAdapter } from './legacyAdapter';
import {isFeatSpellProgramAction,previewFeatSpellProgram,executeFeatSpellProgram,resumeFeatSpellProgram} from './featSpellProgram';
import { DEVOTED_GUARDIAN, ANOINT_ALLY, RAISE_SHIELD, STAND, KIP_UP, STEP, STRIDE, FLY, SWIM, CRAWL, TUMBLE, CLIMB, SNEAK, LEAP, QUICK_JUMP, DUELING_PARRY, TWIN_PARRY, getBasicCombatRegistry } from './basicCombatRegistry';
import type { CombatantSnapshot } from './basicCombatState';
import { createResolver } from './basicCombatResolver';
export type { CombatantSnapshot } from './basicCombatState';
export { initialCombatantSnapshot, updateLegacyCombatants } from './basicCombatState';
export { DEVOTED_GUARDIAN, RAISE_SHIELD, STAND, STEP, STRIDE, FLY, CRAWL, DUELING_PARRY, TWIN_PARRY, fighterShieldGripRequest, pointBlankStanceRequest, duelingParryRequest, twinParryRequest } from './basicCombatRegistry';

let cachedResolver:ReturnType<typeof createResolver>|undefined;
const getResolver=()=>cachedResolver??=createResolver();
// Every action registered on the basic combat registry is resolver-owned, so
// ownership is derived instead of listed: new actions register once, in
// basicCombatRegistry.ts, and never edit this file (it was the top merge
// conflict hotspot when it was a hand-maintained one-line list).
let cachedOwnership:Map<string,'resolver'>|undefined;
const getOwnership=()=>cachedOwnership??=new Map(getBasicCombatRegistry().actionIds().map(id=>[id,'resolver' as const] as const));
const random = { next: (): number => { throw Error('Synchronous basic actions must not roll'); } };
export function anointAllyRequest(id:string,actorId:string,targetId:string):ActionRequest{
 return {id,actorId,actionId:ANOINT_ALLY,targetIds:[targetId]};
}
export function devotedGuardianRequest(id:string,actorId:string,targetId:string):ActionRequest{
 return {id,actorId,actionId:DEVOTED_GUARDIAN,targetIds:[targetId]};
}
export function shieldRequest(id: string, actorId: string): ActionRequest {
  return { id, actorId, actionId: RAISE_SHIELD, targetIds: [] };
}
export function standRequest(id:string,actorId:string,free=false):ActionRequest{
  return {id,actorId,actionId:free?KIP_UP:STAND,targetIds:[]};
}
export function moveRequest(id:string,actorId:string,mode:BoardMoveMode,x:number,y:number,path?:readonly string[],assured=false):ActionRequest{
  return {id,actorId,actionId:mode==='step'?STEP:mode==='fly'?FLY:mode==='swim'?SWIM:mode==='crawl'?CRAWL:mode==='tumble'?TUMBLE:mode==='climb'?CLIMB:mode==='sneak'?SNEAK:mode==='leap'?LEAP:mode==='quick_jump'?QUICK_JUMP:mode==='long_jump'?LONG_JUMP:STRIDE,targetIds:[],choices:{x,y,...(path?{path:[...path]}:{}),...(assured?{assured:true}:{})}};
}
/** A zero-cost triggered action may not trust a mutable last-hit flag alone. */
export function immediateNativeFollowupHit(snapshot:CombatantSnapshot){
 const r=snapshot.receipts.at(-1);
 if(snapshot.pending||!r||r.revision!==snapshot.revision||r.status!=='completed')return;
 // Several Strikes in one activity: the free maneuver answers the last of them.
 const activity=isCreatureStrikeActivity(r.request.actionId);
 if(!activity&&(r.request.actionId!==STRIKE||r.request.targetIds.length!==1))return;
 const {actorId,id}=r.request,last=activity?r.changes.filter(c=>c.type==='strike.check'&&c.entityId===actorId).at(-1)?.data:undefined;
 const targetId=activity?last?.targetId:r.request.targetIds[0],weaponId=activity?last?.weaponId:r.request.choices?.weaponId;
 if(typeof weaponId!=='string'||typeof targetId!=='string')return;
 const a=snapshot.state.find(c=>c.id===actorId);
 if(a?.side!=='enemy'||a.lastStrikeHit?.targetId!==targetId||a.lastStrikeHit.weaponId!==weaponId)return;
 const checks=r.changes.filter(c=>c.type==='strike.check'&&c.entityId===actorId).slice(activity?-1:0);
 const hits=r.events.filter(v=>v.type==='check.after'&&v.data.kind==='attack'&&v.actorId===actorId&&v.transactionId===id&&(activity?v.instance?.mode!=='reaction':v.actionId===STRIKE)).slice(activity?-1:0);
 if(checks.length!==1||hits.length!==1)return;
 const c=checks[0].data,h=hits[0];
 if(c.ordinary!==true||c.hit!==true||c.weaponId!==weaponId||c.targetId!==targetId||!['success','criticalSuccess'].includes(String(c.degree))||h.data.degree!==c.degree||h.data.weaponId!==weaponId||h.targetIds.length!==1||h.targetIds[0]!==targetId||h.data.natural!==c.nat||h.data.total!==c.total)return;
 return {actorId,targetId,weaponId,receiptId:id,damageDealt:r.events.some(e=>e.type==='damage.after'&&e.actorId===actorId&&e.targetIds.length===1&&e.targetIds[0]===targetId&&Number(e.data.amount)>0)};
}
function previousAttackEvidence(snapshot:CombatantSnapshot){
 const r=snapshot.receipts.at(-1);
 if(snapshot.pending||!r||r.revision!==snapshot.revision||r.status!=='completed')return;
 const actor=snapshot.state.find(a=>a.id===r.request.actorId);
 if(!actor)return;
 const strikes=r.events.filter(e=>e.type==='check.before'&&e.actorId===actor.id&&e.data.kind==='attack'&&e.instance?.mode!=='reaction').flatMap(e=>{
  const weaponId=e.data.weaponId,map=e.data.map;
  return typeof weaponId==='string'&&typeof map==='number'&&Number.isSafeInteger(map)&&map>=0&&actor.weapons.some(w=>w.id===weaponId&&w.isRanged)?[{weaponId,map}]:[];
 });
 return {actorId:actor.id,strikes};
}
export function looseItemGeometry(snapshot:CombatantSnapshot,g:GroundGeometry):GroundGeometry{
 return projectLooseGeometry(snapshot,g,id=>getBasicCombatRegistry().action(id));
}
function geometryForSnapshot(snapshot:CombatantSnapshot,g:GroundGeometry,actionId?:string):GroundGeometry{
 const encounter=projectLinkedCombatantEncounter(g.encounter,snapshot.state);
 const tileMap=projectBattlefieldTiles(encounter,snapshot.receipts,snapshot.state,g.tileMap);
 const physicalGroundCopies=actionId===PICKUP_PHYSICAL&&g.strike?projectExpendedPhysicalCopies(snapshot,g.encounter,g.strike.round):undefined;
 return {...g,encounter,tileMap,physicalGroundCopies,unattendedItemLocations:actionId===PICKUP_ITEM||actionId===RELEASE_ITEM||actionId===PACK_SEEK||actionId&&looseConsumableTag(getBasicCombatRegistry().action(actionId))?projectUnattendedItems(snapshot,g.encounter,id=>getBasicCombatRegistry().action(id)):undefined,...(g.strike?{strike:{...g.strike,encounter,tileMap,previousAttackEvidence:previousAttackEvidence(snapshot),previousMovementEvidence:previousMovementEvidence(snapshot),immediateFollowupHit:actionId&&isFreeStrikeFollowup(actionId)||actionId===STEAL_SHADOW||actionId===POISON_TOOTH?immediateNativeFollowupHit(snapshot):undefined}}:{})};
}
export function previewBasicAction(snapshot: CombatantSnapshot, request: ActionRequest,geometry?:GroundGeometry) {
  if(isFeatSpellProgramAction(request.actionId)&&geometry?.strike)return {route:'resolver' as const,result:previewFeatSpellProgram(snapshot,request,geometry.strike)};
  return createLegacyAdapter(new MemoryRuleSnapshotStore(snapshot), geometry?createResolver(geometryForSnapshot(snapshot,geometry,request.actionId)):getResolver(), getOwnership()).preview(request);
}
export function executeBasicAction(snapshot: CombatantSnapshot, request: ActionRequest, expectedRevision: number,geometry?:GroundGeometry): CombatantSnapshot {
  const store = new MemoryRuleSnapshotStore(snapshot);
  const result = createLegacyAdapter(store, geometry?createResolver(geometryForSnapshot(snapshot,geometry,request.actionId)):getResolver(), getOwnership()).dispatch(request, expectedRevision, random);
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
export function fighterManeuverStrikeRequest(id:string,actorId:string,targetId:string,weaponId:string,mode:'brutish'|'dragging'|'sleek',pressMove?:{feet?:number;follow?:boolean;square?:{x:number;y:number}}):ActionRequest{
 return {id,actorId,actionId:mode==='brutish'?BRUTISH_SHOVE:mode==='sleek'?SLEEK_REPOSITION:DRAGGING_STRIKE,targetIds:[targetId],choices:{weaponId,...(pressMove?{pressMove}:{})}};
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
export function leechClipRequest(id:string,actorId:string,targetId:string,weaponId:string):ActionRequest{
 return {id,actorId,actionId:LEECH_CLIP,targetIds:[targetId],choices:{weaponId}};
}
export function lungeStrikeRequest(id:string,actorId:string,targetId:string,weaponId:string):ActionRequest{
 return {id,actorId,actionId:LUNGE_STRIKE,targetIds:[targetId],choices:{weaponId}};
}
export function finisherRequest(id:string,actorId:string,actionId:typeof CONFIDENT_FINISHER|typeof UNBALANCING_FINISHER|typeof RETREATING_FINISHER,targetId:string,weaponId:string,retreatStep?:{x:number;y:number}):ActionRequest{
 return {id,actorId,actionId,targetIds:[targetId],choices:{weaponId,...(retreatStep?{retreatStep}:{})}};
}
export function snaggingStrikeRequest(id:string,actorId:string,targetId:string,weaponId:string):ActionRequest{
 return {id,actorId,actionId:SNAGGING_STRIKE,targetIds:[targetId],choices:{weaponId}};
}
export function huntersAimRequest(id:string,actorId:string,targetId:string,weaponId:string):ActionRequest{
 return {id,actorId,actionId:HUNTERS_AIM,targetIds:[targetId],choices:{weaponId}};
}
export function strikeRequest(id:string,actorId:string,targetId:string,weaponId:string,nonlethal?:boolean,damageType?:string):ActionRequest{
 return {id,actorId,actionId:STRIKE,targetIds:[targetId],choices:{weaponId,...(nonlethal===undefined?{}:{nonlethal}),...(damageType===undefined?{}:{damageType})}};
}
/** Targeted actions that harm nobody. */
const HARMLESS=new Set(['feats:kqW6d3Dfk4nApd7y','feats:B6jXVgfPuPWWLx2K','basic:recall-knowledge','basic:create-a-diversion','basic:hide','basic:tumble','basic:aid']);
/** What an action leaves behind once it is complete: it was hostile to its targets (Strikes record that with
 * their own check), and a reaction that covered only this effect is over. */
function closeAction(before:CombatantSnapshot,after:CombatantSnapshot,request:ActionRequest|undefined):CombatantSnapshot{
 if(!request||after.revision===before.revision)return after;
 const state=after.pending?after.state:closeVessels(HARMLESS.has(request.actionId)?after.state:markHostileAct(after.state,request.actorId,request.targetIds));
 return state===after.state?after:{...after,state:[...state]};
}
export function dispatchCombatAction(snapshot:CombatantSnapshot,request:ActionRequest,expectedRevision:number,geometry:GroundGeometry,random:RandomSource){
 // Feat actions on declarative primitive programs (Bleed Out) own their resolver.
 if(isFeatSpellProgramAction(request.actionId)&&geometry.strike){
  const result=executeFeatSpellProgram(snapshot,request,expectedRevision,geometry.strike,random);
  return {route:{route:'resolver' as const,result},snapshot:result.status==='rejected'?snapshot:result.snapshot};
 }
 const store=new MemoryRuleSnapshotStore(snapshot);
 const route=createLegacyAdapter(store,createResolver(geometryForSnapshot(snapshot,geometry,request.actionId)),getOwnership()).dispatch(request,expectedRevision,random);
 return {route,snapshot:closeAction(snapshot,store.read(),request)};
}
export function resumeCombatAction(snapshot:CombatantSnapshot,decision:ReactionDecision,expectedRevision:number,geometry:GroundGeometry,random:RandomSource){
 // Enforce the same pending splash authority on live resume as on checkpoint import.
 if(snapshot.pending?.request.id===decision.transactionId&&snapshot.pending.request.actionId===STRIKE){
  const issue=deathPlacementPendingIssue(snapshot)??strikeSplashHistoryIssue(snapshot,geometry.encounter,geometry.strike?.round??0,true);
  if(issue)return {route:{route:'resolver' as const,result:{status:'rejected' as const,snapshot,issues:[{code:'invalid-splash-continuation',ruleId:STRIKE,message:issue}],trace:[]}},snapshot};
 }
 if(snapshot.pending&&isFeatSpellProgramAction(snapshot.pending.request.actionId)&&geometry.strike){
  const result=resumeFeatSpellProgram(snapshot,decision,expectedRevision,geometry.strike,random);
  return {route:{route:'resolver' as const,result},snapshot:result.status==='rejected'?snapshot:result.snapshot};
 }
 const store=new MemoryRuleSnapshotStore(snapshot);
 const route=createLegacyAdapter(store,createResolver(geometryForSnapshot(snapshot,geometry,snapshot.pending?.request.actionId)),getOwnership()).resume(decision,expectedRevision,random);
 return {route,snapshot:closeAction(snapshot,store.read(),snapshot.pending?.request)};
}

export function pairedActivityRequest(id:string,activity:PairedActivityId,actorId:string,targetId:string,weaponIds:readonly string[],stunningBlows=false,stumblingFeint=false):ActionRequest{
 return {id,actorId,actionId:pairedActionId(activity),targetIds:[targetId],choices:{weaponIds:[...weaponIds],...(stunningBlows?{stunningBlows:true}:{}),...(stumblingFeint?{stumblingFeint:true}:{})}};
}

/** Recharging Flurry: a second target when the second Strike goes elsewhere. */
export function rechargingFlurryRequest(id:string,actorId:string,targetIds:readonly string[],weaponIds:readonly string[]):ActionRequest{
 return {id,actorId,actionId:pairedActionId('recharging-flurry'),targetIds:[...new Set(targetIds)],choices:{weaponIds:[...weaponIds]}};
}
/** Rebounding Toss: one thrown weapon, the first target, then an optional rebound target. */
export function reboundingTossRequest(id:string,actorId:string,targetId:string,weaponId:string,reboundId?:string):ActionRequest{
 const targets=reboundId?[targetId,reboundId]:[targetId];
 return {id,actorId,actionId:pairedActionId('rebounding-toss'),targetIds:targets,choices:{weaponIds:targets.map(()=>weaponId)}};
}
/** Double Shot / Quick Reversal: one weapon, two different enemies in order. */
export function twoTargetStrikesRequest(id:string,activity:'double-shot'|'quick-reversal'|'swipe'|'impaling-finisher',actorId:string,targetIds:readonly [string,string],weaponId:string):ActionRequest{
 return {id,actorId,actionId:pairedActionId(activity),targetIds:[...targetIds],choices:{weaponIds:[weaponId,weaponId]}};
}
export function equipmentRequest(id:string,actorId:string,actionId:EquipmentActionId,selection:EquipmentSelection):ActionRequest{
 return {id,actorId,actionId,targetIds:[],choices:{...selection}};
}

export function quickDrawRequest(id:string,actorId:string,targetId:string,weaponId:string):ActionRequest{
 return {id,actorId,actionId:QUICK_DRAW,targetIds:[targetId],choices:{weaponId}};
}

export function brandishingDrawRequest(id:string,actorId:string,targetId:string,weaponId:string,finisher?:string,retreatStep?:{x:number;y:number}):ActionRequest{
 return {id,actorId,actionId:BRANDISHING_DRAW,targetIds:[targetId],choices:{weaponId,...(finisher?{finisher}:{}),...(retreatStep?{retreatStep}:{})}};
}

/** Risky Reload and Alchemical Shot: an Interact on the gun, then its Strike. */
export function gunGambleRequest(id:string,actorId:string,actionId:string,targetId:string,weaponId:string,bombId?:string):ActionRequest{
 return {id,actorId,actionId,targetIds:[targetId],choices:{weaponId,...(bombId?{bombId}:{})}};
}
export function quickShotRequest(id:string,actorId:string,targetId:string,weaponId:string):ActionRequest{
 return {id,actorId,actionId:QUICK_SHOT,targetIds:[targetId],choices:{weaponId}};
}

/** Touch and Go: `to` is the optional Step. */
export function touchAndGoRequest(id:string,actorId:string,weaponId:string,switchForm:boolean,to?:{x:number;y:number}):ActionRequest{
 return {id,actorId,actionId:TOUCH_AND_GO,targetIds:[],choices:{weaponId,switchForm,...(to?{mode:'step',x:to.x,y:to.y}:{mode:'stay'})}};
}
export function runningReloadRequest(id:string,actorId:string,weaponId:string,mode:GroundMoveMode,x:number,y:number):ActionRequest{
 return {id,actorId,actionId:RUNNING_RELOAD,targetIds:[],choices:{weaponId,mode,x,y}};
}

export function defensiveAdvanceRequest(id:string,s:Omit<ChargeSelection,'second'>):ActionRequest{
 return {id,actorId:s.actorId,actionId:DEFENSIVE_ADVANCE,targetIds:s.strike?[s.strike.targetId]:[],choices:{firstX:s.first.x,firstY:s.first.y,secondX:s.first.x,secondY:s.first.y,...(s.strike?{weaponId:s.strike.weaponId}:{})}};
}
export function suddenChargeRequest(id:string,s:ChargeSelection,beast=false):ActionRequest{
 return {id,actorId:s.actorId,actionId:beast?BEAST_CHARGE:SUDDEN_CHARGE,targetIds:s.strike?[s.strike.targetId]:[],choices:{firstX:s.first.x,firstY:s.first.y,secondX:s.second.x,secondY:s.second.y,...(s.strike?{weaponId:s.strike.weaponId}:{})}};
}
export { GOBLIN_SONG, CATFOLK_DANCE, GRASPING_REACH, SCAMPER, HYDRAULIC_DEFLECTION, CEREMONY_OF_PROTECTION, WATCHFUL_GAZE, INVIGORATING_MELODY, PLANE_STEPPING_DASH, ELEMENTAL_ASSAULT, HOWLING_ASPECT, WARPED_REFLECTION, ONI_FORM, RADIANT_CIRCUITRY, CRYSTAL_LUMINESCENCE, EMIT_DEFENSIVE_ODOR, SUDDEN_TERROR, TERRIFYING_CROAK, PLAY_DEAD, DECOMPOSE, ASK_THE_BONES, DANCE_OF_THE_MOUSEDEER, LEECH_CLIP, goblinSongRequest, catfolkDanceRequest, graspingReachRequest, scamperRequest, hydraulicDeflectionRequest, ceremonyOfProtectionRequest, watchfulGazeRequest, invigoratingMelodyRequest, planeSteppingDashRequest, elementalAssaultRequest, howlingAspectRequest, warpedReflectionRequest, oniFormRequest, radiantCircuitryRequest, crystalLuminescenceRequest, emitDefensiveOdorRequest, suddenTerrorRequest, terrifyingCroakRequest, playDeadRequest, decomposeRequest, askTheBonesRequest, danceOfTheMousedeerRequest };
export { DRAGONET_BREATH, PERFECT_DIVE, ONE_TOED_HOP, PHANTOM_VISAGE, MORTAL_SHAPE, CRITTER_SHAPE, QUICK_SHAPE, CRAWLING_FORM, DIG_QUICKLY, INTERNAL_COMPARTMENT_STRIKE, BUSHWHACK, CLANS_EDGE, INVENTIVE_OFFENSIVE, SCAMPERING_SABOTAGE, SAOC_ASTROLOGY, LIGHTNING_TONGUE, FRIENDLY_NUDGE, ANCESTRAL_RECOLLECTION, dragonetBreathRequest, perfectDiveRequest, oneToedHopRequest, phantomVisageRequest, mortalShapeRequest, critterShapeRequest, quickShapeRequest, crawlingFormRequest, digQuicklyRequest, internalCompartmentStrikeRequest, bushwhackRequest, clansEdgeRequest, inventiveOffensiveRequest, scamperingSabotageRequest, saocAstrologyRequest, lightningTongueRequest, friendlyNudgeRequest, ancestralRecollectionRequest, resolveScamperingSabotageTrigger } from './ancestryActionsBatch';
