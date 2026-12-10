import {resolveObjectDamage,type ObjectDurability} from '../resolution/objectDurability';
import type {SceneHazardPlacement} from '../../../types/pf2e';
import {readHazardCheckEvidence,resolveHazardCheck,type HazardCheckActor} from './hazardChecks';
import {fallingDamage} from '../effects/movement';
import type {DieRoller} from '../resolution/checks';
import {advanceComponentRoutine,componentRoutineStatus,deactivateRoutineComponent,startComponentRoutine,validComponentRoutine,type ComponentRoutineDefinition,type ComponentRoutineState,type RoutineTurnAuthority} from './componentHazardRoutine';

type Evidence=NonNullable<ReturnType<typeof readHazardCheckEvidence>>;
export interface PitRoutineBinding{
 sourceId:string;triggerItemId:string;description:string;routine:string;reset:string;disableClause:string;triggerDescription:string;
}
export interface BoundPitRoutine{
 routine:ComponentRoutineDefinition;
 triggerId:string;
 detection:NonNullable<Evidence['initialDetection']>;
 seek:Evidence['additionalDetection'][number];
 seal:Evidence['disable'][number];
 open:Evidence['disable'][number];
 force:Evidence['disable'][number];
 depthFt:number;fallWaterReductionFt:number;
 door:{ac:number;hardness:number;hp:number};
 spout:{hardness:number;hp:number;brokenThreshold:number};
 objectImmunities:{criticalImmune:true;precisionImmune:true};
}
type Source={system?:{details?:{description?:unknown;routine?:unknown;reset?:unknown;isComplex?:unknown};attributes?:{ac?:{value?:unknown};hardness?:unknown;hp?:{max?:unknown;details?:unknown};immunities?:{type?:unknown}[];stealth?:{value?:unknown}}};items?:{id?:unknown;type?:unknown;system?:{actionType?:{value?:unknown};description?:{value?:unknown};rules?:unknown}}[]};
/** Exact reviewed source clause admission; no guessed effects from a name. */
export function bindPitRoutine(placement:SceneHazardPlacement,record:unknown,b: PitRoutineBinding):BoundPitRoutine|undefined{
 if(!placement.complex||placement.sourceId!==b.sourceId||!record||typeof record!=='object')return;
 const source=record as Source,details=source.system?.details,attr=source.system?.attributes;
 const e=readHazardCheckEvidence(record,b.sourceId),trigger=source.items?.[0];
 if(details?.isComplex!==true||details.description!==b.description||details.routine!==b.routine||details.reset!==b.reset||
    !e?.initialDetection||e.rawDisable!==b.disableClause||e.additionalDetection.length!==1||e.disable.length!==3||
    source.items?.length!==1||trigger?.id!==b.triggerItemId||trigger.type!=='action'||trigger.system?.actionType?.value!=='reaction'||
    trigger.system.description?.value!==b.triggerDescription||!Array.isArray(trigger.system.rules)||trigger.system.rules.length)return;
 const desc=b.description.match(/10-foot-square pit that's (\d+) feet deep and has (\d+) feet of water/);
 const routine=b.routine.match(/^<p>\((\d+) actions\).*increasing the depth of the water by (\d+) feet\./);
 const spout=typeof attr?.hp?.details==='string'?attr.hp.details.match(/^Spout Hardness (\d+), Spout HP (\d+) \(BT (\d+)\)$/):null;
 const [seal,open,force]=e.disable;
 if(!desc||!routine||!spout||seal.statistic!=='thievery'||open.statistic!=='thievery'||force.statistic!=='athletics'||
    !seal.clause.includes('each water spout')||!open.clause.includes('open the trapdoor')||!force.clause.includes('Force Open')||
    e.additionalDetection[0].statistic!=='perception'||!Number.isSafeInteger(attr?.stealth?.value)||!Number.isSafeInteger(attr?.ac?.value)||
    !Number.isSafeInteger(attr?.hardness)||!Number.isSafeInteger(attr?.hp?.max)||
    attr?.immunities?.length!==2||!attr.immunities.some(i=>i.type==='critical-hits')||!attr.immunities.some(i=>i.type==='precision'))return;
 const count=Number(routine[1]),depthFt=Number(desc[1]),initial=Number(desc[2]),perAction=Number(routine[2]);
 if(count!==4||depthFt!==30||initial!==5||perAction!==5||!b.triggerDescription.includes('reduced by 5 feet'))return;
 return {routine:{placementId:placement.id,sourceId:placement.sourceId,componentIds:Array.from({length:count},(_,i)=>'spout-'+(i+1)),
   meter:{initial,maximum:depthFt,perAction},initiativeModifier:Number(attr!.stealth!.value)},
  triggerId:b.triggerItemId,detection:e.initialDetection,seek:e.additionalDetection[0],seal,open,force,depthFt,fallWaterReductionFt:5,
  door:{ac:Number(attr!.ac!.value),hardness:Number(attr!.hardness),hp:Number(attr!.hp!.max)},
  spout:{hardness:Number(spout[1]),hp:Number(spout[2]),brokenThreshold:Number(spout[3])},objectImmunities:{criticalImmune:true,precisionImmune:true}};
}
export interface PitRoutineState {
 readonly routine:ComponentRoutineState;
 readonly door:'closed'|'opened'|'broken';
 readonly occupants:readonly string[];
 readonly spoutsKnownBy:readonly string[];
 /** Optional for old saves: only struck components have recorded damage. */
 readonly componentHp?:Readonly<Record<string,number>>;
}
export interface PitfallAuthority {
 readonly transactionId:string;
 readonly actorId:string;
 readonly enteredTrapdoor:true;
 /** The live owner resolves Grab an Edge and exact fall damage and landing
  * before initiative. Hanging/successful avoidance are not fabricated here. */
 readonly fallSettled:true;
 readonly outcome:'fell'|'avoided';
}
export function pitfallBaseDamage(pit:BoundPitRoutine){return fallingDamage(pit.depthFt,pit.fallWaterReductionFt);}
export function activatePitRoutine(pit:BoundPitRoutine,authority:PitfallAuthority,roll:DieRoller):PitRoutineState|undefined{
 if(authority.enteredTrapdoor!==true||authority.fallSettled!==true||!authority.actorId||
    !['fell','avoided'].includes(authority.outcome))return;
 const routine=startComponentRoutine(pit.routine,authority.transactionId,true,roll);
 return routine?{routine,door:'closed',occupants:authority.outcome==='fell'?[authority.actorId]:[],spoutsKnownBy:[]}:undefined;
}
function validPit(pit:BoundPitRoutine,state:PitRoutineState){
 return validComponentRoutine(pit.routine,state.routine)&&['closed','opened','broken'].includes(state.door)&&
  [state.occupants,state.spoutsKnownBy].every(ids=>ids.every(Boolean)&&new Set(ids).size===ids.length)&&
  Object.entries(state.componentHp??{}).every(([id,hp])=>Number.isSafeInteger(hp)&&hp>=0&&(id==='door'?hp<=pit.door.hp:pit.routine.componentIds.includes(id)&&hp<=pit.spout.hp));
}
/** The actual spatial owner supplies reach, tools, action budget and
 * consequence handling. Checks themselves are the common hazard check. */
export interface PitCheckAuthority {
 readonly actorId:string;readonly transactionId:string;
 readonly accessAndActionReady:true;
 readonly consequencesReady:true;
}
type PitCheck={kind:'seek'|'open'|'force'}|{kind:'seal';componentId:string};
export function attemptPitComponentCheck(pit:BoundPitRoutine,state:PitRoutineState,request:PitCheck,actor:HazardCheckActor,authority:PitCheckAuthority,roll:DieRoller){
 if(!validPit(pit,state)||authority.actorId!==actor.id||authority.transactionId!==state.routine.transactionId||
    authority.accessAndActionReady!==true||authority.consequencesReady!==true)return;
 if(request.kind==='seal'&&(!state.spoutsKnownBy.includes(actor.id)||!pit.routine.componentIds.includes(request.componentId)||state.routine.inactiveComponents.includes(request.componentId)))return;
 if(request.kind==='seek'&&state.spoutsKnownBy.includes(actor.id)||(['open','force'].includes(request.kind)&&state.door!=='closed'))return;
 const evidence=request.kind==='seek'?pit.seek:request.kind==='seal'?pit.seal:request.kind==='open'?pit.open:pit.force;
 const check=resolveHazardCheck(evidence,actor,true,roll);
 if(!check)return;
 const success=check.degree==='success'||check.degree==='criticalSuccess';
 let next=state;
 if(success){
  if(request.kind==='seek')next={...state,spoutsKnownBy:[...state.spoutsKnownBy,actor.id]};
  else if(request.kind==='seal')next={...state,routine:deactivateRoutineComponent(pit.routine,state.routine,request.componentId)!};
  else next={...state,door:request.kind==='force'&&check.degree==='success'?'broken':'opened'};
 }
 // Critical-failure consequences are still owned by the enclosing action:
 // do not treat a failed Force Open as a successful rescue or close the trap.
 return {state:next,check};
}
/** An object-damage owner can deactivate an exact broken spout. Do not
 * reduce component HP by an unchecked raw damage number here. */
export function markBrokenPitSpout(pit:BoundPitRoutine,state:PitRoutineState,componentId:string,settledHp:number,objectSettlementAuthorized:boolean){
 if(!validPit(pit,state)||!objectSettlementAuthorized||!Number.isSafeInteger(settledHp)||settledHp<0||settledHp>pit.spout.brokenThreshold)return;
 const routine=deactivateRoutineComponent(pit.routine,state.routine,componentId);
 return routine?{...state,routine}:undefined;
}
/** Native damage owner supplies a settled hit's post-defense damage, not a
 * user-entered damage number. The trap retains component durability and
 * derives flooding/exit changes from the physical result. */
export function settlePitObjectDamage(pit:BoundPitRoutine,state:PitRoutineState,hit:{transactionId:string;componentId:string;amount:number;strikeSettlementAuthorized:true}){
 if(!validPit(pit,state)||hit.transactionId!==state.routine.transactionId||hit.strikeSettlementAuthorized!==true||!Number.isSafeInteger(hit.amount)||hit.amount<0)return;
 const id=hit.componentId,door=id==='door';
 if(door?state.door!=='closed':!pit.routine.componentIds.includes(id))return;
 const def=door?pit.door:pit.spout;
 const object:ObjectDurability={hp:state.componentHp?.[id]??def.hp,maxHp:def.hp,hardness:def.hardness,brokenThreshold:door?Math.floor(def.hp/2):pit.spout.brokenThreshold};
 if(object.hp===0)return;
 const damage=resolveObjectDamage(object,hit.amount);
 let next: PitRoutineState={...state,componentHp:{...state.componentHp,[id]:damage.object.hp}};
 if(door&&damage.destroyed)next={...next,door:'broken'};
 if(!door&&damage.broken&&!state.routine.inactiveComponents.includes(id)){
  const stopped=markBrokenPitSpout(pit,next,id,damage.object.hp,true);
  if(!stopped)return;
  next=stopped;
 }
 return {state:next,damage};
}
export function advancePitRoutine(pit:BoundPitRoutine,state:PitRoutineState,turn:RoutineTurnAuthority){
 if(!validPit(pit,state))return;
 const next=advanceComponentRoutine(pit.routine,state.routine,turn);
 if(!next)return;
 const updated={...state,routine:next.state};
 return {state:updated,steps:next.steps,fullyFlooded:next.state.meter===pit.depthFt,
  drowningOccupants:next.state.meter===pit.depthFt?[...state.occupants]:[]};
}
/** Opening the door is not sufficient: the movement owner must actually
 * settle climbing/swimming/rescue to the outside before removing occupancy. */
export function settlePitExit(pit:BoundPitRoutine,state:PitRoutineState,actorId:string,exitAuthorized:boolean){
 if(!validPit(pit,state)||state.door==='closed'||!exitAuthorized||!state.occupants.includes(actorId))return;
 return {...state,occupants:state.occupants.filter(id=>id!==actorId)};
}
export function pitRoutineStatus(pit:BoundPitRoutine,state:PitRoutineState){
 if(!validPit(pit,state))return;
 const status=componentRoutineStatus(pit.routine,state.routine)!;
 return {...status,occupants:[...state.occupants],safe:state.occupants.length===0,door:state.door};
}
