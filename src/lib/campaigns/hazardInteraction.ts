import type {CharacterSheet,SessionModule,Combatant} from '../../types/pf2e';
import type {SavedSessionProgress} from './sessionProgress';
import type {RandomSource} from '../rules/core/contracts';
import type {RuleSnapshot} from '../rules/core/transactions';
import {dieRollerFromRandom} from '../rules/resolution/checks';
import {settleReservedHazardStrike,hazardActorPartyId,type HazardSettlementState,type HazardStrikeAuthority} from '../rules/exploration/hazardSettlement';
import {restoreSimpleHazardState,type BoundSimpleHazard} from '../rules/exploration/hazardState';
import {settleReservedBasicSaveHazard,type BoundBasicSaveHazard,type BasicHazardAreaAuthority} from '../rules/exploration/hazardBasicSave';
export type CampaignHazard=BoundSimpleHazard|BoundBasicSaveHazard;
import {campaignHazardArea} from './hazardSearch';
import {commitHazardAttempt,type HazardAttemptRequest} from './hazardAttemptTransaction';
import {projectHazardCheckpoint,commitHazardCheckpoint} from './hazardCheckpoint';
import {hazardPartyLevel} from './hazardRewards';
import {equalJson} from '../rules/core/predicates';
import type {Json} from '../rules/core/contracts';

type NativeProjection={actor:Combatant;authority:HazardStrikeAuthority;nowSeconds?:number;basicArea?:BasicHazardAreaAuthority};
/** Implemented by the actual movement/equipment/defense owner, not by the
 * button or the caller's raw AC input. Must reproject from the latest save
 * after a disable attempt advances time and changes Fatigued. */
export type HazardActorProjector=(progress:SavedSessionProgress,hazard:CampaignHazard,actor:CharacterSheet)=>NativeProjection|undefined;
const equal=(a:unknown,b:unknown)=>equalJson(JSON.parse(JSON.stringify(a??null)) as Json,JSON.parse(JSON.stringify(b??null)) as Json);
function prepared(session:SessionModule,progress:SavedSessionProgress,party:readonly CharacterSheet[],project:HazardActorProjector,actorId:string){
 const node=session.nodes[progress.currentNodeId],area=node?.type==='exploration'?campaignHazardArea(node):undefined;
 const actor=party.find(p=>p.id===actorId);
 if(!area||!actor||hazardPartyLevel(progress,party)===undefined)return;
 const projected=project(progress,area.hazard,actor);
 if(!projected||hazardActorPartyId(projected.actor)!==actor.id||projected.actor.side!=='pc'||projected.actor.currentHp!==progress.partyHp[actor.id]||
    !equal(projected.actor.conditions,progress.partyConditions?.[actor.id]??[])||projected.actor.maxHp!==actor.maxHp||
    projected.actor.level!==actor.level||projected.authority.targetId!==projected.actor.id||projected.authority.turnOwnerId!==projected.actor.id||
    projected.authority.ordinarySettlementAuthorized!==true||(!('strike' in area.hazard)&&(!projected.basicArea||projected.basicArea.triggeringActorId!==projected.actor.id)))return;
 return {area,...projected};
}
/** Pure preparation used before showing the retry/resume control. No random
 * draws and no save writes occur until the trusted projection is available. */
export function pendingHazardStrike(session:SessionModule,progress:SavedSessionProgress,party:readonly CharacterSheet[],project:HazardActorProjector){
 const node=session.nodes[progress.currentNodeId],area=node?.type==='exploration'?campaignHazardArea(node):undefined;
 if(!area)return;
 const state=restoreSimpleHazardState(area.hazard,progress.simpleHazardStates?.[area.placementId]);
 if(state?.phase!=='trigger-pending'||progress.simpleHazardReceipts?.[area.placementId])return;
 const native=prepared(session,progress,party,project,state.targetId);
 if(!native)return;
 const snapshot:RuleSnapshot<HazardSettlementState>={revision:0,state:{hazard:state,combatants:[native.actor]},receipts:[]};
 return {native,snapshot};
}
/** Resume a durable reservation. A failed projection never rerolls or marks
 * it spent. All resolved HP/conditions/receipt/XP are published together. */
export async function resolvePendingCampaignHazard(campaignId:string,session:SessionModule,progress:SavedSessionProgress,party:readonly CharacterSheet[],project:HazardActorProjector,random:RandomSource){
 const ready=pendingHazardStrike(session,progress,party,project);
 if(!ready)throw Error('Hazard response unavailable');
 const {native,snapshot}=ready;
 const hazard=native.area.hazard;
 const resolved='strike' in hazard?settleReservedHazardStrike(snapshot,hazard,snapshot.revision,()=>native.authority,random):
  native.basicArea?settleReservedBasicSaveHazard(snapshot,hazard,snapshot.revision,native.basicArea,random):undefined;
 if(!resolved||!projectHazardCheckpoint(progress,native.area.hazard,snapshot,resolved,native.nowSeconds))throw Error('Hazard result cannot be projected');
 return commitHazardCheckpoint(campaignId,session,progress,native.area.hazard,snapshot,resolved,native.nowSeconds,party);
}
/** First durably reserve the exact pressure/disable attempt. Then reproject
 * from its acknowledged result and settle the native Strike. A caller must
 * hold the session UI/autosave lock for BOTH stages and adopt onReserved
 * immediately, so failure leaves a resumable pending checkpoint. */
export async function executeCampaignHazardAttempt(campaignId:string,session:SessionModule,progress:SavedSessionProgress,party:readonly CharacterSheet[],request:HazardAttemptRequest,project:HazardActorProjector,random:RandomSource,onReserved:(progress:SavedSessionProgress)=>void){
 const native=prepared(session,progress,party,project,request.actor.id);
 const actor=party.find(p=>p.id===request.actor.id);
 if(!native||!actor||!equal(actor,request.actor))throw Error('Hazard actor or response unavailable');
 const attempt=await commitHazardAttempt(campaignId,session,progress,request,dieRollerFromRandom(random),party);
 onReserved(attempt.progress);
 if(attempt.progress.simpleHazardStates?.[native.area.placementId]?.phase!=='trigger-pending')return {progress:attempt.progress,check:attempt.check};
 const result=await resolvePendingCampaignHazard(campaignId,session,attempt.progress,party,project,random);
 return {progress:result.progress,check:attempt.check};
}
