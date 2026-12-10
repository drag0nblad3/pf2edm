import type {Combatant} from '../../../types/pf2e';
import type {ActionRequest,RandomSource,RuleEvent,RuleSource,StateChange} from '../core/contracts';
import {commitResolution,findReceipt,validateRevision,type RuleSnapshot} from '../core/transactions';
import {dieRollerFromRandom,resolveCheck} from '../resolution/checks';
import {scaleDamage} from '../resolution/damage';
import {isReviewedAmountFormula,rollReviewedFormula} from '../integration/reviewedPrimitiveValues';
import {applyCombatDamage} from '../integration/combatDamage';
import {hasCriticalHitImmunity} from '../../damagePackets';
import {restoreSimpleHazardState,type BoundSimpleHazard,type SimpleHazardState} from './hazardState';

/** Keep persisted requests keyed by the roster ID; native rules use their
 * ordinary combatant identity (needed by acquisition authority). Legacy
 * raw-ID fixtures remain valid, but an arbitrary alias is never accepted. */
export function hazardActorPartyId(actor:Pick<Combatant,'id'|'sourceCharacterId'>):string|undefined{
 if(!actor.sourceCharacterId)return actor.id;
 return actor.id===actor.sourceCharacterId||actor.id==='comb-pc-'+actor.sourceCharacterId?actor.sourceCharacterId:undefined;
}
export type HazardSettlementState={hazard:SimpleHazardState;combatants:Combatant[]};
export interface HazardStrikeAuthority{
 /** Trusted native owner must project the exact target AC, including trap
  * modifiers, cover, and all applicable pre-check reaction choices. */
 targetId:string;effectiveAc:number;turnOwnerId:string;
 /** Only an ordinary Strike with no outstanding response/observer may enter
  * this leaf. A full campaign owner must separately handle reaction windows,
  * linked pools, dynamic effects and clock/condition publication. */
 ordinarySettlementAuthorized:true;
}
type Authorize=(state:Readonly<HazardSettlementState>,hazard:BoundSimpleHazard)=>HazardStrikeAuthority|undefined;

/** One atomic check + native damage settlement + spent state, with the existing
 * receipt/revision kernel. No session state projection or reaction engine here.
 * A missing authority never rolls or consumes the reserved trigger. */
export function settleReservedHazardStrike(snapshot:RuleSnapshot<HazardSettlementState>,hazard:BoundSimpleHazard,expectedRevision:number,authorize:Authorize,random:RandomSource){
 const state=snapshot.state,checkpoint=restoreSimpleHazardState(hazard,state.hazard);
 if(!checkpoint||(checkpoint.phase!=='trigger-pending'&&checkpoint.phase!=='spent'))return;
 const request:ActionRequest={id:checkpoint.transactionId,actionId:hazard.strike.triggerId,actorId:hazard.placementId,targetIds:[checkpoint.targetId],choices:{sourceId:hazard.sourceId,strikeId:hazard.strike.sourceId}};
 const prior=findReceipt(snapshot,request);
 if(prior)return checkpoint.phase==='spent'&&prior.status==='completed'?{snapshot,receipt:prior}:undefined;
 if(checkpoint.phase!=='trigger-pending'||snapshot.revision!==expectedRevision||snapshot.pending)return;
 validateRevision(snapshot.revision);
 const target=state.combatants.find(c=>hazardActorPartyId(c)===checkpoint.targetId);
 if(!target||target.defeated||target.currentHp<=0||target.regenerationState||target.masterCombatantId||target.companionKind||
  state.combatants.some(c=>c.masterCombatantId===target.id)||new Set(state.combatants.map(c=>c.id)).size!==state.combatants.length||state.combatants.filter(c=>hazardActorPartyId(c)===checkpoint.targetId).length!==1||
  !Number.isSafeInteger(hazard.strike.bonus)||!isReviewedAmountFormula(hazard.strike.formula)||
  !['piercing','slashing','bludgeoning'].includes(hazard.strike.damageType))return;
 const authority=authorize(state,hazard);
 if(!authority||authority.ordinarySettlementAuthorized!==true||authority.targetId!==target.id||
  !Number.isSafeInteger(authority.effectiveAc)||authority.effectiveAc<=0||
  !state.combatants.some(c=>c.id===authority.turnOwnerId))return;
 const randomDraws:number[]=[];
 const roll=dieRollerFromRandom({next:()=>{const n=random.next();randomDraws.push(n);return n;}});
 const check=resolveCheck({baseModifier:hazard.strike.bonus,dc:authority.effectiveAc},roll);
 const critical=check.degree==='criticalSuccess',hit=critical||check.degree==='success';
 const rolled=hit?rollReviewedFormula(hazard.strike.formula,roll):0;
 const amount=scaleDamage(rolled,critical&&!hasCriticalHitImmunity(target)?2:1);
 const result=hit?applyCombatDamage(structuredClone(state.combatants),{
  targetId:target.id,rawDamage:amount,damageType:hazard.strike.damageType,isCrit:critical,
  extra:{physicalAttack:true,strike:true,criticalAttack:critical,damageSource:{magical:false,ghostTouch:false}},
 },authority.turnOwnerId,roll):undefined;
 const source:RuleSource={id:hazard.strike.sourceId,kind:'hazard',name:'Published hazard Strike',origin:hazard.sourceId};
 const base={transactionId:request.id,actorId:request.actorId,actionId:request.actionId,targetIds:request.targetIds};
 const events:RuleEvent[]=[{...base,id:request.id+':check',type:'check.degree',data:{natural:check.natural,total:check.total,dc:check.dc,degree:check.degree,sourceId:source.id}}];
 // The damage resolver reports damage after temporary HP, which can exceed
 // actual remaining HP on a knockout. The campaign receipt records HP lost.
 const hpLost=result?target.currentHp-(result.state.find(c=>c.id===target.id)?.currentHp??target.currentHp):0;
 if(result)events.push({...base,id:request.id+':damage',type:'damage.after',data:{amount:result.damage,hpLost,damageType:hazard.strike.damageType,raw:amount}});
 events.push({...base,id:request.id+':spent',type:'action.completed',data:{placementId:hazard.placementId,sourceId:hazard.sourceId}});
 const changes:StateChange[]=[{id:request.id+':settlement',type:'hazard.strike.settlement',entityId:target.id,source,data:{placementId:hazard.placementId,degree:check.degree,rolled,amount,damage:result?.damage??0,hpLost,phase:'spent'}}];
 const next:HazardSettlementState={hazard:{...checkpoint,phase:'spent'},combatants:result?.state??state.combatants};
 return commitResolution(snapshot,next,request,{events,changes,trace:[]},'completed',[],randomDraws);
}
