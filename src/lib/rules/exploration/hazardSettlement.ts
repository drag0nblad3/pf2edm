import {equipmentUsable} from '../resolution/equipmentDurability';
import {waryDisarmamentModifiers} from './hazardDefenseFeats';
import type {Combatant} from '../../../types/pf2e';
import type {ActionRequest,RandomSource,RuleEvent,RuleSource,StateChange} from '../core/contracts';
import {commitResolution,findReceipt,validateRevision,type RuleSnapshot} from '../core/transactions';
import {dieRollerFromRandom} from '../resolution/checks';
import {settleEnvironmentalStrike,validEnvironmentalStrike} from '../integration/environmentalStrike';
import {resolveShieldBlock} from '../resolution/damage';
import {hasActionGrant} from '../imports/actionGrants';
import {effectiveShieldHardness} from '../../playerRules';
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
 targetId:string;effectiveAc:number;turnOwnerId:string;nowSeconds?:number;
 /** Winning positive circumstance modifier in the authorized AC stack. */
 circumstanceBonus?:number;
 /** Only an ordinary Strike with no outstanding response/observer may enter
  * this leaf. A full campaign owner must separately handle reaction windows,
  * linked pools, dynamic effects and clock/condition publication. */
 ordinarySettlementAuthorized:true;
 /** The exploration owner establishes a raised, usable shield and an
  * available reaction, then offers the real post-IWR damage window. */
 shieldBlock?:{raised:true;choose:(damage:number,hardness:number)=>boolean};
}
export function hazardShieldBlockPlan(target:Combatant,damage:number){
 const shield=target.shield;
 if(!shield||target.shieldHeld!==true||!target.reactionAvailable||!hasActionGrant(target,'reaction:shield-block')||
    !Number.isSafeInteger(damage)||damage<=0||!equipmentUsable(shield))return;
 const hardness=effectiveShieldHardness(target);
 if(!Number.isSafeInteger(hardness)||hardness<0)return;
 return {hardness,...resolveShieldBlock({blockableDamage:damage,hardness,shield:{hp:shield.currentHp,temporaryPatch:shield.temporaryPatch,brokenThreshold:shield.brokenThreshold??Math.floor(shield.maxHp/2)}})};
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
  !validEnvironmentalStrike(hazard.strike))return;
 const authority=authorize(state,hazard);
 if(!authority||authority.ordinarySettlementAuthorized!==true||authority.targetId!==target.id||
  !Number.isSafeInteger(authority.effectiveAc)||authority.effectiveAc<=0||
  !state.combatants.some(c=>c.id===authority.turnOwnerId))return;
 const wary=waryDisarmamentModifiers(target,checkpoint.failedThieveryDisable===true?target.id:undefined)[0]?.value??0;
 // The AC projection already contains its winning circumstance bonus. Only
 // replace that winner if Wary Disarmament is stronger; never add twice.
 if(wary&&(!Number.isSafeInteger(authority.circumstanceBonus)||authority.circumstanceBonus!<0))return;
 const effectiveAc=authority.effectiveAc+(wary?Math.max(0,wary-authority.circumstanceBonus!):0);
 const randomDraws:number[]=[];
 const roll=dieRollerFromRandom({next:()=>{const n=random.next();randomDraws.push(n);return n;}});
 let chosenBlock:ReturnType<typeof hazardShieldBlockPlan>;
 const settled=settleEnvironmentalStrike(state.combatants,hazard.strike,{...authority,effectiveAc},roll,(actor,mitigated)=>{
  const offered=authority.shieldBlock?.raised===true?hazardShieldBlockPlan(actor,mitigated):undefined;
  chosenBlock=offered&&authority.shieldBlock!.choose(mitigated,offered.hardness)?offered:undefined;
  return chosenBlock?{hardness:chosenBlock.hardness,shieldHP:chosenBlock.shieldHP!}:undefined;
 });
 if(!settled)return;
 const {check,rolled,amount,mitigated,result,hpLost}=settled;
 const block=chosenBlock;
 const source:RuleSource={id:hazard.strike.sourceId,kind:'hazard',name:'Published hazard Strike',origin:hazard.sourceId};
 const base={transactionId:request.id,actorId:request.actorId,actionId:request.actionId,targetIds:request.targetIds};
 const events:RuleEvent[]=[{...base,id:request.id+':check',type:'check.degree',data:{natural:check.natural,total:check.total,dc:check.dc,degree:check.degree,sourceId:source.id}}];
 // The damage resolver reports damage after temporary HP, which can exceed
 // actual remaining HP on a knockout. The campaign receipt records HP lost.
 if(block)events.push({...base,id:request.id+':shield-block',type:'action.completed',data:{actionId:'reaction:shield-block',damage:mitigated,hardness:block.hardness,shieldHpBefore:target.shield!.currentHp,shieldHpAfter:block.shieldHP!,creatureDamage:block.creatureDamage}});
 if(result)events.push({...base,id:request.id+':damage',type:'damage.after',data:{amount:result.damage,hpLost,damageType:hazard.strike.damageType,raw:amount}});
 events.push({...base,id:request.id+':spent',type:'action.completed',data:{placementId:hazard.placementId,sourceId:hazard.sourceId}});
 const changes:StateChange[]=[{id:request.id+':settlement',type:'hazard.strike.settlement',entityId:target.id,source,data:{placementId:hazard.placementId,degree:check.degree,rolled,amount,damage:result?.damage??0,hpLost,phase:'spent'}}];
 const next:HazardSettlementState={hazard:{placementId:checkpoint.placementId,sourceId:checkpoint.sourceId,targetId:checkpoint.targetId,transactionId:checkpoint.transactionId,phase:'spent'},combatants:result?.state??state.combatants};
 return commitResolution(snapshot,next,request,{events,changes,trace:[]},'completed',[],randomDraws);
}
