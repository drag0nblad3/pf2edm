import {settleEquipmentHp} from '../rules/resolution/equipmentDurability';
import type {CharacterSheet,Combatant,SessionModule} from '../../types/pf2e';
import type {SavedSessionProgress} from './sessionProgress';
import {loadSessionProgress,saveSessionProgress} from './sessionProgress';
import {replaceCampaignStorage} from './indexedSaveStorage';
import {equalJson} from '../rules/core/predicates';
import type {Json} from '../rules/core/contracts';
import type {RuleSnapshot,TransactionReceipt} from '../rules/core/transactions';
import {hazardActorPartyId,hazardShieldBlockPlan,type HazardSettlementState} from '../rules/exploration/hazardSettlement';
import {restoreSimpleHazardState,type BoundSimpleHazard} from '../rules/exploration/hazardState';
import type {BoundBasicSaveHazard} from '../rules/exploration/hazardBasicSave';
type SettledHazard=BoundSimpleHazard|BoundBasicSaveHazard;
import {projectSessionTemporaryHp} from '../rules/integration/sessionTemporaryHp';
import {combatVitality,dyingAfterDamage,damageKnockoutConditions} from '../rules/integration/dyingState';
import {isMassiveDamage} from '../rules/effects/vitality';
import {absorbTemporaryHP} from '../rules/resolution/damage';
import {awardHazardResolutionXp} from './hazardRewards';

const equal=(a:unknown,b:unknown)=>equalJson(JSON.parse(JSON.stringify(a??null)) as Json,JSON.parse(JSON.stringify(b??null)) as Json);
/** Combat damage canonicalizes an empty rage-temp marker to false. Omission
 * and false are equivalent only for this marker, not arbitrary booleans or
 * resource fields. Preserve exact comparison of every other field. */
const canonicalActor=(actor:Record<string,unknown>)=>({...actor,rageTempHp:actor.rageTempHp??false});
type Settlement={snapshot:RuleSnapshot<HazardSettlementState>;receipt:TransactionReceipt};
type Projection={status:'applied'|'replayed';progress:SavedSessionProgress};
/** Accept only the ordinary native knockout/death transition. The campaign
 * recovery round owns Dying and Unconscious after the trap; the combat-only
 * action/initiative state is discarded. An active aura/rage or other
 * additional lifecycle still needs its own owner. */
function knockoutConditions(old:Combatant,updated:Combatant,damage:number,critical:boolean){
 if(old.conditions.some(c=>['Dying','Dead','Unconscious','Raging'].includes(c.name))||
    old.rageSecondWind||old.kineticAuraActive)return;
 const massive=isMassiveDamage(damage,combatVitality(old).maxHp);
 const dying=dyingAfterDamage(old,critical);
 let expected=old.conditions;
 if(!massive){
  expected=damageKnockoutConditions(expected,dying.value);
 }
 if(updated.defeated!==(massive||dying.dead)||!equal(expected,updated.conditions)||
    updated.actionsRemaining!==0||updated.reactionAvailable!==false||updated.quickenedAction!==false)return;
 // Newly applied Prone is encounter-local, as in ordinary encounter settlement.
 // Preserve any previously recorded unrelated conditions and their provenance.
 return [...old.conditions,...(updated.defeated?[{name:'Dead' as const}]:[
  {name:'Dying' as const,value:dying.value},{name:'Unconscious' as const}])];
}
/** Project HP, elapsed temporary HP and ordinary life-cycle outcomes only.
 * Reject unrepresentable effects rather than dropping them; no rolls here. */
