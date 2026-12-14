import {POISON_TOOTH} from './poisonTooth';
import {SWIM_TOGETHER} from './swimTogether';
import {BLOOD_NOURISHMENT} from './bloodNourishment';
import {WRIGGLING_RUSH} from './wrigglingRush';
import {ANIMAL_SHIELD} from './animalShield';
import {DRENCH} from './areaFireExtinguish';
import {STEAL_SHADOW} from './stealShadow';
import {wornDailyActionIds} from './wornDailyActivations';
import {monkStrikeIds} from './monkStrikeActions';
import {monkDefenseActionIds} from './monkDefenseActions';
import {previousMovementEvidence} from './previousActionEvidence';
import {WING_BOUNCE} from './wingBounce';
import {FAN_FEINT} from './fanDancerFeint';
import {CHARGE} from './mountedActions';
import {MOUNT} from './mountAction';
import {entreatDefinitions} from './entreatSpirit';
import {familiarItemIds} from './familiarItemIds';
import {familiarAidIds} from './familiarAidDefinitions';
import {MASK_TRANSFORM} from './maskFamiliarAction';
import {RECALL_FAMILIAR,LUMINOUS,EXTRA_VIAL} from './minionCommand';
import {deathPlacementPendingIssue} from './ownedDeathReaction';
import {TUNNEL_WALL} from './fighterStances';
import {tranceActions} from './spiritTrance';
import {SPIRIT_COMPANION_SUSTAIN} from './spiritCompanion';
import {ADMINISTER_AMBIENT} from './recoveryActions';
import {repelSource} from './armedDefense';
import {FINAL_SURGE} from './ownedDoseActivity';
export {finalSurgeRequest} from './ownedDoseActivity';
import {MONSTER_SCAMPER} from './publishedScamper';
import {openingMoveDefinitions} from './gunslingerOpeningMove';
import {TURRET_ACTION} from './constructCompanion';
import {CONSTRUCT_FIRST_AID} from './constructFirstAid';
import {MEDIC,FAMILIAR_FOCUS,RESTORATIVE_FAMILIAR,COMMAND_MINION,COMPANIONS_CRY,GALLOP,COMMAND_CONSTRUCT_EXTENDED,AUTONOMOUS_CONSTRUCT,INDEPENDENT_FAMILIAR} from './minionCommand';
import {EXPLODE} from './inventorInnovation';
import {TAUNT} from './guardianActions';
import {OVERDRIVE} from './inventorOverdrive';
import {CIRCLE_OF_SPIRITS} from './animistCircle';
import {commanderTacticIds} from './commanderTactics';
import {MONSTER_PUSH,MONSTER_PULL} from './radialStrikeFollowup';
import {WEAPON_PARRY} from '../traits/weaponParry';
import {strikeSplashHistoryIssue} from './strikeSplashHistory';
export {weaponParryRequest} from './weaponParryAction';
import { POINT_BLANK_STANCE, EVERSTAND_STANCE, AGILE_SHIELD_GRIP } from './fighterStances';
import { EXPLOIT_VULNERABILITY, FLING_MAGIC, DRINK_CHALICE } from './thaumaturgeActions';
import { classStanceActionIds } from './classStanceActions';
import {BON_MOT,FASCINATING_PERFORMANCE,DIRTY_TRICK} from './socialSkillActions';
import {CREATE_DIVERSION,DISTRACTING_PERFORMANCE} from './createDiversion';
import { GOBLIN_SONG, CATFOLK_DANCE, GRASPING_REACH, SCAMPER, ancestryActionIds, goblinSongRequest, catfolkDanceRequest, graspingReachRequest, scamperRequest } from './ancestryActions';
import {STAGGERING_FIRE} from './staggeringFire';
import {ELBOW_BREAKER} from './wrestlerElbowBreaker';
import {SUPLEX} from './wrestlerSuplex';
import {SCOUTS_CHARGE} from './scoutsCharge';
import { SUDDEN_CHARGE, BEAST_CHARGE,type ChargeSelection } from './suddenCharge';
import { RUNNING_RELOAD } from './runningReload';
import { QUICK_DRAW,QUICK_SHOT } from './quickDraw';
import {RELOADING_STRIKE} from './reloadingStrike';
import {thrallActionIds} from './thrallCommands';
import {SHIFT_IMMANENCE,NO_SCAR,MOMENT_UNENDING,CAPTIVATING_CHARM,CRASH_AGAINST_ME} from './exemplarSpark';
import { LIGHTNING_SWAP, equipmentActionIds, type EquipmentActionId, type EquipmentSelection } from './equipmentActions';
import { ACTIVATE_DEFENSES } from './clockworkSoldier';
import { BOSUN_COMMAND } from './bosunCommand';
import { PACK_SEEK } from './packAnimalSeek';
import {ENEMY_ESCAPE} from './enemyEscape';
import {ENEMY_RETCH} from './enemyRetch';
import { MORAY_PHARYNGEAL_JAWS } from './morayJaws';
import { BLOOD_DRAIN, WOLF_WORRY, MIST_CONSTRICT } from './monsterConstrict';
import { IMPROVED_GRAB } from './strikeFollowupDefinitions';
import {combatRepairIds} from './combatRepair';
import {RESUSCITATE} from './nativeResuscitate';
export {resuscitateRequest} from './nativeResuscitate';
import {TREAT_POISON} from './nativePoisonTreatment';
export {treatPoisonRequest} from './nativePoisonTreatment';
import {FIRST_AID} from './nativeFirstAid';
export {firstAidRequest} from './nativeFirstAid';
import {TREAT_CONDITION,PREPARE_CONDITION} from './nativeConditionTreatment';
export {treatConditionRequest,preventativeTreatmentRequest} from './nativeConditionTreatment';
import {DOCTORS_VISITATION,DOCTORS_CONDITION_VISIT,DOCTORS_FIRST_AID_VISIT,DOCTORS_POISON_VISIT} from './medicActions';
export {doctorsVisitationRequest,doctorsConditionVisitRequest,doctorsFirstAidVisitRequest,doctorsPoisonVisitRequest} from './medicActions';
import {BATTLE_MEDICINE} from './nativeBattleMedicine';
export {battleMedicineRequest} from './nativeBattleMedicine';
import {CLEAN_PENALTY} from './compiledPenaltyInteract';
import {RECOVER_CONDITION_INTERACT} from './conditionInteractRecovery';
import {ordinaryAthleticsIds} from './ordinaryAthleticsActions';
import { MONSTER_GRAB } from './monsterGrab';
import { WOLF_KNOCKDOWN } from './packAnimals';
import { ASTRAL_POUNCE } from './astralPounce';
import {GRINDYLOW_JET} from './grindylowJet';
import { ASTRAL_BLINK } from './astralBlink';
import { HEFT_CRATE, projectBattlefieldTiles } from './battlefieldObjects';
import {PICKUP_PHYSICAL,projectExpendedPhysicalCopies} from './physicalGroundInventory';
import { GUARD_RELOAD } from './guardWeapons';
import { publishedReloadDefinitions } from './publishedReloadStock';
import { DOCKHAND_DRAW_BOTTLE } from './dockhandBottle';
import { DOCKHAND_SWIG } from './dockhandSwig';
import { WISP_FEED } from './wispAbilities';
import {REFILL_RESERVOIR} from './strikeAffliction';
import { WISP_DARK } from './wispVisibility';
import { pairedActivityIds, pairedActionId, type PairedActivityId } from './pairedActivities';
import { STRIKE, EXACTING_STRIKE, HUNTERS_AIM, UNITED_ASSAULT, COMBAT_ASSESSMENT, BRUTISH_SHOVE, DRAGGING_STRIKE, COMBAT_GRAB, ASSISTING_SHOT, VICIOUS_SWING, INTIMIDATING_STRIKE, SNAGGING_STRIKE, LUNGE_STRIKE } from './atomicStrike';
import type { RandomSource, ReactionDecision } from '../core/contracts';
import {LONG_JUMP} from './runUpJump';
import { type GroundGeometry, type GroundMoveMode, type BoardMoveMode } from './groundMovement';
import type { ActionRequest } from '../core/contracts';
import { MemoryRuleSnapshotStore } from '../core/transactionSupport';
import { createLegacyAdapter } from './legacyAdapter';
import { DEVOTED_GUARDIAN, RAISE_SHIELD, STAND, KIP_UP, STEP, STRIDE, FLY, SWIM, CRAWL, TUMBLE, CLIMB, SNEAK, LEAP, QUICK_JUMP, DUELING_PARRY, TWIN_PARRY } from './basicCombatRegistry';
import type { CombatantSnapshot } from './basicCombatState';
import { createResolver } from './basicCombatResolver';
export type { CombatantSnapshot } from './basicCombatState';
export { initialCombatantSnapshot, updateLegacyCombatants } from './basicCombatState';
export { DEVOTED_GUARDIAN, RAISE_SHIELD, STAND, STEP, STRIDE, FLY, CRAWL, DUELING_PARRY, TWIN_PARRY, fighterShieldGripRequest, pointBlankStanceRequest, duelingParryRequest, twinParryRequest } from './basicCombatRegistry';

