import type {Combatant,SceneHazardPlacement} from '../../../types/pf2e';
import {readHazardCheckEvidence} from './hazardChecks';
import {isReviewedAmountFormula} from '../integration/reviewedPrimitiveValues';
import {resolveHazardSaveEffect,type HazardArea} from './hazardSaveEffects';
import {compilePublishedSimpleHazard} from '../integration/publishedSimpleHazardCompilation';
import {dieRollerFromRandom,type DieRoller} from '../resolution/checks';
import type {ActionRequest,RandomSource,RuleEvent,RuleSource,StateChange} from '../core/contracts';
import {commitResolution,findReceipt,type RuleSnapshot} from '../core/transactions';
import {hazardActorPartyId,type HazardSettlementState} from './hazardSettlement';
import {restoreSimpleHazardState} from './hazardState';

type Evidence=NonNullable<ReturnType<typeof readHazardCheckEvidence>>;
export interface BasicSaveHazardBinding{
 sourceId:string;triggerItemId:string;triggerDescription:string;disableClause:string;
 radiusFt:number;spellSourceId?:string;traits:readonly string[];triggerKind?:'touch-latch';
}
export type BoundBasicSaveHazard={
 placementId:string;sourceId:string;triggerId:string;detection:NonNullable<Evidence['initialDetection']>;
 disable:Evidence['disable'][number];counteract:{rank:number;dc:number};
 radiusFt:number;spellSourceId?:string;traits:readonly string[];triggerKind?:'touch-latch';
 save:'fortitude'|'reflex'|'will';dc:number;formula:string;damageType:string;
};
type Source={system?:{details?:{isComplex?:unknown;routine?:unknown;reset?:unknown}};items?:{id?:unknown;type?:unknown;system?:{description?:{value?:unknown};actionType?:{value?:unknown};rules?:unknown;traits?:{value?:unknown}}}[]};
const positive=(n:number)=>Number.isSafeInteger(n)&&n>0;
/** One-shot magical hazard with an exact reviewed basic-save reaction. */
export function bindBasicSaveHazard(placement:SceneHazardPlacement,record:unknown,binding:BasicSaveHazardBinding):BoundBasicSaveHazard|undefined{
 if(!record||typeof record!=='object'||placement.complex||placement.sourceId!==binding.sourceId||
    (binding.triggerKind==='touch-latch'?binding.radiusFt!==0||binding.spellSourceId!==undefined:!positive(binding.radiusFt)||!binding.spellSourceId?.startsWith('spells:')))return;
 const source=record as Source,evidence=readHazardCheckEvidence(record,binding.sourceId);
 if(!evidence?.initialDetection||evidence.additionalDetection.length||evidence.disable.length!==1||
    evidence.rawDisable!==binding.disableClause||evidence.disable[0].statistic!=='thievery'||
    source.system?.details?.isComplex!==false||source.system.details.routine!==''||source.system.details.reset!==''||source.items?.length!==1)return;
 const trigger=source.items[0];
 if(trigger.id!==binding.triggerItemId||trigger.type!=='action'||trigger.system?.actionType?.value!=='reaction'||
    trigger.system.description?.value!==binding.triggerDescription||!Array.isArray(trigger.system.rules)||trigger.system.rules.length||
    JSON.stringify(trigger.system.traits?.value)!==JSON.stringify(binding.traits))return;
 if(binding.triggerKind==='touch-latch'){
  const compiled=compilePublishedSimpleHazard(binding.sourceId,record);
  const counteract=evidence.rawDisable.match(/\((\d+)(?:st|nd|rd|th) rank; counteract DC (\d+)\)/);
  if(!compiled||compiled.trigger.kind!=='touch-latch'||compiled.triggerId!==binding.triggerItemId||!compiled.profile.magical||compiled.profile.spellSourceId||compiled.profile.extraPackets||!counteract||!positive(Number(counteract[1]))||!positive(Number(counteract[2])))return;
  const {save,dc,formula,damageType,traits}=compiled.profile;
  return {placementId:placement.id,sourceId:binding.sourceId,triggerId:binding.triggerItemId,detection:evidence.initialDetection,disable:evidence.disable[0],counteract:{rank:Number(counteract[1]),dc:Number(counteract[2])},radiusFt:0,triggerKind:'touch-latch',traits,save,dc,formula,damageType};
 }
 const save=[...binding.triggerDescription.matchAll(/@Check\[(fortitude|reflex|will)\|dc:(\d+)\|basic\]/g)];
 const damage=[...binding.triggerDescription.matchAll(/@Damage\[(\d+d\d+(?:\+\d+)?)\[(acid|cold|electricity|fire|force|mental|poison|sonic|spirit|vitality|void|piercing|slashing|bludgeoning)\]\]/g)];
 const counteract=evidence.rawDisable.match(/\((\d+)(?:st|nd|rd|th) rank; counteract DC (\d+)\)/);
 if(save.length!==1||damage.length!==1||!counteract||!positive(Number(save[0][2]))||
    !positive(Number(counteract[1]))||!positive(Number(counteract[2]))||!isReviewedAmountFormula(damage[0][1]))return;
 return {placementId:placement.id,sourceId:binding.sourceId,triggerId:binding.triggerItemId,detection:evidence.initialDetection,
  disable:evidence.disable[0],counteract:{rank:Number(counteract[1]),dc:Number(counteract[2])},
  radiusFt:binding.radiusFt,spellSourceId:binding.spellSourceId,traits:binding.traits,
  save:save[0][1] as BoundBasicSaveHazard['save'],dc:Number(save[0][2]),formula:damage[0][1],damageType:damage[0][2]};
}
export interface BasicHazardAreaAuthority{
 /** Actual spatial owner supplies all recipients and cover and resolves
  * applicable response windows. Never a freely chosen target list. */
 recipients:readonly {actorId:string;coverBonus:0|2|4}[];
 chooseReaction?:HazardArea['chooseReaction'];
 triggeringActorId:string;allRecipientsAndResponsesAuthorized:true;
 nowSeconds?:number;
}
/** Shared damage roll, independent native basic saves, native damage.
 * Campaign ownership must reserve the trigger and commit ALL outcomes. */