export function projectHazardCheckpoint(progress:SavedSessionProgress,hazard:SettledHazard,before:RuleSnapshot<HazardSettlementState>,settlement:Settlement,nowSeconds?:number):Projection|undefined{
 const id=hazard.placementId;
 const saved=restoreSimpleHazardState(hazard,progress.simpleHazardStates?.[id]);
 const previous=restoreSimpleHazardState(hazard,before.state.hazard);
 const next=restoreSimpleHazardState(hazard,settlement.snapshot.state.hazard);
 const receipt=settlement.receipt;
 const strike='strike' in hazard;
 const targetIds=receipt.request.targetIds;
 const targetSet=new Set(targetIds);
 const triggerId=strike?hazard.strike.triggerId:hazard.triggerId;
 if(!saved||!previous||previous.phase!=='trigger-pending'||!next||next.phase!=='spent'||
  next.transactionId!==previous.transactionId||next.targetId!==previous.targetId||
  receipt.status!=='completed'||receipt.request.id!==next.transactionId||
  receipt.request.actionId!==triggerId||receipt.request.actorId!==id||
  !targetIds.length||targetSet.size!==targetIds.length||targetIds[0]!==next.targetId||
  targetIds.some(pcId=>!Object.hasOwn(progress.partyHp,pcId))||
  receipt.request.choices?.sourceId!==hazard.sourceId||
  (strike?targetIds.length!==1||receipt.request.choices?.strikeId!==hazard.strike.sourceId:
   receipt.request.choices?.spellSourceId!==hazard.spellSourceId)||
  receipt.revision!==before.revision+1||settlement.snapshot.revision!==receipt.revision||
  before.pending||settlement.snapshot.pending||
  !equal(settlement.snapshot.receipts,[...before.receipts,receipt])||
  receipt.events.filter(e=>e.type==='action.completed'&&e.data.placementId===id&&e.data.sourceId===hazard.sourceId).length!==1)return;
 const oldReceipt=progress.simpleHazardReceipts?.[id];
 if(oldReceipt)return saved.phase==='spent'&&equal(saved,next)&&equal(oldReceipt,receipt)?{status:'replayed',progress}:undefined;
 if(!equal(saved,previous))return;
 const from=before.state.combatants,to=settlement.snapshot.state.combatants;
 if(from.length!==to.length||new Set(from.map(c=>c.id)).size!==from.length||targetIds.some(pcId=>from.filter(c=>hazardActorPartyId(c)===pcId).length!==1)||new Set(from.map(hazardActorPartyId)).size!==from.length)return;
 if(receipt.events.some(e=>['check.degree','damage.after'].includes(e.type)&&(e.targetIds.length!==1||!targetSet.has(e.targetIds[0]))))return;
 const hp={...progress.partyHp},conditions={...progress.partyConditions},temporaryHp={...progress.partyTemporaryHp},shieldHp={...progress.partyShieldHp},shieldPatches={...progress.partyShieldPatches};
 for(const old of from){
  const updated=to.find(c=>c.id===old.id),partyId=hazardActorPartyId(old);
  if(!partyId||!updated||hazardActorPartyId(updated)!==partyId||old.side!=='pc'||!Object.hasOwn(hp,partyId)||hp[partyId]!==old.currentHp||
   !equal(conditions[partyId]??[],old.conditions)||old.currentHp<=0||
   !Number.isSafeInteger(updated.currentHp)||updated.currentHp<0||updated.currentHp>old.maxHp||
   old.defeated||updated.defeated&&updated.currentHp!==0)return;
  const targeted=targetSet.has(partyId);
  const scoped=receipt.events.filter(e=>e.targetIds.length===1&&e.targetIds[0]===partyId);
  const hits=scoped.filter(e=>e.type==='damage.after'),checks=scoped.filter(e=>e.type==='check.degree');
  const damage=targeted?hits[0]?.data.amount??0:0;
  if(typeof damage!=='number')return;
  if(old.tempHp!==0||updated.tempHp!==0||temporaryHp[partyId]!==undefined){
   if(nowSeconds===undefined)return;
   const projected=projectSessionTemporaryHp(temporaryHp[partyId],old,updated,damage,nowSeconds);
   if(!projected)return;
   if(projected.pool)temporaryHp[partyId]=projected.pool;else delete temporaryHp[partyId];
  }
  // Only changes in the campaign-supported vitality fields are representable
  // here. Reject any extra effect on companions/resources/reactions/clocks.
  const {currentHp:_oldHp,conditions:_oldConditions,tempHp:_oldTemp,temporaryHpSource:_oldSource,...oldRest}=old;
  const {currentHp:_newHp,conditions:_newConditions,tempHp:_newTemp,temporaryHpSource:_newSource,...newRest}=updated;
  if(!targeted&&!equal(canonicalActor({...old}),canonicalActor({...updated})))return;
  let projectedConditions=updated.conditions;
  if(targeted){
   if(checks.length!==1||hits.length>1)return;
   const degree=checks[0].data.degree;
   if(!['criticalSuccess','success','failure','criticalFailure',...(!strike?['immune']:[])].includes(String(degree)))return;
   // A basic save records a damage event even when its multiplier is zero.
   const hit=strike?degree==='success'||degree==='criticalSuccess':degree!=='immune';
   const lost=hits[0]?.data.hpLost??0,amount=hits[0]?.data.amount??0;
   if(hit!==Boolean(hits.length)||typeof lost!=='number'||!Number.isSafeInteger(lost)||lost<0||typeof amount!=='number'||!Number.isSafeInteger(amount)||amount<lost||old.currentHp-updated.currentHp!==lost)return;
   const blocks=receipt.events.filter(e=>e.id===receipt.request.id+':shield-block');
   if(blocks.length>1||!strike&&blocks.length)return;
   let expectedActorRest=oldRest;
   if(blocks.length){
    const data=blocks[0].data,damage=data.damage;
    if(!hit||typeof damage!=='number'||!old.shield||!updated.shield||shieldHp[partyId]!==old.shield.currentHp)return;
    const block=hazardShieldBlockPlan(old,damage);
    if(!block||data.actionId!=='reaction:shield-block'||data.hardness!==block.hardness||data.shieldHpBefore!==old.shield.currentHp||
       data.shieldHpAfter!==block.shieldHP||data.creatureDamage!==amount||block.creatureDamage!==amount||
       updated.shield.currentHp!==block.shieldHP||updated.reactionAvailable!==false)return;
    expectedActorRest={...oldRest,reactionAvailable:false,shield:settleEquipmentHp(old.shield,block.shieldHP!)};
    shieldHp[partyId]=block.shieldHP!;shieldPatches[partyId]=!!updated.shield.temporaryPatch;
   }
   const expectedHp=isMassiveDamage(amount,combatVitality(old).maxHp)?0:absorbTemporaryHP(amount,old.currentHp,old.tempHp).hp;
   if(updated.currentHp!==expectedHp)return;
   if(updated.currentHp===0){
    if(!hit)return;
    const knockout=knockoutConditions(old,updated,amount,strike?degree==='criticalSuccess':degree==='criticalFailure');
    if(!knockout)return;
    projectedConditions=knockout;
    // Only the exact ordinary encounter-local action debits may differ.
    const expectedRest={...expectedActorRest,defeated:updated.defeated,actionsRemaining:0,reactionAvailable:false,quickenedAction:false,rageSecondWind:false,kineticAuraActive:false,...(old.hasChampionsReaction&&!isMassiveDamage(amount,combatVitality(old).maxHp)?{championAuraSuppressed:true}:{})};
    if(!equal(canonicalActor(expectedRest),canonicalActor(newRest)))return;
   }else if(!equal(canonicalActor(expectedActorRest),canonicalActor(newRest))||!equal(old.conditions,updated.conditions))return;
  }
  hp[partyId]=updated.currentHp;
  conditions[partyId]=structuredClone(projectedConditions);
 }
 return {status:'applied',progress:{...progress,partyHp:hp,partyConditions:conditions,...(progress.partyTemporaryHp?{partyTemporaryHp:temporaryHp}:{}),...(progress.partyShieldHp?{partyShieldHp:shieldHp,...(progress.partyShieldPatches?{partyShieldPatches:shieldPatches}:{})}:{}),
  simpleHazardStates:{...progress.simpleHazardStates,[id]:next},
  simpleHazardReceipts:{...progress.simpleHazardReceipts,[id]:structuredClone(receipt)}}};
}
/** Use the existing durable storage draft transaction, not two independent
 * writes. The live owner must synchronize React state after acknowledgment
 * and prevent concurrent autosave while the transaction is pending. */
export async function commitHazardCheckpoint(campaignId:string,session:SessionModule,expected:SavedSessionProgress,hazard:SettledHazard,before:RuleSnapshot<HazardSettlementState>,settlement:Settlement,nowSeconds?:number,party?:readonly CharacterSheet[]){
 let result:Projection|undefined;
 await replaceCampaignStorage(draft=>{
  const current=loadSessionProgress(campaignId,session,draft);
  if(!current||!equal(current,expected))throw Error('Stale hazard session checkpoint');
  const node=session.nodes[current.currentNodeId];
  const placement=node?.type==='exploration'?node.hazardPlacements?.find(h=>h.id===hazard.placementId&&h.sourceId===hazard.sourceId):undefined;
  if(!placement)throw Error('Hazard is not in the active scene');
  result=projectHazardCheckpoint(current,hazard,before,settlement,nowSeconds);
  if(!result)throw Error('Hazard result is not representable by the current session owner');
  if(result.status==='applied'){
   if(party){
    const rewarded=awardHazardResolutionXp(result.progress,placement,party);
    if(!rewarded)throw Error('Invalid hazard reward');
    result={...result,progress:rewarded};
   }
   saveSessionProgress(campaignId,session,result.progress,draft);
  }
 });
 return result!;
}
