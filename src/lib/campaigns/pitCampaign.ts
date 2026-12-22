import {wakeFromAffliction} from '../rules/integration/afflictionSleep';
import {hazardEffectClock} from './hazardEffectProjection';
import {hazardCompanionRosterAllowed} from './hazardCampaignActors';
import {characterAquaticPhysiology} from '../rules/combat/aquaticPhysiology';
import {reviewedSwimSpeed} from '../rules/combat/waterMovement';
import {reviewedClimbSpeed} from '../rules/combat/movementTraversal';
import {derivedSpeedFraction} from '../rules/combat/derivedSpeeds';
import {movementAllowanceFt} from '../rules/combat/reachability';
import type {CharacterSheet,ConditionInstance,ExplorationScene,SessionModule} from '../../types/pf2e';
import archive from '../../data/compendium/source-databases/hazards-001.json';
import {STARSTONE_PIT_ROUTINE_BINDINGS} from '../../data/campaigns/starstone/hazardPlacements';
import {activatePitRoutine,advancePitRoutine,attemptPitComponentCheck,bindPitRoutine,pitfallBaseDamage,settlePitExit,settlePitObjectDamage,type PitRoutineState} from '../rules/exploration/pitHazardRoutine';
import {objectStrikeWeapon,resolveObjectStrike} from '../rules/integration/objectStrike';
import {defaultAncestrySize} from '../rules/combat/gridGeometry';
import {advanceInitiativeCursor,orderInitiativeSlots,validInitiativeCursor} from '../rules/combat/initiativeOrder';
import {validComponentRoutine} from '../rules/exploration/componentHazardRoutine';
import {startHoldingBreath,endBreathTurn,restoreBreathing,type BreathState,type BreathEffect} from '../rules/effects/breath';
import {ownedBreathCapacity} from '../rules/imports/ownedVitalityRuntime';
import {applyCombatDamage} from '../rules/integration/combatDamage';
import {sessionVitality,projectSessionVitality,sessionDeathMaximum,sessionRecoveryDc,settledEncounterVitality} from '../rules/integration/sessionVitality';
import {loseHp,resolveRecovery} from '../rules/effects/vitality';
import {resolveCheck,checkedDie,type DieRoller} from '../rules/resolution/checks';
import {spendAction} from '../rules/resolution/resources';
import {hazardPerceptionRank,type HazardCheckActor} from '../rules/exploration/hazardChecks';
import {ordinaryHazardActor,ongoingPitSaveActor,isPitWaterBreathingGrant} from './sideOfficeHazard';
import {timedConsumableWaterBreathing} from '../rules/integration/timedConsumableEffects';
import {challengePerceptionModifier,sessionSkillModifiers,canParticipate} from './challengeChecks';
import {explorationSkillModifier} from '../rules/exploration/untrainedImprovisation';
import {effectiveExplorationSkillRank} from '../rules/integration/temporaryMutagenSkills';
import {resolveEffectSave} from '../rules/combat/statistics';
import {computeMAP} from '../pf2eRules';
import {ownedToolkit,toolkitCheckModifier} from '../equipmentToolkits';
import {ensureCharacterInventory,initialHeldEquipmentFromSheet} from '../inventorySynthesis';
import {availableEncounterWeapons} from '../combatCarriedItems';
import {advanceMinutes,gameTimeTicks} from '../restTracking';
import {creatureXp} from '../pf2eRules';
import {hazardPartyLevel} from './hazardRewards';
import {loadSessionProgress,saveSessionProgress,type SavedSessionProgress} from './sessionProgress';
import {replaceCampaignStorage} from './indexedSaveStorage';
import {equalJson} from '../rules/core/predicates';
import type {Json} from '../rules/core/contracts';