export function resolveBasicSaveHazard(hazard:BoundBasicSaveHazard,state:readonly Combatant[],authority:BasicHazardAreaAuthority,roll:DieRoller,failedDisableActorId?:string){
 if(authority.allRecipientsAndResponsesAuthorized!==true||!authority.recipients.length||
    new Set(authority.recipients.map(r=>r.actorId)).size!==authority.recipients.length||
    new Set(state.map(c=>c.id)).size!==state.length||!authority.recipients.some(r=>r.actorId===authority.triggeringActorId)||
    !positive(hazard.dc)||!isReviewedAmountFormula(hazard.formula)||hazard.triggerKind==='touch-latch'&&(authority.recipients.length!==1||authority.recipients[0].coverBonus!==0))return;
 if(authority.recipients.some(r=>{
  const actor=state.find(c=>c.id===r.actorId);
  return !actor||actor.defeated||actor.currentHp<=0||!!actor.regenerationState||!!actor.masterCombatantId||!!actor.companionKind||
   state.some(c=>c.masterCombatantId===actor.id&&c.companionKind==='eidolon')||![0,2,4].includes(r.coverBonus);
 }))return;
 return resolveHazardSaveEffect({sourceId:hazard.sourceId,spellSourceId:hazard.spellSourceId,save:hazard.save,dc:hazard.dc,formula:hazard.formula,damageType:hazard.damageType,traits:hazard.traits,magical:true,
  rows:{criticalSuccess:{multiplier:0},success:{multiplier:.5},failure:{multiplier:1},criticalFailure:{multiplier:2}}},state,authority,hazard.placementId+':basic-save',roll,failedDisableActorId===authority.triggeringActorId?failedDisableActorId:undefined);
}

/** Shared receipt kernel for a reserved basic-save hazard. The primary roster
 * target is first; other actual affected actors are retained in the request,
 * with independently scoped checks and damage events. */
export function settleReservedBasicSaveHazard(snapshot:RuleSnapshot<HazardSettlementState>,hazard:BoundBasicSaveHazard,expectedRevision:number,authority:BasicHazardAreaAuthority,random:RandomSource){
 const state=restoreSimpleHazardState(hazard,snapshot.state.hazard);
 if(!state||(state.phase!=='trigger-pending'&&state.phase!=='spent'))return;
 const actors=snapshot.state.combatants;
 const primary=actors.find(c=>c.id===authority.triggeringActorId);
 if(!primary||hazardActorPartyId(primary)!==state.targetId)return;
 const mapped=authority.recipients.map(r=>hazardActorPartyId(actors.find(c=>c.id===r.actorId)??{id:''}));
 if(mapped.some(id=>!id)||new Set(mapped).size!==mapped.length||!mapped.includes(state.targetId))return;
 const targetIds=[state.targetId,...mapped.filter((id):id is string=>!!id&&id!==state.targetId)];
 const request:ActionRequest={id:state.transactionId,actorId:hazard.placementId,actionId:hazard.triggerId,targetIds,
  choices:{sourceId:hazard.sourceId,...(hazard.spellSourceId?{spellSourceId:hazard.spellSourceId}:{})}};
 const prior=findReceipt(snapshot,request);
 if(prior)return state.phase==='spent'&&prior.status==='completed'?{snapshot,receipt:prior}:undefined;
 if(state.phase!=='trigger-pending'||snapshot.revision!==expectedRevision||snapshot.pending)return;
 const draws:number[]=[];
 const result=resolveBasicSaveHazard(hazard,actors,authority,dieRollerFromRandom({next:()=>{const n=random.next();draws.push(n);return n;}}),state.failedThieveryDisable===true?primary.id:undefined);
 if(!result)return;
 const base={transactionId:request.id,actorId:request.actorId,actionId:request.actionId};
 const source:RuleSource={id:hazard.triggerId,kind:'hazard',name:'Published hazard effect',origin:hazard.sourceId};
 const events:RuleEvent[]=[],changes:StateChange[]=[];
 for(const row of result.outcomes){
  const victim=actors.find(c=>c.id===row.actorId)!;
  const id=hazardActorPartyId(victim)!;
  const scope={...base,targetIds:[id]};
  events.push({...scope,id:request.id+':check:'+id,type:'check.degree',data:{degree:row.degree,dc:hazard.dc,statistic:hazard.save,sourceId:hazard.triggerId}});
  if(row.degree!=='immune')events.push({...scope,id:request.id+':damage:'+id,type:'damage.after',data:{amount:row.amount,hpLost:row.hpLost,damageType:hazard.damageType}});
  changes.push({id:request.id+':settlement:'+id,type:'hazard.basic-save.settlement',entityId:row.actorId,source,data:{degree:row.degree,amount:row.amount,hpLost:row.hpLost,rolled:result.base,...(row.reaction?{reaction:row.reaction}:{})}});
 }
 events.push({...base,targetIds,id:request.id+':spent',type:'action.completed',data:{placementId:hazard.placementId,sourceId:hazard.sourceId}});
 return commitResolution(snapshot,{hazard:{placementId:state.placementId,sourceId:state.sourceId,targetId:state.targetId,transactionId:state.transactionId,phase:'spent'},combatants:result.state},request,{events,changes,trace:[]},'completed',[],draws);
}