const resolver=createResolver();
import {GUARDIAN_TAUNT} from './guardianTaunt';
import {ACTIVATE_OBJECT_ITEM} from './transformedObjectItems';
const ownership = new Map([...wornDailyActionIds.map(id=>[id,'resolver' as const] as const),...monkStrikeIds.map(id=>[id,'resolver' as const] as const),...monkDefenseActionIds.map(id=>[id,'resolver' as const] as const),...[...familiarAidIds,...familiarItemIds].map(id=>[id,'resolver' as const] as const),...entreatDefinitions.map(d=>[d.id,'resolver' as const] as const),[CHARGE,'resolver' as const],[GALLOP,'resolver' as const],[MOUNT,'resolver' as const],[MASK_TRANSFORM,'resolver' as const],[RECALL_FAMILIAR,'resolver' as const],[LUMINOUS,'resolver' as const],[EXTRA_VIAL,'resolver' as const],[MEDIC,'resolver' as const],[FAMILIAR_FOCUS,'resolver' as const],[RESTORATIVE_FAMILIAR,'resolver' as const],[INDEPENDENT_FAMILIAR,'resolver' as const],[repelSource.id,'resolver' as const],[SPIRIT_COMPANION_SUSTAIN,'resolver' as const],[ADMINISTER_AMBIENT,'resolver' as const],...tranceActions.map(d=>[d.id,'resolver' as const] as const),[TUNNEL_WALL,'resolver' as const],[SUPLEX,'resolver' as const],[ELBOW_BREAKER,'resolver' as const],[STAGGERING_FIRE,'resolver' as const],[SCOUTS_CHARGE,'resolver' as const],[FAN_FEINT,'resolver' as const],[WING_BOUNCE,'resolver' as const],[QUICK_SHOT,'resolver' as const],...thrallActionIds.map(id=>[id,'resolver' as const] as const),[FINAL_SURGE,'resolver' as const],[WRIGGLING_RUSH,'resolver' as const],[POISON_TOOTH,'resolver' as const],[SWIM_TOGETHER,'resolver' as const],[MONSTER_SCAMPER,'resolver' as const],...openingMoveDefinitions.map(d=>[d.id,'resolver' as const] as const),[TURRET_ACTION,'resolver' as const],[CONSTRUCT_FIRST_AID,'resolver' as const],[COMMAND_MINION,'resolver' as const],[COMPANIONS_CRY,'resolver' as const],[COMMAND_CONSTRUCT_EXTENDED,'resolver' as const],[AUTONOMOUS_CONSTRUCT,'resolver' as const],[EXPLODE,'resolver' as const],[OVERDRIVE,'resolver' as const],[TAUNT,'resolver' as const],[CIRCLE_OF_SPIRITS,'resolver' as const],[RELOADING_STRIKE,'resolver' as const],[SHIFT_IMMANENCE,'resolver' as const],[NO_SCAR,'resolver' as const],[MOMENT_UNENDING,'resolver' as const],[CAPTIVATING_CHARM,'resolver' as const],[CRASH_AGAINST_ME,'resolver' as const],...commanderTacticIds.map(id=>[id,'resolver' as const] as const),[ACTIVATE_OBJECT_ITEM,'resolver' as const],[RESUSCITATE,'resolver' as const],[TREAT_POISON,'resolver' as const],[DOCTORS_POISON_VISIT,'resolver' as const],[FIRST_AID,'resolver' as const],[DOCTORS_FIRST_AID_VISIT,'resolver' as const],[TREAT_CONDITION,'resolver' as const],[PREPARE_CONDITION,'resolver' as const],[DOCTORS_VISITATION,'resolver' as const],[DOCTORS_CONDITION_VISIT,'resolver' as const],[BATTLE_MEDICINE,'resolver' as const],...combatRepairIds.map(id=>[id,'resolver' as const] as const),[GUARDIAN_TAUNT,'resolver' as const],[CLEAN_PENALTY,'resolver' as const],[RECOVER_CONDITION_INTERACT,'resolver' as const],...ordinaryAthleticsIds.map(id=>[id,'resolver' as const] as const),[CREATE_DIVERSION,'resolver' as const],[DISTRACTING_PERFORMANCE,'resolver' as const],[FASCINATING_PERFORMANCE,'resolver' as const],[BON_MOT,'resolver' as const],[DIRTY_TRICK,'resolver' as const],[WEAPON_PARRY,'resolver' as const],...publishedReloadDefinitions.map(d=>[d.id,'resolver' as const] as const),...classStanceActionIds.map(id=>[id,'resolver' as const] as const),...ancestryActionIds.map(id=>[id,'resolver' as const] as const),[HUNTERS_AIM,'resolver' as const],[DRINK_CHALICE,'resolver' as const],[FLING_MAGIC,'resolver' as const],[EXPLOIT_VULNERABILITY,'resolver' as const],[POINT_BLANK_STANCE,'resolver' as const],[EVERSTAND_STANCE,'resolver' as const],[AGILE_SHIELD_GRIP,'resolver' as const],[DEVOTED_GUARDIAN,'resolver' as const],[LIGHTNING_SWAP,'resolver' as const],[LUNGE_STRIKE,'resolver' as const],[SNAGGING_STRIKE,'resolver' as const],[INTIMIDATING_STRIKE,'resolver' as const],[VICIOUS_SWING,'resolver' as const],[EXACTING_STRIKE,'resolver' as const],[ASSISTING_SHOT,'resolver' as const],[COMBAT_GRAB,'resolver' as const],[COMBAT_ASSESSMENT,'resolver' as const],[UNITED_ASSAULT,'resolver' as const],[BRUTISH_SHOVE,'resolver' as const],[DRAGGING_STRIKE,'resolver' as const],[DUELING_PARRY,'resolver' as const],[TWIN_PARRY,'resolver' as const],[ACTIVATE_DEFENSES,'resolver' as const],[ANIMAL_SHIELD,'resolver' as const],[DRENCH,'resolver' as const],[PACK_SEEK,'resolver' as const],[ENEMY_ESCAPE,'resolver' as const],[ENEMY_RETCH,'resolver' as const],[WOLF_KNOCKDOWN,'resolver' as const],[STEAL_SHADOW,'resolver' as const],[MONSTER_GRAB,'resolver' as const],[MONSTER_PUSH,'resolver' as const],[MONSTER_PULL,'resolver' as const],[IMPROVED_GRAB,'resolver' as const],[BLOOD_DRAIN,'resolver' as const],[BLOOD_NOURISHMENT,'resolver' as const],[MIST_CONSTRICT,'resolver' as const],[WOLF_WORRY,'resolver' as const],[MORAY_PHARYNGEAL_JAWS,'resolver' as const],[ASTRAL_POUNCE,'resolver' as const],[ASTRAL_BLINK,'resolver' as const],[GRINDYLOW_JET,'resolver' as const],[GUARD_RELOAD,'resolver' as const],[HEFT_CRATE,'resolver' as const],[DOCKHAND_DRAW_BOTTLE,'resolver' as const],[WISP_DARK,'resolver' as const],[REFILL_RESERVOIR,'resolver' as const],[WISP_FEED,'resolver' as const],[DOCKHAND_SWIG,'resolver' as const],[BOSUN_COMMAND,'resolver' as const],[SUDDEN_CHARGE,'resolver' as const],[BEAST_CHARGE,'resolver' as const],[RUNNING_RELOAD,'resolver' as const],[QUICK_DRAW,'resolver' as const],[RAISE_SHIELD, 'resolver' as const],[STAND,'resolver' as const],[KIP_UP,'resolver' as const],[STEP,'resolver' as const],[STRIDE,'resolver' as const],[FLY,'resolver' as const],[SWIM,'resolver' as const],[CRAWL,'resolver' as const],[TUMBLE,'resolver' as const],[CLIMB,'resolver' as const],[SNEAK,'resolver' as const],[LEAP,'resolver' as const],[QUICK_JUMP,'resolver' as const],[LONG_JUMP,'resolver' as const],[STRIKE,'resolver' as const],...pairedActivityIds.map(id=>[pairedActionId(id),'resolver' as const] as const),...equipmentActionIds.map(id=>[id,'resolver' as const] as const)]);
const random = { next: (): number => { throw Error('Synchronous basic actions must not roll'); } };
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
 if(snapshot.pending||!r||r.revision!==snapshot.revision||r.status!=='completed'||r.request.actionId!==STRIKE||r.request.targetIds.length!==1)return;
 const {actorId,targetIds,choices,id}=r.request,targetId=targetIds[0],weaponId=choices?.weaponId;
 if(typeof weaponId!=='string')return;
 const a=snapshot.state.find(c=>c.id===actorId);
 if(a?.side!=='enemy'||a.lastStrikeHit?.targetId!==targetId||a.lastStrikeHit.weaponId!==weaponId)return;
 const checks=r.changes.filter(c=>c.type==='strike.check'&&c.entityId===actorId);
 const hits=r.events.filter(v=>v.type==='check.after'&&v.data.kind==='attack'&&v.actorId===actorId&&v.transactionId===id&&v.actionId===STRIKE);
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
function geometryForSnapshot(snapshot:CombatantSnapshot,g:GroundGeometry,actionId?:string):GroundGeometry{
 const tileMap=projectBattlefieldTiles(g.encounter,snapshot.receipts,snapshot.state,g.tileMap);
 const physicalGroundCopies=actionId===PICKUP_PHYSICAL&&g.strike?projectExpendedPhysicalCopies(snapshot,g.encounter,g.strike.round):undefined;
 return {...g,tileMap,physicalGroundCopies,...(g.strike?{strike:{...g.strike,tileMap,previousAttackEvidence:previousAttackEvidence(snapshot),previousMovementEvidence:previousMovementEvidence(snapshot),immediateFollowupHit:actionId===IMPROVED_GRAB||actionId===STEAL_SHADOW||actionId===POISON_TOOTH?immediateNativeFollowupHit(snapshot):undefined}}:{})};
}
export function previewBasicAction(snapshot: CombatantSnapshot, request: ActionRequest,geometry?:GroundGeometry) {
  return createLegacyAdapter(new MemoryRuleSnapshotStore(snapshot), geometry?createResolver(geometryForSnapshot(snapshot,geometry,request.actionId)):resolver, ownership).preview(request);
}
export function executeBasicAction(snapshot: CombatantSnapshot, request: ActionRequest, expectedRevision: number,geometry?:GroundGeometry): CombatantSnapshot {
  const store = new MemoryRuleSnapshotStore(snapshot);
  const result = createLegacyAdapter(store, geometry?createResolver(geometryForSnapshot(snapshot,geometry,request.actionId)):resolver, ownership).dispatch(request, expectedRevision, random);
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
export function strikeRequest(id:string,actorId:string,targetId:string,weaponId:string,nonlethal?:boolean,damageType?:string):ActionRequest{
 return {id,actorId,actionId:STRIKE,targetIds:[targetId],choices:{weaponId,...(nonlethal===undefined?{}:{nonlethal}),...(damageType===undefined?{}:{damageType})}};
}
export function dispatchCombatAction(snapshot:CombatantSnapshot,request:ActionRequest,expectedRevision:number,geometry:GroundGeometry,random:RandomSource){
 const store=new MemoryRuleSnapshotStore(snapshot);
 const route=createLegacyAdapter(store,createResolver(geometryForSnapshot(snapshot,geometry,request.actionId)),ownership).dispatch(request,expectedRevision,random);
 return {route,snapshot:store.read()};
}
export function resumeCombatAction(snapshot:CombatantSnapshot,decision:ReactionDecision,expectedRevision:number,geometry:GroundGeometry,random:RandomSource){
 // Enforce the same pending splash authority on live resume as on checkpoint import.
 if(snapshot.pending?.request.id===decision.transactionId&&snapshot.pending.request.actionId===STRIKE){
  const issue=deathPlacementPendingIssue(snapshot)??strikeSplashHistoryIssue(snapshot,geometry.encounter,geometry.strike?.round??0,true);
  if(issue)return {route:{route:'resolver' as const,result:{status:'rejected' as const,snapshot,issues:[{code:'invalid-splash-continuation',ruleId:STRIKE,message:issue}],trace:[]}},snapshot};
 }
 const store=new MemoryRuleSnapshotStore(snapshot);
 const route=createLegacyAdapter(store,createResolver(geometryForSnapshot(snapshot,geometry,snapshot.pending?.request.actionId)),ownership).resume(decision,expectedRevision,random);
 return {route,snapshot:store.read()};
}

export function pairedActivityRequest(id:string,activity:PairedActivityId,actorId:string,targetId:string,weaponIds:readonly string[],stunningBlows=false,stumblingFeint=false):ActionRequest{
 return {id,actorId,actionId:pairedActionId(activity),targetIds:[targetId],choices:{weaponIds:[...weaponIds],...(stunningBlows?{stunningBlows:true}:{}),...(stumblingFeint?{stumblingFeint:true}:{})}};
}

export function equipmentRequest(id:string,actorId:string,actionId:EquipmentActionId,selection:EquipmentSelection):ActionRequest{
 return {id,actorId,actionId,targetIds:[],choices:{...selection}};
}

export function quickDrawRequest(id:string,actorId:string,targetId:string,weaponId:string):ActionRequest{
 return {id,actorId,actionId:QUICK_DRAW,targetIds:[targetId],choices:{weaponId}};
}

export function quickShotRequest(id:string,actorId:string,targetId:string,weaponId:string):ActionRequest{
 return {id,actorId,actionId:QUICK_SHOT,targetIds:[targetId],choices:{weaponId}};
}

export function runningReloadRequest(id:string,actorId:string,weaponId:string,mode:GroundMoveMode,x:number,y:number):ActionRequest{
 return {id,actorId,actionId:RUNNING_RELOAD,targetIds:[],choices:{weaponId,mode,x,y}};
}

export function suddenChargeRequest(id:string,s:ChargeSelection,beast=false):ActionRequest{
 return {id,actorId:s.actorId,actionId:beast?BEAST_CHARGE:SUDDEN_CHARGE,targetIds:s.strike?[s.strike.targetId]:[],choices:{firstX:s.first.x,firstY:s.first.y,secondX:s.second.x,secondY:s.second.y,...(s.strike?{weaponId:s.strike.weaponId}:{})}};
}
export { GOBLIN_SONG, CATFOLK_DANCE, GRASPING_REACH, SCAMPER, goblinSongRequest, catfolkDanceRequest, graspingReachRequest, scamperRequest };