export const pitSceneId='node-s6-reef-cave-entry';
const pitId='hazard-s6-salvage-drowning-pit';
const sourceId='hazards:OekigjNLNp9XENjx';
// Authored physical geometry: rough shaft walls, still water, allies on the
// dry rim. No unrestricted teleport or automatic extraction on door opening.
const climbDc=15,swimDc=10;
export interface PitEncounter {
 state:PitRoutineState;
 scoutId:string;
 order:{id:string;initiative:number}[];
 cursor:number;
 round:number;
 actions:number;
 /** Ordinary attack count in the current initiative turn; absent in older saves. */
 attacksThisTurn?:number;
 heightFt:number;
 breath?:BreathState;
 swam:boolean;
 jammedDoor:boolean;
 resolved:boolean;
 message:string;
}
export type PitAction={kind:'enter';actorId:string;transactionId:string;grabEdge:boolean}|{kind:'force'|'open'|'seek'|'climb'|'swim'|'stand'|'haul'|'end'}|{kind:'seal';componentId:string}|{kind:'strike-object';componentId:string;weaponId:string};
function pitArea(scene:ExplorationScene|undefined){
 if(scene?.id!==pitSceneId)return;
 const placement=scene.hazardPlacements?.find(h=>h.id===pitId&&h.sourceId===sourceId);
 const pit=placement&&bindPitRoutine(placement,(archive.records as Record<string,unknown>)[sourceId],STARSTONE_PIT_ROUTINE_BINDINGS[pitId]);
 return placement&&pit?{placement,pit}:undefined;
}
export function pitCheckpointIssue(session:SessionModule,p:Pick<SavedSessionProgress,'currentNodeId'|'pitEncounter'>,ids:readonly string[]){
 const e=p.pitEncounter;
 if(e===undefined)return;
 const scene=session.nodes[pitSceneId],area=scene?.type==='exploration'?pitArea(scene):undefined;
 if(!area||!e||!e.state?.routine||!Array.isArray(e.order)||!Array.isArray(e.state.occupants)||!Array.isArray(e.state.spoutsKnownBy)||
  !Array.isArray(e.state.routine.inactiveComponents)||!validComponentRoutine(area.pit.routine,e.state.routine)||
  !ids.includes(e.scoutId)||e.state.occupants.some(id=>id!==e.scoutId)||!['closed','opened','broken'].includes(e.state.door)||
  !e.order.some(r=>r.id===pitId)||e.order.some(r=>r.id!==pitId&&!ids.includes(r.id)||!Number.isSafeInteger(r.initiative))||
  !validInitiativeCursor(e.order,e)||
  !Number.isSafeInteger(e.round)||e.round<1||!Number.isSafeInteger(e.actions)||e.actions<0||e.actions>3||
  (e.attacksThisTurn!==undefined&&(!Number.isSafeInteger(e.attacksThisTurn)||e.attacksThisTurn<0||e.attacksThisTurn>3-e.actions))||
  !Number.isSafeInteger(e.heightFt)||e.heightFt<0||e.heightFt>area.pit.depthFt||typeof e.resolved!=='boolean'||
  !e.resolved&&p.currentNodeId!==pitSceneId||e.resolved&&e.state.occupants.length||
  e.breath&&(e.breath.actorId!==e.scoutId||e.breath.sourceId!==pitId+':breath'))return 'Invalid Drowning Pit checkpoint';
}
const live=(p:SavedSessionProgress,pc:CharacterSheet)=>{
 const nowSeconds=hazardEffectClock(pc,p.restClock),projection=pc.explorationCompiledEffects;
 return {...pc,currentHp:p.partyHp[pc.id],persistentConditions:p.partyConditions?.[pc.id]??[],explorationCompiledEffects:projection&&nowSeconds!==undefined&&nowSeconds>=projection.nowSeconds?{...projection,nowSeconds}:undefined};
};
const current=(e:PitEncounter)=>e.order[e.cursor]?.id;
const pitAthletics=(pc:CharacterSheet,action:string)=>explorationSkillModifier(pc,'athletics',action,{extra:sessionSkillModifiers(pc,'athletics')});
const pitThieveryRank=(pc:CharacterSheet)=>effectiveExplorationSkillRank(pc,'thievery')??0;
// Same authored approach/reach authority used for opening and sealing.
function pitObjectAccess(e:PitEncounter,actorId:string,componentId:string){
 const inside=e.state.occupants.includes(actorId),nearRim=!inside||e.heightFt>=25;
 if(!nearRim)return false;
 if(componentId==='door')return e.state.door==='closed';
 return (inside||e.state.door!=='closed')&&e.state.spoutsKnownBy.includes(actorId)&&e.state.routine.inactiveComponents.indexOf(componentId)<0&&['spout-1','spout-2','spout-3','spout-4'].includes(componentId);
}
function pitStrikeActor(p:SavedSessionProgress,pc:CharacterSheet,e:PitEncounter){
 const native=ordinaryHazardActor(p,pc,hazardEffectClock(pc,p.restClock),'routine');
 return native?{...native.actor,size:defaultAncestrySize(pc.ancestry),actionsRemaining:e.actions,attacksThisTurn:e.attacksThisTurn??0}:undefined;
}
/** Only an actual owned alternate Speed bypasses the ordinary pit check.
 * The live movement adapter supplies the effective distance, including
 * speed modifiers; the hazard still owns vertical bounds and paid actions. */
function pitAlternateMovement(p:SavedSessionProgress,pc:CharacterSheet,e:PitEncounter,mode:'swim'|'climb'){
 const actor=pitStrikeActor(p,pc,e);
 if(!actor||(mode==='swim'?reviewedSwimSpeed(actor):reviewedClimbSpeed(actor))===undefined&&derivedSpeedFraction(actor,mode)===undefined)return;
 const distance=movementAllowanceFt(actor,[actor],mode,undefined,5,hazardEffectClock(pc,p.restClock));
 return Math.max(0,Math.floor(distance/5)*5);
}
const equal=(a:unknown,b:unknown)=>equalJson(JSON.parse(JSON.stringify(a??null)) as Json,JSON.parse(JSON.stringify(b??null)) as Json);
function appendCondition(p:SavedSessionProgress,id:string,condition:ConditionInstance){
 const conditions=p.partyConditions?.[id]??[];
 if(!conditions.some(c=>c.name===condition.name&&c.sourceId===condition.sourceId))p.partyConditions={...p.partyConditions,[id]:[...conditions,condition]};
}
function writeVitality(p:SavedSessionProgress,pc:CharacterSheet,v:ReturnType<typeof sessionVitality>){
 p.partyHp={...p.partyHp,[pc.id]:v.dead?0:v.hp};
 p.partyConditions={...p.partyConditions,[pc.id]:projectSessionVitality(p.partyConditions?.[pc.id]??[],v)};
}
function applyBreathEffects(p:SavedSessionProgress,pc:CharacterSheet,effects:readonly BreathEffect[]){
 for(const effect of effects){
  if(effect.kind==='suffocation-unconscious')appendCondition(p,pc.id,{name:'Unconscious',sourceId:effect.sourceId});
  else if(effect.kind==='remove-suffocation-unconscious'){
   if(p.partyHp[pc.id]>0)p.partyConditions={...p.partyConditions,[pc.id]:(p.partyConditions?.[pc.id]??[]).filter(c=>!(c.name==='Unconscious'&&c.sourceId===effect.sourceId))};
  }else{
   const v=sessionVitality(pc,p.partyHp[pc.id],p.partyConditions?.[pc.id]??[]);
   writeVitality(p,pc,effect.kind==='suffocation-death'?{...v,hp:0,dead:true}:loseHp(v,effect.amount,false,true,sessionDeathMaximum(pc)));
   if(!p.partyConditions?.[pc.id].some(c=>c.name==='Dead'))appendCondition(p,pc.id,{name:'Unconscious',sourceId:pitId+':breath'});
  }
 }
}
function expirePitWaterBreathing(p:SavedSessionProgress){
 const now=gameTimeTicks(p.restClock!.totalMinutes)*6;
 for(const [id,conditions] of Object.entries(p.partyConditions??{})){
  const active=conditions.filter(c=>!isPitWaterBreathingGrant(c)||c.expiresAtSeconds!>now);
  if(active.length!==conditions.length)p.partyConditions={...p.partyConditions,[id]:active};
 }
}
function syncAir(p:SavedSessionProgress,e:PitEncounter,pc:CharacterSheet){
 expirePitWaterBreathing(p);
 const conditions=p.partyConditions?.[pc.id]??[];
 if(conditions.some(c=>c.name==='Dead'))return;
 // Source-reviewed water breathing applies here too; a Swim Speed alone does not confer it.
 const physiology=characterAquaticPhysiology(pc);
 const must=!timedConsumableWaterBreathing(conditions)&&physiology!=='amphibious'&&physiology!=='water'&&physiology!=='none'&&e.state.occupants.includes(pc.id)&&(e.state.routine.meter-e.heightFt>=5||e.state.routine.meter===30&&e.state.door==='closed');
 if(must&&!e.breath){
  const capacity=ownedBreathCapacity(pc,Math.max(0,5+pc.attributes.con));
  const start=startHoldingBreath(pc.id,pitId+':breath',pc.attributes.con,0,true,capacity)!;
  e.breath=start.state;applyBreathEffects(p,pc,start.effects);
 }else if(!must&&e.breath){
  const restored=restoreBreathing(e.breath,pc.id,true);
  if(restored){e.breath=restored.state;applyBreathEffects(p,pc,restored.effects);}
 }
}
function readyToolkit(pc:CharacterSheet){
 const kit=ownedToolkit([pc],'thievery'),held=initialHeldEquipmentFromSheet(pc,availableEncounterWeapons(pc));
 return kit&&ensureCharacterInventory(pc).some(i=>i.id===kit.itemId&&!i.containerId&&
  (i.carryState==='worn'&&held.freeHands>0||i.carryState==='held'&&(held.heldItemHands?.[i.id]??0)>=2))?kit:undefined;
}
export function pitEntryChoices(scene:ExplorationScene,p:SavedSessionProgress,party:readonly CharacterSheet[]){
 if(!pitArea(scene)||p.pitEncounter||p.currentNodeId!==scene.id||!hazardCompanionRosterAllowed(party,'wait-outside')||hazardPartyLevel(p,party)===undefined||
    Object.values(p.squeezeProgress??{}).some(s=>s.stuck)||Object.values(p.simpleHazardStates??{}).some(s=>s.phase==='trigger-pending'))return [];
 return party.flatMap(pc=>{
  const native=ordinaryHazardActor(p,pc);
  if(!native||native.actor.traits?.some(t=>['undead','construct'].includes(t.toLowerCase()))||native.actor.voidHealing)return [];
  return [{id:pc.id,name:pc.name,grabEdge:native.held.freeHands>0}];
 });
}
export function pitTurnChoices(p:SavedSessionProgress,party:readonly CharacterSheet[]){
 const e=p.pitEncounter;if(!e||e.resolved||!hazardCompanionRosterAllowed(party,'wait-outside'))return [];
 const pc=party.find(a=>a.id===current(e));
 if(!pc)return [];
 const a=live(p,pc),inside=e.state.occupants.includes(pc.id),kit=readyToolkit(a);
 const options:{action:PitAction;label:string}[]=[{action:{kind:'end'},label:'End turn'}];
 if(!canParticipate(a)||!e.actions)return options;
 const add=(action:PitAction,label:string,cost=1)=>{if(e.actions>=cost)options.unshift({action,label});};
 const prone=a.persistentConditions?.some(c=>c.name==='Prone');
 if(prone){add({kind:'stand'},'Stand');return options;}
 if(e.state.door==='closed'&&(!inside||e.heightFt>=25)){
  add({kind:'force'},'Force Open (DC 22'+(e.jammedDoor?', jammed −2':'')+')');
  if(kit&&pitThieveryRank(a)>=2)add({kind:'open'},'Disable a Device: open door (DC 22)',2);
 }
 const strikeActor=pitStrikeActor(p,pc,e);
 if(strikeActor)for(const componentId of ['door','spout-1','spout-2','spout-3','spout-4']){
  if(!pitObjectAccess(e,pc.id,componentId))continue;
  for(const w of strikeActor.weapons)if(objectStrikeWeapon(strikeActor,w.id,5))add({kind:'strike-object',componentId,weaponId:w.id},'Strike '+componentId+' with '+w.name);
 }
 const hands=initialHeldEquipmentFromSheet(a,availableEncounterWeapons(a));
 if(!inside&&e.state.door!=='closed'&&e.state.occupants.includes(e.scoutId)&&e.heightFt>=25&&hands.freeHands>=2)
  add({kind:'haul'},'Pull reachable scout onto the ledge (Athletics DC 15, 2 actions)',2);
 if(inside){
  const swim=pitAlternateMovement(p,pc,e,'swim'),climb=pitAlternateMovement(p,pc,e,'climb');
  if(swim!==0&&(e.heightFt<e.state.routine.meter||e.state.door!=='closed'&&e.heightFt>=30))add({kind:'swim'},swim===undefined?'Swim (DC 10)':'Swim ('+swim+' ft, no check)');
  if(climb!==0&&(e.heightFt>=e.state.routine.meter||e.state.routine.meter<30))add({kind:'climb'},climb===undefined?'Climb (DC 15)':'Climb ('+climb+' ft, no check)');
 } 
 if((!inside&&e.state.door!=='closed'||inside&&e.heightFt>=25)){
  if(!e.state.spoutsKnownBy.includes(pc.id)&&(hazardPerceptionRank(pc)??0)>=4)add({kind:'seek'},'Seek water spouts (DC 22)');
  if(kit&&pitThieveryRank(a)>=2&&e.state.spoutsKnownBy.includes(pc.id))for(const componentId of ['spout-1','spout-2','spout-3','spout-4'].filter(id=>!e.state.routine.inactiveComponents.includes(id)))add({kind:'seal',componentId},'Seal '+componentId+' (DC 18)',2);
 }
 return options;
}
export function planPitAction(session:SessionModule,progress:SavedSessionProgress,party:readonly CharacterSheet[],action:PitAction,roll:DieRoller):SavedSessionProgress|undefined{
 const scene=session.nodes[progress.currentNodeId],area=scene?.type==='exploration'?pitArea(scene):undefined;
 if(!area||scene?.type!=='exploration'||!progress.restClock||hazardPartyLevel(progress,party)===undefined)return;
 const {pit,placement}=area,p=structuredClone(progress);
 expirePitWaterBreathing(p);
 if(action.kind==='enter'){
  const choice=pitEntryChoices(scene,p,party).find(c=>c.id===action.actorId);
  if(!choice||action.grabEdge&&!choice.grabEdge||!action.transactionId)return;
  const pc=party.find(c=>c.id===choice.id)!,nowSeconds=hazardEffectClock(pc,p.restClock),native=ordinaryHazardActor(p,pc,nowSeconds)!;
  const reflex=resolveEffectSave(native.actor,'reflex',undefined,[],undefined,undefined,{nowSeconds}).total;
  const edge=action.grabEdge?resolveCheck({baseModifier:reflex,dc:climbDc},roll):undefined;
  const avoided=edge?.degree==='success'||edge?.degree==='criticalSuccess';
  if(!avoided){
   const result=applyCombatDamage([native.actor],{targetId:native.actor.id,rawDamage:pitfallBaseDamage(pit),damageType:'bludgeoning',extra:{falling:true,nowSeconds}},native.actor.id,roll);
   const after=result.state[0],settled=settledEncounterVitality(after);
   p.partyHp[pc.id]=settled.hp;
   if(after.daily)p.partyDaily={...p.partyDaily,[pc.id]:after.daily};
   p.partyConditions={...p.partyConditions,[pc.id]:[...wakeFromAffliction(native.actor.conditions).filter(c=>!['Dying','Dead','Unconscious','Wounded'].includes(c.name)),...settled.conditions.filter(c=>['Dying','Dead','Unconscious','Wounded'].includes(c.name)),...after.conditions.filter(c=>c.name==='Prone')]};
  }
  const state=activatePitRoutine(pit,{actorId:pc.id,transactionId:action.transactionId,enteredTrapdoor:true,fallSettled:true,outcome:avoided?'avoided':'fell'},roll)!;
  const order=orderInitiativeSlots([{id:pitId,initiative:state.routine.initiative},...party.filter(a=>progress.partyHp[a.id]>0).map(a=>({id:a.id,initiative:checkedDie(roll,20)+challengePerceptionModifier(live(p,a))}))]);
  if(!order)return;
  p.pitEncounter={state,scoutId:pc.id,order,cursor:0,round:1,actions:3,heightFt:0,swam:false,jammedDoor:false,resolved:avoided,message:avoided?'The scout grabs the edge and avoids the fall.':'The trapdoor shuts over the scout.'};
  if(!avoided)syncAir(p,p.pitEncounter,pc);
 }else{
  const e=p.pitEncounter;
  if(!e||e.resolved||pitCheckpointIssue(session,p,party.map(a=>a.id))||!pitTurnChoices(p,party).some(c=>equal(c.action,action)))return;
  const pc=party.find(a=>a.id===current(e))!,a=live(p,pc),inside=e.state.occupants.includes(pc.id);
  if(action.kind==='end'){
   if(inside){
    const conditions=p.partyConditions?.[pc.id]??[];
    if(conditions.some(c=>c.name==='Dying')&&!conditions.some(c=>c.name==='Dead')){
     const v=sessionVitality(pc,p.partyHp[pc.id],conditions);
     writeVitality(p,pc,resolveRecovery(v,resolveCheck({baseModifier:0,dc:sessionRecoveryDc(pc,v.dying)},roll).degree,sessionDeathMaximum(pc)));
    }
    if(!e.swam&&e.heightFt<e.state.routine.meter)e.heightFt=Math.max(0,e.heightFt-10);
    syncAir(p,e,pc);
    if(e.breath&&!e.breath.dead&&!p.partyConditions?.[pc.id].some(c=>c.name==='Dead')){
     const saveActor=ongoingPitSaveActor(p,pc);
     if(!saveActor)return;
     // Same Fortitude statistic owner as ordinary submerged combatants.
     const result=endBreathTurn(e.breath,{actorId:pc.id,turn:e.breath.lastTurn+1,attackedOrCast:(e.attacksThisTurn??0)>0,mustHoldBreath:true,fortitude:{baseModifier:resolveEffectSave(saveActor,'fortitude',undefined,[],undefined,undefined,{nowSeconds:hazardEffectClock(pc,p.restClock)}).total}},roll);
     if(result){e.breath=result.state;applyBreathEffects(p,pc,result.effects);}
    }
   }
   const nextTurn=advanceInitiativeCursor(e.order,e);if(!nextTurn)return;
   e.cursor=nextTurn.cursor;e.round=nextTurn.round;
   if(nextTurn.roundEnded)p.restClock=advanceMinutes(p.restClock!,.1,'Drowning Pit round');
   e.actions=3;e.attacksThisTurn=0;e.swam=false;
   e.message='Turn ended.';
  }else if(action.kind==='strike-object'){
   const actor=pitStrikeActor(p,pc,e);
   if(!actor||!pitObjectAccess(e,pc.id,action.componentId))return;
   const result=resolveObjectStrike(actor,action.weaponId,{id:placement.id+':'+action.componentId,sourceId:placement.sourceId,ac:pit.door.ac,distanceFt:5,lineOfEffect:true,...pit.objectImmunities},roll);
   if(!result)return;
   e.actions=result.actor.actionsRemaining;e.attacksThisTurn=result.actor.attacksThisTurn;
   const settled=result.damage&&settlePitObjectDamage(pit,e.state,{transactionId:e.state.routine.transactionId,componentId:action.componentId,amount:result.amount,strikeSettlementAuthorized:true});
   if(result.damage&&!settled)return;
   if(settled)e.state=settled.state;
   e.message='Strike '+action.componentId+': '+result.check.degree+(settled?' · '+settled.damage.hpLost+' HP lost':'');
  }else{
   const cost=action.kind==='open'||action.kind==='seal'||action.kind==='haul'?2:1;
   const debit=spendAction({regular:e.actions,quickened:0,quickenedActions:[],reactionAvailable:false},'pit:'+action.kind,cost);
   if(!debit.ok)return;
   e.actions=debit.pool.regular;
   if(action.kind==='stand'){p.partyConditions={...p.partyConditions,[pc.id]:(p.partyConditions?.[pc.id]??[]).filter(c=>c.name!=='Prone')};}
   else if(action.kind==='haul'){
    const check=resolveCheck({baseModifier:pitAthletics(a,'haul'),dc:15},roll);
    if(check.degree==='success'||check.degree==='criticalSuccess'){
     e.state=settlePitExit(pit,e.state,e.scoutId,true)!;e.heightFt=30;
     syncAir(p,e,party.find(a=>a.id===e.scoutId)!);
    }
    e.message='Rescue: '+check.degree;
   }else if(action.kind==='climb'||action.kind==='swim'){
    const alternate=pitAlternateMovement(p,pc,e,action.kind);
    if(alternate===0)return;
    const degree=alternate===undefined?resolveCheck({baseModifier:pitAthletics(a,action.kind),dc:action.kind==='climb'?climbDc:swimDc},roll).degree:'success';
    if(degree==='success'||degree==='criticalSuccess'){
     const distance=alternate??(5+5*Math.floor(pc.speedFt/20)+(degree==='criticalSuccess'?5:0));
     e.heightFt=Math.min(action.kind==='swim'?e.state.routine.meter:30,e.heightFt+distance);
     if(action.kind==='swim')e.swam=true;
     if(e.heightFt>=30&&e.state.door!=='closed')e.state=settlePitExit(pit,e.state,pc.id,true)!;
    }else if(action.kind==='climb'&&degree==='criticalFailure'){
     const v=sessionVitality(pc,p.partyHp[pc.id],p.partyConditions?.[pc.id]??[]);
     const drop=Math.max(0,e.heightFt-e.state.routine.meter);
     if(drop>5)writeVitality(p,pc,loseHp(v,Math.floor(drop/2),false,true,sessionDeathMaximum(pc)));
     e.heightFt=Math.min(e.heightFt,e.state.routine.meter);
    }
    e.message=action.kind+': '+(alternate===undefined?degree:alternate+' ft using owned Speed');
    syncAir(p,e,pc);
   }else{
    const stat=action.kind==='seek'?'perception':action.kind==='force'?'athletics':'thievery';
    const kit=stat==='thievery'?readyToolkit(a):undefined;
    const actor:HazardCheckActor={id:pc.id,currentHp:a.currentHp,statistic:stat,rank:stat==='perception'?hazardPerceptionRank(pc)??0:effectiveExplorationSkillRank(a,stat)??0,
     modifier:stat==='perception'?challengePerceptionModifier(a,'seek',[],true):stat==='thievery'?toolkitCheckModifier(a,stat,kit,[],'disable-a-device'):pitAthletics(a,'force-open')};
    if(action.kind==='force'){
     actor.modifier+=computeMAP(e.attacksThisTurn??0,[])-(e.jammedDoor?2:0);
     // Force Open has the attack trait: subsequent object Strikes and
     // repeated Force Open checks share the same paid attack counter.
     e.attacksThisTurn=(e.attacksThisTurn??0)+1;
    }
    const request=action.kind==='seal'?action:{kind:action.kind as 'seek'|'open'|'force'};
    const check=attemptPitComponentCheck(pit,e.state,request,actor,{actorId:pc.id,transactionId:e.state.routine.transactionId,accessAndActionReady:true,consequencesReady:true},roll);
    if(!check)return;
    e.state=check.state;e.message=action.kind+': '+check.check.degree;
    if(action.kind==='force'&&check.check.degree==='criticalFailure')e.jammedDoor=true;
   }
  }
 }
 const e=p.pitEncounter!;
 // Native hazard turn at the precise initiative position, before the next
 // character receives actions; meter advancement is never a free UI button.
 if(!e.resolved&&current(e)===pitId){
  const next=advancePitRoutine(pit,e.state,{placementId:pitId,transactionId:e.state.routine.transactionId,turnOwnerId:pitId,round:e.round});
  if(!next)return;
  e.state=next.state;e.message='Water rises to '+e.state.routine.meter+' feet.';
  syncAir(p,e,party.find(a=>a.id===e.scoutId)!);
  const nextTurn=advanceInitiativeCursor(e.order,e);if(!nextTurn)return;
   e.cursor=nextTurn.cursor;e.round=nextTurn.round;
   if(nextTurn.roundEnded)p.restClock=advanceMinutes(p.restClock!,.1,'Drowning Pit round');
  e.actions=3;e.attacksThisTurn=0;
 }
 // The round can wrap after either the scout or the hazard acts. Expiry
 // must reconcile at the new clock before the next actor receives choices.
 expirePitWaterBreathing(p);
 if(!e.resolved&&e.state.occupants.includes(e.scoutId))syncAir(p,e,party.find(a=>a.id===e.scoutId)!);
 if(!e.resolved&&!e.state.occupants.length){
  e.resolved=true;e.message='The scout escapes the pit.';
  const level=hazardPartyLevel(p,party)!;
  const id='xp-hazard-'+placement.id;
  if(!p.partyConditions?.[e.scoutId]?.some(c=>c.name==='Dead')&&!(p.xpLedger??[]).some(x=>x.id===id))p.xpLedger=[...(p.xpLedger??[]),{id,label:placement.name+' — hazard overcome',xp:creatureXp(placement.level,level),category:'combat'}];
 }
 return p;
}
export async function commitPitAction(campaignId:string,session:SessionModule,expected:SavedSessionProgress,party:readonly CharacterSheet[],action:PitAction,roll:DieRoller){
 let result:SavedSessionProgress|undefined;
 await replaceCampaignStorage(draft=>{
  const current=loadSessionProgress(campaignId,session,draft);
  if(!current||!equal(current,expected))throw Error('Stale pit encounter checkpoint');
  result=planPitAction(session,current,party,action,roll);
  if(!result)throw Error('Pit action unavailable');
  saveSessionProgress(campaignId,session,result,draft);
 });
 return result!;
}
